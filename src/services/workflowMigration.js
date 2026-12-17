// Only a new demo can activate automatically. Existing installations require review.
import students from '../data/students.json' with { type: 'json' };
import rooms from '../data/hostelRooms.json' with { type: 'json' };
import blocks from '../data/hostelBlocks.json' with { type: 'json' };
import attendance from '../data/attendance.json' with { type: 'json' };
import { classIdFor, requireValue } from './universityService.js';
import { consistentRoom, isObsoleteLabel, resolveRoom, unique } from './studentRecords.js';
import { backUp, DATA_KEY, FLAGS_KEY, legacyKeys, persistMigration, prepareStorage } from './storage.js';

const workflows = ['attendance', 'assignments', 'notes', 'announcements', 'rooms', 'gatePasses', 'complaints'];
const prerequisites = workflow => ['gatePasses', 'complaints'].includes(workflow) ? [workflow, 'rooms'] : [workflow];
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const string = value => typeof value === 'string' && value.trim().length > 0;
const http = value => string(value) && /^https?:\/\//i.test(value) && URL.canParse(value);
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const time = value => string(value) && date(value.slice(0, 10)) &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) && Number.isFinite(Date.parse(value));
const facultyClass = (data, row) => row.facultyId === 'FAC001' &&
  attendance.subjects.some(s => s.code === row.subjectId && s.faculty === 'Dr. Priya Nair') &&
  data.students.some(s => s.department === 'Computer Science' && Number(s.semester) === 6 &&
    classIdFor(s) === row.classId);

function validate(data, key, row) {
  requireValue(string(row.id), 'Missing ID');
  for (const field of ['title', 'description', 'category', 'destination', 'feedback', 'remarks']) {
    requireValue(row[field] == null || typeof row[field] === 'string', 'Invalid ' + field);
  }
  const student = unique(data.students, 'id', row.studentId);
  if (key === 'attendance') {
    requireValue(student && classIdFor(student) === row.classId && facultyClass(data, row),
      'Unresolved attendance owner, class or subject');
    requireValue(date(row.date) && row.date <= new Date().toISOString().slice(0, 10) &&
      ['present', 'absent', 'late', 'excused'].includes(row.status), 'Invalid attendance date or status');
    requireValue(data.attendance.filter(a => a.studentId === row.studentId && a.date === row.date &&
      a.classId === row.classId && a.subjectId === row.subjectId).length === 1, 'Duplicate attendance');
  } else if (key === 'submissions') {
    const assignment = unique(data.assignments, 'id', row.assignmentId);
    requireValue(student && assignment && assignment.classId === classIdFor(student) && http(row.contentUrl) &&
      time(row.submittedAt) && ['submitted', 'graded'].includes(row.status), 'Invalid submission or reference');
    requireValue(data.submissions.filter(s => s.assignmentId === row.assignmentId &&
      s.studentId === row.studentId).length === 1, 'Duplicate submission');
    if (row.status === 'graded') requireValue(row.gradedBy === assignment.facultyId && time(row.gradedAt) &&
      Number.isFinite(row.grade) && row.grade >= 0 && row.grade <= assignment.maxMarks, 'Invalid grade or grader');
    else requireValue(row.grade == null && !row.gradedBy, 'Unexpected grade on ungraded submission');
  } else if (key === 'announcements') {
    requireValue(string(row.title) && ['FAC001', 'WAR001'].includes(row.authorId) &&
      ['student', 'faculty', 'warden', 'all'].includes(row.audience), 'Invalid author, title or audience');
  } else if (key === 'assignments' || key === 'notes') {
    requireValue(string(row.title) && row.authorId === row.facultyId && facultyClass(data, row),
      'Unresolved faculty owner, class, subject or title');
    if (key === 'assignments') requireValue(['draft', 'published', 'closed'].includes(row.status) &&
      Number.isFinite(row.maxMarks) && row.maxMarks > 0 && (time(row.dueAt) || date(row.dueAt)),
    'Invalid assignment status, marks or deadline');
    else requireValue(!row.contentUrl || http(row.contentUrl), 'Invalid note URL');
  } else {
    const room = resolveRoom(data, { roomId: row.roomId });
    requireValue(student && room && row.hostelId === room.blockId, 'Unresolved student, room or hostel');
    if (key === 'gatePasses') {
      requireValue(string(row.reason) && (time(row.departureAt) || date(row.departureAt)) &&
        (time(row.returnAt) || date(row.returnAt)) &&
        Date.parse(row.returnAt) > Date.parse(row.departureAt) &&
        ['pending', 'approved', 'rejected', 'returned', 'cancelled'].includes(row.status),
      'Invalid gate pass details or status');
    } else {
      requireValue(string(row.description) && ['open', 'in_progress', 'resolved', 'closed'].includes(row.status),
        'Invalid complaint details or status');
    }
    if (!['open', 'pending', 'cancelled'].includes(row.status)) {
      requireValue(row.reviewedBy === 'WAR001' && row.hostelId === 'alpha' && time(row.reviewedAt) &&
        string(row.remarks), 'Missing or invalid decision evidence');
      if (['resolved', 'closed'].includes(row.status)) {
        requireValue(string(row.resolution) && time(row.resolvedAt), 'Missing resolution evidence');
      }
    } else {
      requireValue(!row.reviewedBy && !row.reviewedAt && !row.remarks, 'Unexpected decision evidence');
    }
  }
}

// Links supply independently verified missing references. Never let them override source facts.
function convert(data, key, row, links) {
  const ref = field => {
    requireValue(row[field] == null || links[field] == null || row[field] === links[field],
      'Conflicting ' + field);
    return row[field] ?? links[field];
  };
  const base = { id: row.id, title: row.title, createdAt: row.createdAt ?? row.date };
  requireValue(!base.createdAt || time(base.createdAt) || date(base.createdAt), 'Invalid record date');
  if (key === 'notes' || key === 'assignments') {
    const note = key === 'notes';
    const subjectId = note ? row.subject : row.subjectCode;
    const facultyId = ref('facultyId');
    requireValue((note ? row.author : row.faculty) === 'Dr. Priya Nair' &&
      (!row.authorId || row.authorId === facultyId) && (!row.subjectId || row.subjectId === subjectId),
    'Unresolved or conflicting author or subject');
    const owned = { ...base, facultyId, authorId: facultyId, classId: ref('classId'), subjectId };
    if (note) return { ...owned, description: row.contentSnippet, contentUrl: row.contentUrl };
    requireValue(row.status === 'pending' && row.grade == null && row.marks == null &&
      !row.submittedDate && !row.submitNotes && !row.submitAttachmentName,
    'Submission or grade needs separate owner, content and evaluation review');
    const dueAt = ref('dueAt');
    requireValue(date(row.dueDate) && time(dueAt) && dueAt.startsWith(row.dueDate) && /(?:Z|[+-]\d{2}:\d{2})$/.test(dueAt),
      'Verify deadline and time zone for the original due date');
    return { ...owned, description: row.description, maxMarks: row.totalMarks, dueAt, status: 'published' };
  }

  const studentId = ref('studentId');
  const student = unique(data.students, 'id', studentId);
  const hostelId = ref('hostelId');
  const room = resolveRoom(data, { roomId: ref('roomId'), hostelRoom: row.roomNumber });
  requireValue(student && room && resolveRoom(data, student) === room && consistentRoom(data, room) &&
    (hostelId == null || hostelId === room.blockId), 'Verify student and original room/hostel');
  const status = String(row.status).toLowerCase().replace(' ', '_');
  const request = { ...base, studentId, roomId: room.id, hostelId: room.blockId,
    reviewedBy: ref('reviewedBy'), reviewedAt: ref('reviewedAt'), remarks: ref('remarks') };
  if (key === 'gatePasses') {
    requireValue(time(row.leavingTime) && time(row.returnTime), 'Missing or invalid travel times');
    return { ...request, status, reason: row.reason, category: row.passType,
      destination: row.destination, departureAt: row.leavingTime, returnAt: row.returnTime };
  }
  return { ...request, status: status === 'pending' ? 'open' : status,
    description: row.description, category: row.category, resolution: ref('resolution'), resolvedAt: ref('resolvedAt') };
}

function archiveAttendance(data, history, report) {
  requireValue(record(history), 'Expected a semester map');
  if (data.attendanceHistory === undefined) {
    data.attendanceHistory = history;
    report.imports.push({ workflow: 'attendance', id: 'aggregate archive' });
  }
  requireValue(JSON.stringify(history) === JSON.stringify(data.attendanceHistory),
    'Archive differs from existing aggregate history');
  for (const [semester, subjects] of Object.entries(history)) {
    if (!/^Semester [1-9]\d*$/.test(semester) || !Array.isArray(subjects)) {
      report.issues.push({ workflow: 'attendance', source: legacyKeys.attendance, id: semester, reason: 'Invalid semester or subject list' });
      continue;
    }
    for (const [index, subject] of subjects.entries()) {
      const attended = subject?.attended ?? subject?.attendedClasses;
      const total = subject?.total ?? subject?.totalClasses;
      const valid = Number.isSafeInteger(attended) && Number.isSafeInteger(total) && attended >= 0 &&
        attended <= total && unique(subjects, 'code', subject?.code) &&
        (subject.attendedClasses ?? attended) === attended && (subject.totalClasses ?? total) === total;
      report.issues.push({ workflow: 'attendance', source: legacyKeys.attendance, id: semester + '/' + (subject?.code ?? index),
        reason: valid ? 'Aggregate only. Verify owner and overlap with baseline' : 'Invalid aggregate' });
    }
  }
}

function flagsFrom(before) {
  const flags = JSON.parse(before[FLAGS_KEY] ?? '{}');
  requireValue(record(flags) && Object.values(flags).every(v => typeof v === 'boolean'), 'Invalid cutover flags');
  return flags;
}

function planMigration(storage, links) {
  const plan = prepareStorage(storage, { students, rooms, blocks });
  const { before, envelope, origin } = plan;
  const { data } = envelope;
  const flags = flagsFrom(before);
  const report = { origin, firstSeen: data.integration.origin, flags, imports: [], issues: [],
    profileIssues: data.integration.profileIssues, backup: null };
  const issue = (workflow, id, reason) => report.issues.push({ workflow, id, reason, source: DATA_KEY });
  if (!unique(data.students, 'id', 'STU001') || !unique(data.blocks, 'id', 'alpha')) {
    issue('rooms', 'demo', 'Missing or duplicate demo student or Alpha block');
  }
  for (const room of data.rooms) {
    if (resolveRoom(data, { roomId: room.id }) !== room || !consistentRoom(data, room) ||
        !['Maintenance', room.occupiedBeds === room.capacity ? 'Occupied' : 'Available'].includes(room.status)) {
      issue('rooms', room.id, 'Invalid room reference, occupancy or status');
    }
  }
  for (const student of data.students) {
    const hasAllocation = Boolean(
      (typeof student.roomId === 'string' && student.roomId.trim()) ||
      (typeof student.hostelRoom === 'string' && student.hostelRoom.trim())
    );
    if (!unique(data.students, 'id', student.id) || (hasAllocation && !resolveRoom(data, student))) {
      issue('rooms', student.id, 'Unresolved student or allocation');
    }
  }
  for (const key of [...workflows, 'submissions']) {
    if (key === 'rooms') continue;
    const workflow = key === 'submissions' ? 'assignments' : key;
    for (const row of data[key]) {
      try {
        requireValue(unique(data[key], 'id', row.id), 'Missing or duplicate ID');
        validate(data, key, row);
      } catch (error) { issue(workflow, row.id, error.message); }
    }
  }

  for (const [key, source] of Object.entries(legacyKeys)) {
    if (before[source] === null) continue;
    try {
      const rows = JSON.parse(before[source]);
      if (key === 'attendance') {
        archiveAttendance(data, rows, report);
        continue;
      }
      requireValue(Array.isArray(rows), 'Expected an array');
      for (const [index, row] of rows.entries()) {
        try {
          requireValue(record(row) && unique(rows, 'id', row.id), 'Missing or duplicate legacy ID');
          if (key === 'rooms') {
            const seed = unique(students, 'id', row.id);
            const student = unique(data.students, 'id', row.id);
            const matches = s => (!row.roomId || row.roomId === s.roomId) &&
              (!row.hostelRoom || row.hostelRoom === s.hostelRoom);
            requireValue(seed && student && (matches(seed) || matches(student) ||
              (isObsoleteLabel(row) && !row.roomId && !data.rooms.some(r => r.roomNumber === row.hostelRoom))),
              'Unconfirmed legacy room assignment');
            continue;
          }
          const imported = data.integration.imported?.[key] ?? [];
          if (imported.includes(row.id)) continue;
          requireValue(!flags[key], 'Already active. Review separately');
          requireValue(!data[key].some(item => item.id === row.id), 'Shared ID collision');
          if (key === 'assignments') {
            requireValue(!data.submissions.some(item => item.assignmentId === row.id),
              'Existing submission references this ID');
          }
          const candidate = convert(data, key, row, links[key]?.[row.id] ?? {});
          validate(data, key, candidate);
          data[key].push(candidate);
          data.integration.imported ??= {};
          data.integration.imported[key] = [...imported, row.id];
          report.imports.push({ workflow: key, id: row.id });
        } catch (error) {
          report.issues.push({ workflow: key, source, id: row?.id ?? index, reason: error.message });
        }
      }
    } catch (error) {
      report.issues.push({ workflow: key, source, id: source,
        reason: error instanceof SyntaxError ? 'The saved archive is unreadable.' : error.message });
    }
  }
  return { plan, report };
}

export function migrateLegacyData(storage, { apply = false, links = {} } = {}) {
  const { plan, report } = planMigration(storage, links);
  if (apply === true) report.backup = persistMigration(storage, plan);
  return report;
}

export function activateWorkflow(storage, workflow, { verified = false, archiveOnly = [], expected } = {}) {
  requireValue(verified === true && Array.isArray(archiveOnly) && workflows.includes(workflow), 'Verify a supported workflow first');
  const { plan: { before }, report } = planMigration(storage, {});
  // Compare the very snapshot being validated and backed up, so a new opt-out
  // cannot become part of a fresh demo's activation plan between two reads.
  requireValue(!expected || JSON.stringify(before) === JSON.stringify(expected),
    'Storage changed during demo setup. Review before activation.');
  const needed = prerequisites(workflow);
  const blocking = report.issues.filter(item => needed.includes(item.workflow) &&
    (item.source === DATA_KEY || item.workflow !== workflow || !archiveOnly.includes(item.id)));
  requireValue(report.origin === 'shared' && JSON.parse(before[DATA_KEY]).data.integration &&
    !blocking.length && !report.imports.some(item => needed.includes(item.workflow)),
    'Complete migration and resolve issues before activation');
  if (report.flags[workflow]) return null;
  const backup = backUp(storage, before);
  const next = JSON.stringify({ ...report.flags, [workflow]: true });
  storage.setItem(FLAGS_KEY, next);
  requireValue(storage.getItem(FLAGS_KEY) === next, 'Storage changed or workflow activation failed. Review flags.');
  return backup;
}

// Count only known, valid preferences. A session, backup, unknown key or even
// an empty flag map is evidence of an existing installation.
function preferencesOnly(storage) {
  const preferences = {
    theme: ['light', 'dark', 'system'],
    uv_theme: ['light', 'dark'],
    uv_appearance_mode: ['light', 'dark', 'system'],
    uv_selected_role: ['student', 'faculty', 'warden'],
  };
  return Object.entries(preferences).filter(([key, values]) =>
    values.includes(storage.getItem(key))).length === storage.length;
}

function validDemo(data) {
  const student = unique(data.students, 'id', 'STU001');
  const subject = unique(attendance.subjects, 'code', 'CS301');
  return student && classIdFor(student) === 'Computer Science:6:A' &&
    subject?.faculty === 'Dr. Priya Nair' && resolveRoom(data, student)?.blockId === 'alpha';
}

// Each gate revalidates and backs up exactly the reviewed snapshot. If any
// step fails, earlier verified steps are retained and the next review is fresh.
function enableReviewed(storage, before, names) {
  const expected = { ...before };
  const flags = flagsFrom(before);
  for (const workflow of names) {
    requireValue(!Object.hasOwn(flags, workflow), 'Workflow already configured.');
    activateWorkflow(storage, workflow, { verified: true, expected });
    flags[workflow] = true;
    expected[FLAGS_KEY] = JSON.stringify(flags);
  }
}

export function initializeFreshDemo(storage) {
  if (!preferencesOnly(storage)) return;
  const { plan, report } = planMigration(storage, {});
  requireValue(report.origin === 'fresh' && !report.issues.length && !report.profileIssues.length &&
    !report.imports.length && validDemo(plan.envelope.data) && preferencesOnly(storage),
    'Demo setup needs review.');
  persistMigration(storage, plan);
  enableReviewed(storage, { ...plan.before, [DATA_KEY]: JSON.stringify(plan.envelope) }, workflows);
}

// Review only missing settings. An explicit false always wins. Keep the
// snapshot private and never expose another user's records in the setup UI.
export function reviewDemoUpgrade(storage) {
  const configured = flagsFrom({ [FLAGS_KEY]: storage.getItem(FLAGS_KEY) });
  if (workflows.every(key => configured[key] === true)) return null;
  const { plan, report } = planMigration(storage, {});
  const { flags, issues, imports, profileIssues } = report;
  const disabled = workflows.filter(key => flags[key] === false);
  const missing = workflows.filter(key => !Object.hasOwn(flags, key));
  if (!missing.length && !disabled.length) return null;

  const data = plan.envelope.data;
  const blocked = [];
  const ready = [];
  const initialized = report.origin === 'shared' && JSON.parse(plan.before[DATA_KEY]).data.integration;
  const demoReady = initialized && validDemo(data) && Array.isArray(profileIssues) && !profileIssues.length;
  for (const key of missing) {
    const needed = prerequisites(key);
    const issue = issues.find(item => needed.includes(item.workflow));
    if (!demoReady) blocked.push({ key, reason: 'Check the demo profile, class and room allocation.' });
    else if (issue) blocked.push({ key, reason: issue.reason });
    else if (imports.some(item => needed.includes(item.workflow))) {
      blocked.push({ key, reason: 'Older records need a verified import first.' });
    } else ready.push(key);
  }
  return {
    ready: [...ready], disabled, blocked,
    activate() {
      requireValue(ready.length, 'No workflows are ready for activation.');
      enableReviewed(storage, plan.before, ready);
    },
  };
}
