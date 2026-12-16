import test from 'node:test';
import assert from 'node:assert/strict';
import students from '../src/data/students.json' with { type: 'json' };
import rooms from '../src/data/hostelRooms.json' with { type: 'json' };
import blocks from '../src/data/hostelBlocks.json' with { type: 'json' };
import attendance from '../src/data/attendance.json' with { type: 'json' };
import assignments from '../src/data/assignments.json' with { type: 'json' };
import notes from '../src/data/notes.json' with { type: 'json' };
import complaints from '../src/data/hostelComplaints.json' with { type: 'json' };
import { createUniversityService } from '../src/services/universityService.js';
import { DATA_KEY, FLAGS_KEY, legacyKeys } from '../src/services/storage.js';
import { activateWorkflow, initializeFreshDemo, migrateLegacyData, reviewDemoUpgrade } from '../src/services/workflowMigration.js';

const seeds = { students, rooms, blocks, subjects: attendance.subjects };
function fixture() {
  const map = new Map();
  const storage = {
    get length() { return map.size; },
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
  };
  const put = (key, value) => storage.setItem(key, JSON.stringify(value));
  const read = key => JSON.parse(storage.getItem(key));
  const data = () => read(DATA_KEY).data;
  const save = d => put(DATA_KEY, { version: 2, data: d });
  const enable = (...keys) => put(FLAGS_KEY, Object.fromEntries(keys.map(key => [key, true])));
  const as = (role = 'student', id = { student: 'STU001', faculty: 'FAC001', warden: 'WAR001' }[role]) =>
    createUniversityService({ storage, seeds, getUser: () => ({ role, id }) });
  const backups = () => [...map.keys()].filter(k => k.startsWith('uv_shared_backup_')).map(read);
  return { storage, put, read, data, save, enable, as, backups, map };
}

for (const author of ['faculty', 'warden']) {
  test(author + ' can retrieve, edit and delete their student-only notice without being notified', () => {
    const { as, enable } = fixture();
    enable('announcements');
    const owner = as(author);
    const otherRole = author === 'faculty' ? 'warden' : 'faculty';
    const other = as(otherRole);
    const notice = owner.publishAnnouncement({ title: 'Exam', audience: 'student' }).data;
    assert.deepEqual(owner.getAnnouncements(), [notice]);
    assert.deepEqual(owner.getNotifications(), []);
    assert.deepEqual(as().getAnnouncements(), [notice]);
    assert.deepEqual(other.getAnnouncements(), []);
    assert.deepEqual(other.getNotifications(), []);
    assert.ok(owner.updateAnnouncement(notice.id, { audience: otherRole }).success);
    assert.equal(other.getAnnouncements()[0].id, notice.id);
    assert.equal(owner.getAnnouncements()[0].audience, otherRole);
    assert.deepEqual(as().getAnnouncements(), []);
    assert.equal(other.updateAnnouncement(notice.id, { title: 'Spoof' }).success, false);
    assert.equal(other.deleteAnnouncement(notice.id).success, false);
    assert.ok(owner.deleteAnnouncement(notice.id).success);
    assert.deepEqual(owner.getAnnouncements(), []);
  });
}

test('real seed allocations and statuses are consistent, including STU005 and unlisted residents', () => {
  const f = fixture();
  assert.equal(f.as().getRooms()[0].roomNumber, 'A-102');
  assert.equal(f.as('student', 'STU005').getRooms()[0].id, 'rm-beta-105');
  assert.deepEqual(f.data().rooms, rooms);
  assert.deepEqual(f.data().students, students);
  assert.deepEqual(migrateLegacyData(f.storage).issues, []);
  assert.equal(f.backups().length, 0);
  assert.equal(f.storage.getItem(FLAGS_KEY), null);
});

test('existing pre-588c32a v2 snapshot repairs known labels and only affected counts once', () => {
  const f = fixture();
  f.as();
  const d = f.data();
  delete d.integration;
  const labels = ['A-204', 'C-110', 'B-312', 'C-208', 'B-105', 'C-305', 'A-401', 'C-102'];
  for (const [i, label] of labels.entries()) {
    const s = d.students[i];
    delete s.roomId;
    s.hostelRoom = label;
  }
  for (const room of d.rooms) {
    if (['A-102','B-102','G-102','G-104','D-102'].includes(room.roomNumber)) {
      room.occupiedBeds = room.roomNumber === 'G-104' ? 1 : 0;
      room.status = 'Available';
    }
  }
  d.students[0].bio = 'Keep me';
  d.notifications.push({ id: 'saved', recipientId: 'STU001' });
  f.save(d);
  const raw = f.storage.getItem(DATA_KEY);
  const api = f.as();
  assert.deepEqual(f.data().students, students.map((s, i) => i ? s : { ...s, bio: 'Keep me' }));
  assert.deepEqual(f.data().rooms, rooms);
  assert.equal(api.getNotifications()[0].id, 'saved');
  assert.equal(f.backups()[0][DATA_KEY], raw);
  const after = new Map(f.map);
  f.as();
  assert.deepEqual(f.map, after);
});

test('ambiguous label and unrelated stale allocation are reported and left untouched', () => {
  const f = fixture();
  f.as();
  const d = f.data();
  delete d.integration;
  delete d.students[4].roomId;
  d.rooms.push({ ...rooms[9], id: 'duplicate' });
  d.students[0].hostelRoom = 'A-999';
  f.save(d);
  assert.deepEqual(f.as().getRooms(), []);
  assert.equal(f.data().students[4].roomId, undefined);
  const issues = migrateLegacyData(f.storage).issues;
  for (const id of ['STU001','STU005']) assert.ok(issues.some(i => i.id === id));
});

test('Alpha transfer adjusts both statuses, survives reconciliation and preserves spare resident counts', () => {
  const f = fixture();
  f.enable('rooms');
  const api = f.as('warden');
  assert.ok(api.allocateRoom('STU001','rm-alpha-104').success);
  const d = f.data();
  delete d.integration;
  f.save(d);
  f.put(legacyKeys.rooms, students);
  assert.equal(f.as().getRooms()[0].id, 'rm-alpha-104');
  const [source, target] = [f.data().rooms[1], f.data().rooms[3]];
  assert.deepEqual([source.occupiedBeds, source.status, target.occupiedBeds, target.status],
    [1, 'Available', 2, 'Occupied']);
  assert.ok(api.allocateRoom('STU001',source.id).success);
  assert.deepEqual(f.data().rooms, rooms);
});

test('allocation rejects unauthorized, same, maintenance, full, cross-hostel and inconsistent transfers atomically', () => {
  const f = fixture();
  f.enable('rooms');
  const warden = f.as('warden');
  const original = f.data();
  const reject = (api, target = 'rm-alpha-104', student = 'STU001') => {
    const before = f.storage.getItem(DATA_KEY);
    assert.equal(api.allocateRoom(student, target).success, false);
    assert.equal(f.storage.getItem(DATA_KEY), before);
  };
  for (const api of [f.as(), f.as('faculty'), f.as('warden','WAR002')]) reject(api);
  for (const id of ['rm-alpha-101','rm-alpha-102','rm-alpha-105','rm-beta-102','invalid']) reject(warden,id);
  reject(warden, 'rm-alpha-104', 'STU003');
  for (const index of [1, 3]) {
    for (const patch of [{ occupiedBeds: -1 }, { occupiedBeds: 3 }, { occupiedBeds: 0.5 },
      { occupiedBeds: '1' }, { capacity: 0 }, { capacity: 2.5 }, { capacity: '2' }]) {
      const d = structuredClone(original);
      Object.assign(d.rooms[index], patch);
      f.save(d);
      reject(warden);
    }
  }
  original.rooms[1].occupiedBeds = 1;
  f.save(original);
  reject(warden);
});

test('legacy personal edits merge once, shared conflicts win and protected fields never migrate', () => {
  const f = fixture();
  f.as();
  const d = f.data();
  delete d.integration;
  d.students[0].bio = 'New shared bio';
  f.save(d);
  f.put(legacyKeys.rooms, [{ ...students[0], name: 'Fake', email: 'new@example.com', skills: ['Go'],
    role: 'faculty', cgpa: 0, hostelRoom: 'A-204', bio: 'Old bio', location: 'Delhi' }]);
  const archive = f.storage.getItem(legacyKeys.rooms);
  const api = f.as();
  assert.deepEqual(api.getStudents()[0], { ...students[0], bio: 'New shared bio', email: 'new@example.com',
    location: 'Delhi', skills: ['Go'] });
  assert.match(f.data().integration.profileIssues[0], /bio/);
  assert.ok(api.updateStudentProfile({ email: students[0].email, phone: '123', bio: '', skills: [] }).success);
  assert.equal(f.as().getStudents()[0].email, students[0].email);
  assert.equal(f.storage.getItem(legacyKeys.rooms), archive);
  assert.equal(f.backups()[0][legacyKeys.rooms], archive);
});

test('profile writes are authenticated, strictly allowlisted, owner-only and independent of workflow flags', () => {
  const f = fixture();
  const api = f.as();
  for (const unauthorized of [f.as('faculty'), f.as('warden'), f.as('student','unknown'), f.as(null)]) {
    assert.equal(unauthorized.updateStudentProfile({ phone: '123' }).success, false);
  }
  for (const field of ['id','name','rollNo','role','department','semester','section','cgpa','grade',
    'roomId','hostelRoom','password','parentPhone','certificates','isLoggedIn']) {
    assert.equal(api.updateStudentProfile({ phone: '123', [field]: 'STU002' }).success, false);
  }
  for (const value of [{ skills: 'Go' }, { skills: [{}] }, { phone: '' }, { email: 'bad' }, { avatar: [] }, null]) {
    assert.equal(api.updateStudentProfile(value).success, false);
  }
  assert.deepEqual(f.data().students, students);
  const edits = { phone:'123', email:'personal@example.com', location:'Delhi', address:'Home', bio:'Hi',
    skills:['JS'], avatar:'https://example.com/me.png' };
  assert.ok(api.updateStudentProfile(edits).success);
  assert.deepEqual(f.as().getStudents(), [{ ...students[0], ...edits }]);
  assert.deepEqual(f.data().students.slice(1), students.slice(1));
});

test('hostel history is scoped to WAR001 and Alpha, including rejected, cancelled and returned passes', () => {
  const f = fixture();
  f.enable('gatePasses');
  const student = f.as();
  const travel = { reason:'Home', departureAt:'2099-01-01T12:00', returnAt:'2099-01-02T12:00' };
  f.as('student','STU005').createGatePass(travel);
  const [a,b,c] = Array.from({ length: 3 }, () => student.createGatePass(travel).data);
  student.cancelGatePass(c.id);
  const w = f.as('warden');
  assert.equal(w.getPendingGatePasses().length, 2);
  assert.ok(w.updateGatePassStatus(a.id, 'approved', 'OK').success);
  assert.ok(w.updateGatePassStatus(b.id, 'rejected', 'Denied').success);
  assert.deepEqual(w.getPendingGatePasses(), []);
  assert.deepEqual(w.getHostelGatePasses().map(p => p.status), ['approved','rejected','cancelled']);
  for (const api of [student, f.as('faculty'), f.as('warden','WAR002')]) assert.deepEqual(api.getHostelGatePasses(), []);
  assert.equal(w.updateGatePassStatus(b.id, 'returned', 'No').success, false);
  assert.ok(w.updateGatePassStatus(a.id, 'returned', 'Back').success);
  assert.equal(w.getHostelGatePasses()[0].status, 'returned');
  assert.equal(student.getStudentGatePasses('STU001')[0].status, 'returned');
});

test('marking or clearing notifications cannot change another recipient', () => {
  const f = fixture();
  const roles = [f.as(), f.as('faculty'), f.as('warden')];
  for (const api of roles) api.addNotification({ title:'Private' });
  const [student, faculty, warden] = roles;
  student.changeNotifications('one', faculty.getNotifications()[0].id);
  warden.changeNotifications('all');
  student.changeNotifications('clear');
  assert.deepEqual(student.getNotifications(), []);
  assert.equal(faculty.getNotifications()[0].isRead, false);
  assert.equal(warden.getNotifications()[0].isRead, true);
});

const pass = { id:'gp-002', passType:'Night Out', leavingTime:'2026-10-24T17:00',
  returnTime:'2026-10-27T08:00', reason:'Family wedding', status:'Pending' };
const history = { 'Semester 6': attendance.subjects };
const owner = { facultyId:'FAC001', classId:'Computer Science:6:A' };

test('dry run distinguishes fresh, legacy and shared, archives semester totals without inventing daily rows', () => {
  const f = fixture();
  assert.equal(migrateLegacyData(f.storage).origin, 'fresh');
  assert.equal(f.map.size, 0);
  for (const [key, value] of Object.entries({ attendance:history, assignments, notes, complaints, gatePasses:[pass] })) {
    f.put(legacyKeys[key], value);
  }
  const before = new Map(f.map);
  const preview = migrateLegacyData(f.storage);
  assert.equal(preview.origin, 'legacy');
  assert.deepEqual(f.map, before);
  assert.deepEqual(preview.imports, [{ workflow:'attendance', id:'aggregate archive' }]);
  assert.equal(preview.issues.length, 22);
  assert.equal(preview.issues.length, attendance.subjects.length + assignments.length + notes.length + complaints.length + 1);
  const applied = migrateLegacyData(f.storage, { apply:true });
  for (const [key, value] of before) {
    assert.equal(f.read(applied.backup)[key], value);
    assert.equal(f.storage.getItem(key), value);
  }
  assert.deepEqual(f.data().attendanceHistory, history);
  for (const key of ['attendance','assignments','submissions','notes','gatePasses','complaints','announcements']) {
    assert.deepEqual(f.data()[key], []);
  }
  const after = new Map(f.map);
  const repeat = migrateLegacyData(f.storage, { apply:true });
  assert.equal(repeat.origin, 'shared');
  assert.equal(repeat.firstSeen, 'legacy');
  assert.deepEqual(repeat.imports, []);
  assert.deepEqual(f.map, after);
  assert.equal(f.storage.getItem(FLAGS_KEY), null);
});

test('only verified mappings import, subsequent edits and deletions survive repeat migrations', () => {
  const f = fixture();
  f.put(legacyKeys.assignments, [assignments[0], { ...assignments[0], id:'graded', status:'graded', marks:99 }]);
  f.put(legacyKeys.notes, [notes[0]]);
  f.put(legacyKeys.gatePasses, [pass, { ...pass, id:'bad', studentId:'STU005' }]);
  f.put(legacyKeys.complaints, [{ ...complaints[0], roomNumber:'A-102', description:'Broken desk' }]);
  const verified = { studentId:'STU001', roomId:'rm-alpha-102' };
  const links = {
    assignments: { 1:{ ...owner, dueAt:assignments[0].dueDate+'T23:59:59+05:30' }, graded:owner },
    notes: { n1:owner }, gatePasses: { 'gp-002':verified, bad:verified }, complaints: { 'cmp-001':verified },
  };
  const result = migrateLegacyData(f.storage, { apply:true, links });
  assert.equal(result.imports.length, 4);
  assert.deepEqual(result.issues.map(i => i.id), ['graded', 'bad']);
  const api = f.as();
  assert.equal(api.getStudentAssignments('STU001')[0].status, 'published');
  assert.deepEqual(api.getStudentSubmissions('STU001'), []);
  assert.equal(api.getNotes()[0].authorId, 'FAC001');
  assert.equal(api.getStudentComplaints('STU001')[0].status, 'open');
  assert.equal(f.as('warden').getPendingGatePasses()[0].departureAt, pass.leavingTime);
  assert.deepEqual(api.getNotifications(), []);
  f.enable('notes','complaints');
  assert.ok(f.as('faculty').deleteNote('n1').success);
  assert.ok(api.updateComplaint('cmp-001', { description:'Updated' }).success);
  const before = new Map(f.map);
  assert.deepEqual(migrateLegacyData(f.storage, { apply:true, links }).imports, []);
  assert.deepEqual(f.map, before);
});

test('migration reports duplicate IDs, malformed archives, shared collisions, bad references and unknown authors', () => {
  const f = fixture();
  f.as();
  const d = f.data();
  d.announcements.push({ id:'wrong', authorId:'unknown', title:'Unknown', audience:'all' });
  d.submissions.push({ id:'orphan', assignmentId:'missing', studentId:'STU001' });
  d.gatePasses.push({ id:pass.id, studentId:'STU001', roomId:'rm-alpha-102', hostelId:'alpha',
    departureAt:pass.leavingTime, returnAt:pass.returnTime, status:'pending', reason:'Original' });
  f.save(d);
  f.put(legacyKeys.notes,[notes[0],notes[0]]);
  f.put(legacyKeys.gatePasses,[pass]);
  f.storage.setItem(legacyKeys.complaints, 'bad json');
  const before = new Map(f.map);
  const report = migrateLegacyData(f.storage, { apply:true });
  assert.deepEqual(f.map, before);
  assert.deepEqual(report.issues.map(i => i.id).sort(), ['wrong','orphan','n1','n1',pass.id,legacyKeys.complaints].sort());
  assert.throws(() => activateWorkflow(f.storage, 'announcements', { verified:true, archiveOnly:['wrong'] }));
});

test('invalid shared envelopes and failed backup writes never replace the original', () => {
  const f = fixture();
  for (const raw of ['broken', '{"version":3}', '{"version":2,"data":{}}']) {
    f.storage.setItem(DATA_KEY, raw);
    assert.throws(() => f.as(), /recovery/);
    assert.throws(() => migrateLegacyData(f.storage, { apply:true }), /recovery/);
    assert.equal(f.storage.getItem(DATA_KEY), raw);
  }
  const g = fixture();
  g.put(legacyKeys.rooms, students);
  const before = new Map(g.map);
  g.storage.setItem = key => { if (key.startsWith('uv_shared_backup_')) throw new Error('quota'); };
  assert.throws(() => g.as(), /quota/);
  assert.throws(() => migrateLegacyData(g.storage, { apply:true }), /quota/);
  assert.deepEqual(g.map, before);
});

test('activation requires explicit verification and migration and preserves other flags in disposable storage', () => {
  const f = fixture();
  f.put(legacyKeys.attendance, history);
  f.enable('rooms');
  f.as();
  assert.throws(() => activateWorkflow(f.storage, 'attendance', { verified:true }));
  migrateLegacyData(f.storage, { apply:true });
  assert.throws(() => activateWorkflow(f.storage, 'attendance', { verified:true }));
  assert.throws(() => activateWorkflow(f.storage, 'announcements'));
  assert.throws(() => activateWorkflow(f.storage, 'unknown', { verified:true }));
  assert.deepEqual(f.read(FLAGS_KEY), { rooms:true });
  const backup = activateWorkflow(f.storage, 'announcements', { verified:true });
  assert.equal(f.read(backup)[FLAGS_KEY], '{"rooms":true}');
  assert.deepEqual(f.read(FLAGS_KEY), { rooms:true, announcements:true });
  assert.equal(activateWorkflow(f.storage, 'announcements', { verified:true }), null);
  const archiveOnly = attendance.subjects.map(s => 'Semester 6/' + s.code);
  activateWorkflow(f.storage, 'attendance', { verified:true, archiveOnly });
  assert.deepEqual(f.data().attendance, []);
  assert.deepEqual(f.read(FLAGS_KEY), { rooms:true, announcements:true, attendance:true });
});

test('service initialization alone keeps all seven workflow writes gated while the shared profile remains available', () => {
  const f = fixture();
  const faculty = f.as('faculty');
  const student = f.as();
  const warden = f.as('warden');
  const checks = {
    attendance: faculty.markAttendance([{ ...owner, subjectId:'CS301', studentId:'STU001', status:'present', date:'2026-01-01' }]),
    assignments: faculty.createAssignment({ ...owner, subjectId:'CS301', title:'Homework', maxMarks:10, dueAt:'2099-01-01', status:'published' }),
    notes: faculty.createNote({ ...owner, subjectId:'CS301', title:'Lesson' }),
    rooms: warden.allocateRoom('STU001','rm-alpha-104'),
    gatePasses: student.createGatePass({ reason:'Home', departureAt:'2099-01-01', returnAt:'2099-01-02' }),
    complaints: student.createComplaint({ description:'Fan' }),
    announcements: warden.publishAnnouncement({ title:'Notice', audience:'all' }),
  };
  for (const [workflow, result] of Object.entries(checks)) {
    assert.equal(result.success, false);
    assert.ok(result.error.includes('Workflow ' + workflow));
  }
  assert.ok(student.updateStudentProfile({ bio:'Hi' }).success);
  assert.equal(f.storage.getItem(FLAGS_KEY), null);
});

test('a concurrent source change during backup stops migration before the shared write', () => {
  const f = fixture();
  f.as();
  const before = f.storage.getItem(DATA_KEY);
  f.put(legacyKeys.attendance, history);
  const write = f.storage.setItem;
  f.storage.setItem = (key, value) => {
    write(key, value);
    if (key.startsWith('uv_shared_backup_')) write(legacyKeys.attendance, '{}');
  };
  assert.throws(() => migrateLegacyData(f.storage, { apply:true }), /storage changed/);
  assert.equal(f.storage.getItem(DATA_KEY), before);
  assert.equal(f.storage.getItem(legacyKeys.attendance), '{}');
  assert.deepEqual(JSON.parse(f.backups()[0][legacyKeys.attendance]), history);
});

const demoGates = ['attendance', 'assignments', 'notes', 'announcements', 'rooms', 'gatePasses', 'complaints'];
const enabledThrough = count => Object.fromEntries(demoGates.slice(0, count).map(key => [key, true]));

test('empty browser startup enables only verified demo workflows once, without academic records', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.read(FLAGS_KEY), enabledThrough(7));
  assert.equal(f.data().integration.origin, 'fresh');
  assert.deepEqual(migrateLegacyData(f.storage).issues, []);
  for (const key of ['attendance','assignments','submissions','notes','announcements','gatePasses','complaints','notifications']) {
    assert.deepEqual(f.data()[key], []);
  }
  assert.equal(f.data().attendanceHistory, undefined);
  assert.deepEqual(f.backups().map(b => JSON.parse(b[FLAGS_KEY])),
    demoGates.map((_, i) => i === 0 ? null : enabledThrough(i)));
  for (const backup of f.backups()) assert.equal(backup[DATA_KEY], f.storage.getItem(DATA_KEY));
  const before = new Map(f.map);
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.map, before);
});

test('prior data, invalid preferences and unknown keys prevent automatic demo activation', () => {
  for (const [key, raw] of [
    ...Object.values(legacyKeys).map(key => [key, '[]']),
    ['uv_notifications','[]'], ['uv_shared_backup_old','{}'], ['uv_theme','invalid'], ['unknown','dark'],
    [FLAGS_KEY,'{}'], [FLAGS_KEY,'{"notes":false,"rooms":true}'], [FLAGS_KEY,'null'],
    [DATA_KEY,'broken'], [legacyKeys.complaints,'broken'],
  ]) {
    const f = fixture();
    f.storage.setItem(key, raw);
    initializeFreshDemo(f.storage);
    assert.deepEqual([...f.map], [[key, raw]]);
  }
});

test('existing shared edits and intentional opt-outs survive startup even with firstSeen fresh', () => {
  const f = fixture();
  f.as().updateStudentProfile({ bio:'Edited after setup' });
  const existing = new Map(f.map);
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.map, existing);
  f.put(FLAGS_KEY, { attendance:false, rooms:true });
  const configured = new Map(f.map);
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.map, configured);
  assert.equal(f.as().getStudents()[0].bio, 'Edited after setup');
});

test('browser startup leaves reviewed imports, subsequent deletions and unresolved archives alone', () => {
  const f = fixture();
  f.put(legacyKeys.notes, [notes[0], notes[1]]);
  const archive = f.storage.getItem(legacyKeys.notes);
  const links = { notes:{ n1:owner } };
  const report = migrateLegacyData(f.storage, { apply:true, links });
  assert.deepEqual(report.imports, [{workflow:'notes',id:'n1'}]);
  assert.deepEqual(report.issues.map(i => i.id), ['n2']);
  assert.throws(() => activateWorkflow(f.storage, 'notes', { verified:true }), /resolve issues/);
  activateWorkflow(f.storage, 'notes', { verified:true, archiveOnly:['n2'] });
  assert.ok(f.as('faculty').deleteNote('n1').success);
  const before = new Map(f.map);
  initializeFreshDemo(f.storage);
  assert.deepEqual(migrateLegacyData(f.storage, { apply:true, links }).imports, []);
  assert.deepEqual(f.data().notes, []);
  assert.equal(f.storage.getItem(legacyKeys.notes), archive);
  assert.deepEqual(f.map, before);
});

test('a failed activation backup stops demo setup and a later startup cannot resume it', () => {
  const f = fixture();
  const write = f.storage.setItem;
  f.storage.setItem = (key, raw) => {
    if (key.startsWith('uv_shared_backup_')) throw new Error('quota');
    write(key, raw);
  };
  assert.throws(() => initializeFreshDemo(f.storage), /quota/);
  assert.equal(f.storage.getItem(FLAGS_KEY), null);
  const before = new Map(f.map);
  f.storage.setItem = write;
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.map, before);
});

test('demo setup stops if another writer configures flags between activations', () => {
  const f = fixture();
  const write = f.storage.setItem;
  f.storage.setItem = (key, raw) => {
    write(key, raw);
    if (key === FLAGS_KEY) write(key, '{"assignments":false,"attendance":true}');
  };
  assert.throws(() => initializeFreshDemo(f.storage), /Storage changed/);
  assert.deepEqual(f.read(FLAGS_KEY), { assignments:false, attendance:true });
  assert.equal(f.backups().length, 1);
});

test('an opt-out arriving during the activation snapshot cannot be adopted and overwritten', () => {
  const f = fixture();
  const read = f.storage.getItem;
  const configured = { attendance:true, assignments:false };
  f.storage.getItem = key => {
    const value = read(key);
    if (key === legacyKeys.complaints && read(FLAGS_KEY) === '{"attendance":true}') {
      f.put(FLAGS_KEY, configured);
    }
    return value;
  };
  assert.throws(() => initializeFreshDemo(f.storage), /storage changed/i);
  assert.deepEqual(f.read(FLAGS_KEY), configured);
  assert.equal(f.data().integration.origin, 'fresh');
});

test('backup failure at any new gate stops at the last verified flag and never resumes on reload', () => {
  for (let count = 3; count < demoGates.length; count++) {
    const f = fixture();
    const write = f.storage.setItem;
    f.storage.setItem = (key, raw) => {
      if (key.startsWith('uv_shared_backup_') && f.backups().length === count) throw new Error('quota');
      write(key, raw);
    };
    assert.throws(() => initializeFreshDemo(f.storage), /quota/);
    assert.deepEqual(f.read(FLAGS_KEY), enabledThrough(count));
    assert.equal(f.backups().length, count);
    const before = new Map(f.map);
    f.storage.setItem = write;
    initializeFreshDemo(f.storage);
    assert.deepEqual(f.map, before);
  }
});

test('a dropped final flag write is detected even without another activation', () => {
  const f = fixture();
  const write = f.storage.setItem;
  f.storage.setItem = (key, raw) => {
    if (key !== FLAGS_KEY || !JSON.parse(raw).complaints) write(key, raw);
  };
  assert.throws(() => initializeFreshDemo(f.storage), /activation failed/);
  assert.deepEqual(f.read(FLAGS_KEY), enabledThrough(6));
  assert.equal(f.backups().length, 7);
});

test('operator upgrades preserve pre-4A and 4A data, academic work and unrelated opt-outs', () => {
  for (const count of [0, 3]) {
    const f = fixture();
    const student = f.as();
    assert.ok(student.updateStudentProfile({ bio:'Existing edit' }).success);
    if (count) {
      f.put(FLAGS_KEY, { ...enabledThrough(count), announcements:false });
      const faculty = f.as('faculty');
      assert.ok(faculty.markAttendance([{ ...owner, subjectId:'CS301', studentId:'STU001',
        status:'present', date:'2026-01-01' }]).success);
      assert.ok(faculty.createNote({ ...owner, title:'Kept', subjectId:'CS301' }).success);
    }
    const before = new Map(f.map);
    initializeFreshDemo(f.storage);
    assert.deepEqual(f.map, before);
    assert.equal(migrateLegacyData(f.storage, { apply:true }).backup, null);
    for (const gate of demoGates.slice(count)) {
      if (f.read(FLAGS_KEY)?.[gate] === false) continue;
      const flags = f.storage.getItem(FLAGS_KEY);
      const backup = activateWorkflow(f.storage, gate, { verified:true });
      assert.equal(f.read(backup)[FLAGS_KEY], flags);
      assert.equal(activateWorkflow(f.storage, gate, { verified:true }), null);
    }
    assert.deepEqual(f.read(FLAGS_KEY), { ...enabledThrough(7), announcements:count === 0 });
    assert.equal(f.storage.getItem(DATA_KEY), before.get(DATA_KEY));
  }
});

test('unresolved room dependencies block both hostel gates even with an archive waiver', () => {
  const f = fixture();
  f.as();
  f.put(legacyKeys.rooms, [{ id:'STU001', hostelRoom:'A-999' }]);
  const before = new Map(f.map);
  for (const gate of ['gatePasses', 'complaints']) {
    assert.throws(() => activateWorkflow(f.storage, gate, { verified:true, archiveOnly:['STU001'] }), /resolve issues/);
  }
  assert.deepEqual(f.map, before);
});

test('fresh hostel requests reject wrong roles, skipped states and terminal changes without side effects', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);
  const student = f.as(), warden = f.as('warden');
  const gate = student.createGatePass({ reason:'Visit', departureAt:'2099-01-01', returnAt:'2099-01-02' }).data;
  const complaint = student.createComplaint({ description:'Broken lamp' }).data;
  const reject = fn => {
    const before = f.storage.getItem(DATA_KEY);
    assert.equal(fn().success, false);
    assert.equal(f.storage.getItem(DATA_KEY), before);
  };
  for (const api of [student, f.as('faculty'), f.as('warden','WAR002')]) {
    reject(() => api.updateGatePassStatus(gate.id, 'approved', 'OK'));
    reject(() => api.updateComplaintStatus(complaint.id, 'in_progress', 'Assigned'));
    assert.deepEqual(api.getHostelComplaints(), []);
  }
  reject(() => f.as('student','STU007').cancelGatePass(gate.id));
  reject(() => f.as('student','STU007').deleteComplaint(complaint.id));
  reject(() => warden.updateGatePassStatus(gate.id, 'returned', 'Early'));
  reject(() => warden.updateComplaintStatus(complaint.id, 'resolved', 'Skipped'));
  reject(() => warden.updateComplaintStatus(complaint.id, 'in_progress', ' '));
  assert.ok(warden.updateGatePassStatus(gate.id, 'approved', 'OK').success);
  reject(() => student.cancelGatePass(gate.id));
  for (const status of ['in_progress', 'resolved', 'closed']) {
    assert.ok(warden.updateComplaintStatus(complaint.id, status, status + ' remarks').success);
  }
  reject(() => warden.updateComplaintStatus(complaint.id, 'in_progress', 'Reopen'));
  reject(() => student.updateComplaint(complaint.id, { description:'Edited' }));
  assert.equal(student.getStudentComplaints('STU001')[0].resolution, 'resolved remarks');
  assert.deepEqual(f.as('faculty').getNotifications(), []);
});

test('repeatable seed migration adds missing students without overwriting existing data and validates uniqueness', () => {
  const f = fixture();
  const initialEight = students.slice(0, 8).map(s => structuredClone(s));
  initialEight[0].bio = 'Custom edited bio';
  initialEight[0].email = 'custom@example.com';

  const preservedCollections = {
    attendance: [{ id: 'att-1', studentId: 'STU001', classId: 'Computer Science:6:A', subjectId: 'CS301', date: '2026-01-01', status: 'present', facultyId: 'FAC001' }],
    assignments: [{ id: 'asg-1', title: 'Existing Assignment', classId: 'Computer Science:6:A', subjectId: 'CS301', dueAt: '2099-01-01', maxMarks: 100, status: 'published', facultyId: 'FAC001', authorId: 'FAC001' }],
    submissions: [{ id: 'sub-1', assignmentId: 'asg-1', studentId: 'STU001', contentUrl: 'https://example.com/work', status: 'submitted', grade: null, feedback: '' }],
    notes: [{ id: 'note-1', title: 'Existing Note', description: 'Keep', classId: 'Computer Science:6:A', subjectId: 'CS301', facultyId: 'FAC001', authorId: 'FAC001' }],
    gatePasses: [],
    complaints: [],
    announcements: [{ id: 'ann-1', title: 'Existing Notice', description: 'Keep', audience: 'all', authorId: 'FAC001' }],
    notifications: [{ id: 'not-1', recipientId: 'STU001', title: 'Existing Alert', message: 'Keep', isRead: false }],
  };

  f.save({
    students: initialEight,
    rooms: structuredClone(rooms),
    blocks: structuredClone(blocks),
    ...preservedCollections,
    integration: { origin: 'shared', profileIssues: [] },
  });

  const api = f.as('faculty');
  assert.equal(f.data().students.length, 30);
  assert.equal(f.data().students[0].bio, 'Custom edited bio');
  assert.equal(f.data().students[0].email, 'custom@example.com');
  assert.equal(f.data().students[0].roomId, 'rm-alpha-102');
  assert.deepEqual(f.data().rooms, rooms);
  for (const [key, value] of Object.entries(preservedCollections)) {
    assert.deepEqual(f.data()[key], value);
  }
  assert.equal(f.backups().length, 1);

  // Repeating initialization is a complete no-op (no duplicate students, no extra backup)
  const snapshotAfter = new Map(f.map);
  f.as('faculty');
  assert.deepEqual(f.map, snapshotAfter);
  assert.equal(api.getStudents().length, 24);
  assert.equal(api.getClassStudents('Computer Science:6:A').length, 12);
  assert.equal(api.getClassStudents('Computer Science:6:B').length, 12);

  // Reject duplicate ID or colliding rollNo before saving
  const rawBeforeReject = f.storage.getItem(DATA_KEY);
  assert.throws(() => createUniversityService({
    storage: f.storage,
    seeds: { ...seeds, students: [...students, { ...students[8], id: 'STU031' }] },
    getUser: () => ({ role: 'faculty', id: 'FAC001' }),
  }), /Duplicate student roll number/);
  assert.equal(f.storage.getItem(DATA_KEY), rawBeforeReject);

  assert.throws(() => createUniversityService({
    storage: f.storage,
    seeds: { ...seeds, students: [...students, { ...students[8], rollNo: 'CS2021999' }] },
    getUser: () => ({ role: 'faculty', id: 'FAC001' }),
  }), /Duplicate student ID/);
  assert.equal(f.storage.getItem(DATA_KEY), rawBeforeReject);
});

test('fresh demo startup enables all 7 workflows with 30 students and zero issues for unallocated students', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);

  assert.equal(f.data().students.length, 30);
  assert.deepEqual(migrateLegacyData(f.storage).issues, []);
  assert.deepEqual(f.read(FLAGS_KEY), enabledThrough(7));

  const faculty = f.as('faculty');
  const warden = f.as('warden');
  const student = f.as('student', 'STU001');

  assert.equal(faculty.getStudents().length, 24);
  assert.equal(faculty.getClassStudents('Computer Science:6:A').length, 12);
  assert.equal(faculty.getClassStudents('Computer Science:6:B').length, 12);
  assert.deepEqual(warden.getResidents().map(r => r.id), ['STU001', 'STU007']);

  // Smoke-check all 7 active shared workflows
  assert.ok(faculty.markAttendance([{ ...owner, subjectId: 'CS301', studentId: 'STU001', status: 'present', date: '2026-01-01' }]).success);
  const asg = faculty.createAssignment({ ...owner, subjectId: 'CS301', title: 'Tree Lab', maxMarks: 20, dueAt: '2099-01-01', status: 'published' });
  assert.ok(asg.success);
  assert.ok(student.submitAssignment({ assignmentId: asg.data.id, contentUrl: 'https://example.com/sub' }).success);
  assert.ok(faculty.createNote({ ...owner, subjectId: 'CS301', title: 'Lecture 1' }).success);
  assert.ok(faculty.publishAnnouncement({ title: 'Welcome', audience: 'all' }).success);
  assert.ok(warden.allocateRoom('STU001', 'rm-alpha-104').success);
  assert.ok(student.createGatePass({ reason: 'Home', departureAt: '2099-01-01', returnAt: '2099-01-02' }).success);
  assert.ok(student.createComplaint({ description: 'Light flicker' }).success);
});

test('valid preferences alone allow setup once and never override evidence of earlier use', () => {
  const f = fixture();
  f.storage.setItem('uv_theme', 'light');
  f.storage.setItem('uv_appearance_mode', 'system');
  f.storage.setItem('uv_selected_role', 'warden');
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.read(FLAGS_KEY), enabledThrough(7));
  assert.equal(f.storage.getItem('uv_appearance_mode'), 'system');
  assert.equal(f.backups().length, 7);
  initializeFreshDemo(f.storage);
  assert.equal(f.backups().length, 7);
  const old = fixture();
  old.storage.setItem('uv_theme', 'light');
  old.put('uv_shared_backup_old', {});
  initializeFreshDemo(old.storage);
  assert.equal(old.read(FLAGS_KEY), null);
});

test('review enables only missing gates with verified backups and retains edits and opt-outs', () => {
  const f = fixture();
  f.as().updateStudentProfile({ bio: 'Keep the edit' });
  f.put(FLAGS_KEY, { ...enabledThrough(3), announcements: false });
  const before = new Map(f.map);
  const review = reviewDemoUpgrade(f.storage);
  assert.deepEqual(f.map, before);
  assert.deepEqual(review.ready, ['rooms', 'gatePasses', 'complaints']);
  assert.deepEqual(review.disabled, ['announcements']);
  review.activate();
  assert.equal(f.storage.getItem(DATA_KEY), before.get(DATA_KEY));
  assert.deepEqual(f.read(FLAGS_KEY), { ...enabledThrough(7), announcements: false });
  assert.equal(f.backups().length, 3);
  assert.equal(f.backups()[0][FLAGS_KEY], before.get(FLAGS_KEY));
  assert.deepEqual(reviewDemoUpgrade(f.storage).ready, []);
  assert.throws(() => review.activate(), /Storage changed/);
  assert.equal(f.backups().length, 3);
});

test('stale review and failed upgrade backups preserve opt-outs and stop at the last verified write', () => {
  const f = fixture();
  f.as();
  f.put(FLAGS_KEY, enabledThrough(3));
  const review = reviewDemoUpgrade(f.storage);
  f.put(FLAGS_KEY, { ...enabledThrough(3), complaints: false });
  assert.throws(() => review.activate(), /Storage changed/);
  assert.equal(f.backups().length, 0);
  const write = f.storage.setItem;
  f.storage.setItem = (key, value) => {
    if (key.startsWith('uv_shared_backup_') && f.backups().length === 1) throw new Error('quota');
    write(key, value);
  };
  assert.throws(() => reviewDemoUpgrade(f.storage).activate(), /quota/);
  initializeFreshDemo(f.storage);
  assert.deepEqual(f.read(FLAGS_KEY), { ...enabledThrough(4), complaints: false });
  f.storage.setItem = write;
  reviewDemoUpgrade(f.storage).activate();
  assert.deepEqual(f.read(FLAGS_KEY), { ...enabledThrough(6), complaints: false });
});

test('review blocks imports, unresolved requests and dependent room workflows without dropping records', () => {
  const f = fixture();
  f.as();
  f.put(legacyKeys.complaints, [complaints[0]]);
  f.put(legacyKeys.attendance, { 'Semester 6': [] });
  const saved = new Map(f.map);
  const review = reviewDemoUpgrade(f.storage);
  assert.deepEqual(review.blocked.map(item => item.key), ['attendance', 'complaints']);
  review.activate();
  assert.equal(f.storage.getItem(DATA_KEY), saved.get(DATA_KEY));
  assert.equal(f.storage.getItem(legacyKeys.complaints), saved.get(legacyKeys.complaints));
  assert.equal(f.storage.getItem(legacyKeys.attendance), saved.get(legacyKeys.attendance));
  assert.equal(f.read(FLAGS_KEY).complaints, undefined);
  const g = fixture();
  g.as();
  const data = g.data();
  data.rooms.find(room => room.id === 'rm-alpha-102').occupiedBeds = 0;
  g.save(data);
  assert.deepEqual(reviewDemoUpgrade(g.storage).blocked.map(item => item.key),
    ['rooms', 'gatePasses', 'complaints']);
});

test('dropped shared writes stop setup before any activation', () => {
  const f = fixture();
  f.storage.setItem = () => {};
  assert.throws(() => initializeFreshDemo(f.storage), /write failed/);
  assert.equal(f.map.size, 0);
});

test('a transfer keeps complaint room history private and does not grant old room access', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);
  const student = f.as();
  const warden = f.as('warden');
  assert.ok(student.createComplaint({ description: 'Lamp broken' }).success);
  assert.ok(warden.allocateRoom('STU001', 'rm-alpha-104').success);
  assert.equal(student.getStudentComplaints('STU001')[0].roomNumber, 'A-102');
  assert.equal(warden.getHostelComplaints()[0].roomId, 'rm-alpha-102');
  assert.deepEqual(student.getRooms().map(room => room.roomNumber), ['A-104']);
  assert.deepEqual(f.as('student', 'STU007').getStudentComplaints('STU001'), []);
  assert.deepEqual(f.as('faculty').getStudentComplaints('STU001'), []);
  assert.equal(f.data().complaints[0].roomNumber, undefined);
});

test('hostel writes require their own nonblank text and leave no invalid migration rows or alerts', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);
  const student = f.as();
  const before = new Map(f.map);
  for (const invalid of [undefined, '', '   ', 2]) {
    assert.equal(student.createComplaint({ reason: 'Fan', description: invalid }).success, false);
    assert.equal(student.createGatePass({ reason: invalid, description: 'Trip',
      departureAt: '2099-01-01', returnAt: '2099-01-02' }).success, false);
  }
  assert.deepEqual(f.map, before);
  assert.deepEqual(migrateLegacyData(f.storage).issues, []);
});

test('timetable lab codes cannot extend the academic scope assigned to FAC001', () => {
  const f = fixture();
  initializeFreshDemo(f.storage);
  const faculty = f.as('faculty');
  assert.deepEqual(faculty.getFacultySubjects().map(subject => subject.code), ['CS301']);
  assert.equal(faculty.markAttendance([{ ...owner, subjectId: 'CS301L', studentId: 'STU001',
    date: '2026-01-01', status: 'present' }]).success, false);
  assert.equal(f.data().attendance.length, 0);
});
