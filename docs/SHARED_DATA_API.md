# Shared API (Phase 2)
Import `{ useUniversityData }` from `src/context/UniversityDataContext.jsx`. Provider is registered inside AuthProvider and outside NotificationProvider. Identity comes from AuthContext. These are frontend demo restrictions, not server authorization.

Queries return copied arrays (unauthorized/invalid queries return []). Mutations return `{success:true,data}` or `{success:false,error}`. Check `api.error` for storage recovery failures. All IDs are strings; created IDs use crypto.randomUUID; times are ISO strings. Writes are immutable, read latest storage, and persist before reporting success. Cross-tab storage events refresh consumers; simultaneous writes are last-writer-wins, not transactional across tabs.

## Functions
- `getStudents()`
- `getFacultyClasses()`
- `getFacultySubjects()`
- `getClassStudents(classId)`
- `getStudentAttendance(studentId)`
- `markAttendance(records)`
- `getStudentAssignments(studentId)`
- `getFacultyAssignments()`
- `createAssignment(data)`
- `updateAssignment(id, data)`
- `deleteAssignment(id)`
- `submitAssignment(data)`
- `getSubmissions(assignmentId)`
- `getStudentSubmissions(studentId)` — Students can read only their own submissions, including grade and feedback.
- `evaluateSubmission(id, data)`
- `getNotes()`
- `createNote(data)`
- `updateNote(id, data)`
- `deleteNote(id)`
- `getHostelBlocks()`
- `getRooms()`
- `getResidents()`
- `allocateRoom(studentId, roomId)`
- `getStudentGatePasses(studentId)`
- `getPendingGatePasses()`
- `createGatePass(data)`
- `cancelGatePass(id)`
- `updateGatePassStatus(id, status, remarks)`
- `getStudentComplaints(studentId)`
- `getHostelComplaints()`
- `createComplaint(data)`
- `updateComplaint(id, data)`
- `deleteComplaint(id)`
- `updateComplaintStatus(id, status, remarks)`
- `getAnnouncements()`
- `publishAnnouncement(data)`
- `updateAnnouncement(id, data)`
- `deleteAnnouncement(id)`

## Schemas and permissions
Attendance: studentId, classId, subjectId, date (YYYY-MM-DD), status (present/absent/late/excused), facultyId, updatedAt; corrections require correctionReason and preserve history. Duplicate batches rejected.
Assignments: title, description, classId, subjectId, dueAt, maxMarks, status (draft/published/closed), facultyId, authorId. Owner-only changes; cannot delete with submissions or change scope/marks after submissions.
Submissions: assignmentId, studentId, contentUrl (HTTP/S), submittedAt, status (submitted/graded), grade, feedback, gradedBy, gradedAt. Student identity derived; one submission per student/assignment; deadline enforced. Evaluation takes {grade,feedback}; 0 <= grade <= maxMarks.
Notes: title, description, classId, subjectId, contentUrl, facultyId, authorId. Faculty owns writes; students see their class.
Gate passes: reason, destination, departureAt, returnAt; derived studentId/hostelId/roomId; pending -> approved/rejected; approved -> returned; student can cancel pending. Decisions require remarks.
Complaints: title, description, category; derived studentId/hostelId/roomId; open -> in_progress -> resolved -> closed. Owner may edit description/delete only while open. Resolution records remarks and resolvedAt.
Announcements: title, description, audience (all/student/faculty/warden), authorId; staff creates, owner edits/deletes; reads filtered by audience. Notifications have recipientId, title, message, entityId, isRead, timestamp. Existing NotificationContext methods remain available and only modify the current recipient's records.
Rooms/blocks/students retain seed JSON shapes. Allocation updates roomId/hostelRoom and occupiedBeds, rejects full rooms and unresolved source allocations.

## Demo mappings
FAC001 maps to Dr. Priya Nair subjects in attendance.json (CS301), Computer Science semester 6 classes; class IDs are department:semester:section. Section assignment is an explicit demo assumption. WAR001 scope is alpha, matching hostelBlocks.json. Other staff mappings are not provided. Unresolvable hostelRoom labels are not silently repaired. No historical daily attendance is manufactured.

## Working examples (after coordinated cutover)
```jsx
const api = useUniversityData();
// Tanvi: use AuthContext's user.id
const assignments = api.getStudentAssignments(user.id);
const result = api.submitAssignment({assignmentId, contentUrl:'https://example.com/work'});
// Rajat
const classes = api.getFacultyClasses();
const published = api.createAssignment({title:'Trees',classId:classes[0],subjectId:'CS301',description:'Implement a tree',dueAt:'2099-01-01',maxMarks:100,status:'published'});
// Pranav
const pending = api.getPendingGatePasses();
if (pending.length) api.updateGatePassStatus(pending[0].id,'approved','Approved by warden');
```
Read STUDENT_DATA_MIGRATION.md before enabling workflows. Proposed Phase 1 operation names are superseded by the exact implemented names above.
