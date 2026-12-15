import test from 'node:test';
import assert from 'node:assert/strict';
import students from '../../../data/students.json' with { type: 'json' };
import rooms from '../../../data/hostelRooms.json' with { type: 'json' };
import blocks from '../../../data/hostelBlocks.json' with { type: 'json' };
import attendance from '../../../data/attendance.json' with { type: 'json' };
import { createUniversityService } from '../../../services/universityService.js';
import { DATA_KEY, FLAGS_KEY } from '../../../services/storage.js';
import { facultyNavigation } from '../navigation.js';
import {
  getTodayLocalDate,
  getTodayUtcDate,
  toDueDateEndOfDayIso,
} from './facultyDateUtils.js';

const seeds = { students, rooms, blocks, subjects: attendance.subjects };

function createIsolatedFixture() {
  const map = new Map();
  const storage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
  };
  let currentUser = { id: 'FAC001', role: 'faculty', name: 'Dr. Priya Nair' };
  const api = createUniversityService({
    storage,
    seeds,
    getUser: () => currentUser,
  });

  const as = (role, id, name) => {
    currentUser = { role, id, name, isLoggedIn: true };
    return api;
  };
  const enableFlags = (...workflows) => {
    storage.setItem(
      FLAGS_KEY,
      JSON.stringify(Object.fromEntries(workflows.map((w) => [w, true]))),
    );
  };
  const clearFlags = () => {
    map.delete(FLAGS_KEY);
  };
  const readSharedData = () => JSON.parse(storage.getItem(DATA_KEY)).data;

  return { api, as, enableFlags, clearFlags, readSharedData, map };
}

test('gated Faculty workflows fail closed when uv_shared_cutover is disabled', () => {
  const { api } = createIsolatedFixture();
  const todayUtc = getTodayUtcDate();

  assert.equal(
    api.markAttendance([
      {
        studentId: 'STU001',
        classId: 'Computer Science:6:A',
        subjectId: 'CS301',
        date: todayUtc,
        status: 'present',
      },
    ]).success,
    false,
  );
  assert.equal(
    api.createAssignment({
      title: 'Trees',
      description: 'Implement BST',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      dueAt: toDueDateEndOfDayIso(getTodayLocalDate()),
      maxMarks: 100,
      status: 'published',
    }).success,
    false,
  );
  assert.equal(
    api.createNote({
      title: 'Lecture 1',
      description: 'Intro',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      contentUrl: '',
    }).success,
    false,
  );
  assert.equal(
    api.publishAnnouncement({
      title: 'Notice',
      description: 'Schedule update',
      audience: 'all',
    }).success,
    false,
  );
});

test('Phase 3: Faculty attendance integrates with Student retrieval, duplicate guard, and correction', () => {
  const { as, enableFlags } = createIsolatedFixture();
  enableFlags('attendance');
  const todayUtc = getTodayUtcDate();

  const facultyApi = as('faculty', 'FAC001', 'Dr. Priya Nair');
  const markRes1 = facultyApi.markAttendance([
    {
      studentId: 'STU001',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      date: todayUtc,
      status: 'present',
    },
  ]);
  assert.equal(markRes1.success, true);

  const markRes2 = facultyApi.markAttendance([
    {
      studentId: 'STU002',
      classId: 'Computer Science:6:B',
      subjectId: 'CS301',
      date: todayUtc,
      status: 'late',
    },
  ]);
  assert.equal(markRes2.success, true);

  // Duplicate submission without correctionReason is rejected
  const duplicateRes = facultyApi.markAttendance([
    {
      studentId: 'STU001',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      date: todayUtc,
      status: 'absent',
    },
  ]);
  assert.equal(duplicateRes.success, false);

  // Correction with reason updates status and preserves history
  const correctionRes = facultyApi.markAttendance([
    {
      studentId: 'STU002',
      classId: 'Computer Science:6:B',
      subjectId: 'CS301',
      date: todayUtc,
      status: 'absent',
      correctionReason: 'Updated after roll re-check',
    },
  ]);
  assert.equal(correctionRes.success, true);
  assert.equal(correctionRes.data[0].history.length, 1);
  assert.equal(correctionRes.data[0].history[0].status, 'late');

  // Student Portal retrieves exact same attendance records
  const student1Api = as('student', 'STU001', 'Aryan Sharma');
  const stu1Records = student1Api.getStudentAttendance('STU001');
  assert.equal(stu1Records.length, 1);
  assert.deepEqual(
    {
      studentId: stu1Records[0].studentId,
      classId: stu1Records[0].classId,
      subjectId: stu1Records[0].subjectId,
      date: stu1Records[0].date,
      status: stu1Records[0].status,
      facultyId: stu1Records[0].facultyId,
    },
    {
      studentId: 'STU001',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      date: todayUtc,
      status: 'present',
      facultyId: 'FAC001',
    },
  );

  const student2Api = as('student', 'STU002', 'Priya Nair');
  const stu2Records = student2Api.getStudentAttendance('STU002');
  assert.equal(stu2Records.length, 1);
  assert.equal(stu2Records[0].status, 'absent');
});

test('Phase 4: Faculty assignment, Student submission, and evaluation marks/feedback integrate end-to-end', () => {
  const { as, enableFlags } = createIsolatedFixture();
  enableFlags('assignments');

  const facultyApi = as('faculty', 'FAC001', 'Dr. Priya Nair');
  const dueAt = toDueDateEndOfDayIso(getTodayLocalDate());
  const createRes = facultyApi.createAssignment({
    title: 'AVL Trees Lab',
    description: 'Implement AVL insertion and rotations',
    classId: 'Computer Science:6:A',
    subjectId: 'CS301',
    dueAt,
    maxMarks: 50,
    status: 'published',
  });
  assert.equal(createRes.success, true);
  const assignment = createRes.data;
  assert.equal(assignment.facultyId, 'FAC001');

  // Student retrieves assignment
  const studentApi = as('student', 'STU001', 'Aryan Sharma');
  const studentAssignments = studentApi.getStudentAssignments('STU001');
  assert.equal(studentAssignments.length, 1);
  assert.equal(studentAssignments[0].id, assignment.id);
  assert.equal(studentAssignments[0].maxMarks, 50);

  // Student submits work before end of due date
  const submitRes = studentApi.submitAssignment({
    assignmentId: assignment.id,
    contentUrl: 'https://github.com/aryansharma/avl-lab',
  });
  assert.equal(submitRes.success, true);
  assert.equal(submitRes.data.status, 'submitted');

  // Faculty receives submission and notification
  as('faculty', 'FAC001', 'Dr. Priya Nair');
  const facultyNotifications = facultyApi.getNotifications();
  assert.equal(facultyNotifications.length, 1);
  assert.equal(facultyNotifications[0].title, 'Assignment submitted');

  const facultySubs = facultyApi.getSubmissions(assignment.id);
  assert.equal(facultySubs.length, 1);
  assert.equal(facultySubs[0].id, submitRes.data.id);
  assert.equal(facultySubs[0].studentId, 'STU001');

  // Marks validation blocks exceeding maxMarks or negative values
  assert.equal(
    facultyApi.evaluateSubmission(facultySubs[0].id, { grade: 51, feedback: 'Too high' }).success,
    false,
  );
  assert.equal(
    facultyApi.evaluateSubmission(facultySubs[0].id, { grade: -1, feedback: 'Negative' }).success,
    false,
  );

  // Valid evaluation persists marks & feedback and notifies student
  const evalRes = facultyApi.evaluateSubmission(facultySubs[0].id, {
    grade: 44,
    feedback: 'Clean rotations and edge-case tests',
  });
  assert.equal(evalRes.success, true);
  assert.equal(evalRes.data.status, 'graded');
  assert.equal(evalRes.data.grade, 44);
  assert.equal(evalRes.data.feedback, 'Clean rotations and edge-case tests');

  // Student retrieves updated marks and feedback via getStudentSubmissions
  as('student', 'STU001', 'Aryan Sharma');
  const stuSubs = studentApi.getStudentSubmissions('STU001');
  assert.equal(stuSubs.length, 1);
  assert.equal(stuSubs[0].status, 'graded');
  assert.equal(stuSubs[0].grade, 44);
  assert.equal(stuSubs[0].feedback, 'Clean rotations and edge-case tests');
  assert.equal(stuSubs[0].gradedBy, 'FAC001');

  const stuNotifications = studentApi.getNotifications();
  assert.ok(stuNotifications.some((n) => n.title === 'Submission evaluated'));
});

test('Phase 5: Notes and Announcements integrate across Faculty, Student, and Warden portals', () => {
  const { as, enableFlags } = createIsolatedFixture();
  enableFlags('notes', 'announcements');

  // Notes: Faculty creates, edits, deletes; Student sees class-scoped notes
  const facultyApi = as('faculty', 'FAC001', 'Dr. Priya Nair');
  const noteRes = facultyApi.createNote({
    title: 'Graphs & BFS/DFS',
    description: 'Traversal complexity notes',
    classId: 'Computer Science:6:A',
    subjectId: 'CS301',
    contentUrl: 'https://example.com/graphs.pdf',
  });
  assert.equal(noteRes.success, true);

  as('student', 'STU001', 'Aryan Sharma');
  assert.equal(facultyApi.getNotes().length, 1);
  assert.equal(facultyApi.getNotes()[0].title, 'Graphs & BFS/DFS');

  // Section B student does not see Section A note
  as('student', 'STU002', 'Priya Nair');
  assert.equal(facultyApi.getNotes().length, 0);

  as('faculty', 'FAC001', 'Dr. Priya Nair');
  assert.equal(
    facultyApi.updateNote(noteRes.data.id, {
      title: 'Graphs & BFS/DFS v2',
      description: 'Updated notes',
      classId: 'Computer Science:6:A',
      subjectId: 'CS301',
      contentUrl: 'https://example.com/graphs-v2.pdf',
    }).success,
    true,
  );
  as('student', 'STU001', 'Aryan Sharma');
  assert.equal(facultyApi.getNotes()[0].title, 'Graphs & BFS/DFS v2');

  as('faculty', 'FAC001', 'Dr. Priya Nair');
  assert.equal(facultyApi.deleteNote(noteRes.data.id).success, true);
  as('student', 'STU001', 'Aryan Sharma');
  assert.equal(facultyApi.getNotes().length, 0);

  // Announcements: Author sees own notice across audience; Student/Warden visibility matches audience
  as('faculty', 'FAC001', 'Dr. Priya Nair');
  const annRes = facultyApi.publishAnnouncement({
    title: 'CS301 Quiz Notice',
    description: 'Quiz on Friday at 10 AM',
    audience: 'student',
  });
  assert.equal(annRes.success, true);
  assert.equal(facultyApi.getAnnouncements().length, 1);
  assert.equal(facultyApi.getAnnouncements()[0].id, annRes.data.id);

  as('student', 'STU001', 'Aryan Sharma');
  assert.equal(facultyApi.getAnnouncements().length, 1);

  as('warden', 'WAR001', 'Dr. Rajesh Verma');
  assert.equal(facultyApi.getAnnouncements().length, 0);
  assert.equal(
    facultyApi.updateAnnouncement(annRes.data.id, {
      title: 'Hijack',
      description: 'Blocked',
      audience: 'all',
    }).success,
    false,
  );
  assert.equal(facultyApi.deleteAnnouncement(annRes.data.id).success, false);

  as('faculty', 'FAC001', 'Dr. Priya Nair');
  assert.equal(
    facultyApi.updateAnnouncement(annRes.data.id, {
      title: 'CS301 Quiz Notice (All)',
      description: 'Updated notice',
      audience: 'all',
    }).success,
    true,
  );
  as('warden', 'WAR001', 'Dr. Rajesh Verma');
  assert.equal(facultyApi.getAnnouncements().length, 1);

  as('faculty', 'FAC001', 'Dr. Priya Nair');
  assert.equal(facultyApi.deleteAnnouncement(annRes.data.id).success, true);
  assert.equal(facultyApi.getAnnouncements().length, 0);
});

test('Phase 6: Faculty notifications are recipient-scoped and navigation stays intact', () => {
  const { as, enableFlags } = createIsolatedFixture();
  enableFlags('assignments');

  // Trigger a faculty notification and a student notification
  const facultyApi = as('faculty', 'FAC001', 'Dr. Priya Nair');
  const assignment = facultyApi.createAssignment({
    title: 'Heap Lab',
    description: 'Implement min-heap',
    classId: 'Computer Science:6:A',
    subjectId: 'CS301',
    dueAt: toDueDateEndOfDayIso(getTodayLocalDate()),
    maxMarks: 25,
    status: 'published',
  }).data;

  as('student', 'STU001', 'Aryan Sharma');
  facultyApi.submitAssignment({
    assignmentId: assignment.id,
    contentUrl: 'https://example.com/heap',
  });

  as('faculty', 'FAC001', 'Dr. Priya Nair');
  const facNotes = facultyApi.getNotifications();
  assert.equal(facNotes.length, 1);
  assert.equal(facNotes[0].recipientId, 'FAC001');
  assert.equal(facNotes[0].isRead, false);

  assert.equal(facultyApi.changeNotifications('one', facNotes[0].id).success, true);
  assert.equal(facultyApi.getNotifications()[0].isRead, true);

  assert.equal(facultyApi.changeNotifications('clear').success, true);
  assert.equal(facultyApi.getNotifications().length, 0);

  // Student notification from assignment publish remains untouched
  as('student', 'STU001', 'Aryan Sharma');
  assert.equal(facultyApi.getNotifications().length, 1);

  // Faculty sidebar navigation stays intact with 11 items
  const allPaths = facultyNavigation.flatMap((g) => g.items.map((i) => i.path));
  assert.equal(allPaths.length, 11);
  assert.ok(allPaths.includes('/faculty/dashboard'));
  assert.ok(allPaths.includes('/faculty/announcements'));
});

test('FAC001 sees 24 CS Sem 6 students (12 Sec A, 12 Sec B), search/class filters work, and Warden allocations stay unchanged', () => {
  const { as } = createIsolatedFixture();
  const facultyApi = as('faculty', 'FAC001', 'Dr. Priya Nair');

  const classes = facultyApi.getFacultyClasses();
  assert.deepEqual(classes, ['Computer Science:6:A', 'Computer Science:6:B']);

  const allFacultyStudents = facultyApi.getStudents();
  assert.equal(allFacultyStudents.length, 24);
  assert.ok(allFacultyStudents.every((s) => s.department === 'Computer Science' && Number(s.semester) === 6));
  for (const excludedId of ['STU003', 'STU004', 'STU005', 'STU006', 'STU007', 'STU008']) {
    assert.equal(allFacultyStudents.some((s) => s.id === excludedId), false);
  }

  const secA = facultyApi.getClassStudents('Computer Science:6:A');
  const secB = facultyApi.getClassStudents('Computer Science:6:B');
  assert.equal(secA.length, 12);
  assert.equal(secB.length, 12);
  assert.equal(new Set([...secA, ...secB].map((s) => s.id)).size, 24);
  assert.equal(new Set(allFacultyStudents.map((s) => s.rollNo)).size, 24);

  // Search by name and roll number within class filter
  const searchByRoll = secA.filter((s) => s.rollNo.toLowerCase().includes('cs2021121'));
  assert.equal(searchByRoll.length, 1);
  assert.equal(searchByRoll[0].name, 'Aarav Malhotra');

  const searchByName = secB.filter((s) => s.name.toLowerCase().includes('arjun chawla'));
  assert.equal(searchByName.length, 1);
  assert.equal(searchByName[0].rollNo, 'CS2021132');

  // Warden residents and room occupancy remain unchanged
  const wardenApi = as('warden', 'WAR001', 'Dr. Rajesh Verma');
  const residents = wardenApi.getResidents();
  assert.deepEqual(residents.map((r) => r.id), ['STU001', 'STU007']);
});
