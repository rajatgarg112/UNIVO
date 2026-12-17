# Shared University Data API
Import `{ useUniversityData }` from `src/context/UniversityDataContext.jsx`. Provider is registered inside AuthProvider and outside NotificationProvider. Identity comes from AuthContext. These demo permissions run entirely in the browser.

Queries return copied arrays (unauthorized/invalid queries return []). Mutations return `{success:true,data}` or `{success:false,error}`. Check `api.error` for storage recovery failures. IDs are strings. Newly created records use crypto.randomUUID and ISO timestamps. Writes are immutable, read latest storage, and persist before reporting success. Storage events refresh consumers across tabs. Concurrent writes are last-writer-wins.

## Functions
- `getStudents()` returns the authenticated Student's own record or the staff roster in scope.
- `updateStudentProfile(changes)` updates the signed-in Student and returns the full saved record in `data`. No student ID argument or cutover flag is needed.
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
- `getPendingGatePasses()` returns only pending passes for the mapped Warden.
- `getHostelGatePasses()` returns the same hostel's pending, approved, rejected, cancelled and returned passes. Only WAR001 can read Alpha history. All other callers receive an empty array.
- `createGatePass(data)`
- `cancelGatePass(id)`
- `updateGatePassStatus(id, status, remarks)`
- `getStudentComplaints(studentId)`
- `getHostelComplaints()`
- `createComplaint(data)`
- `updateComplaint(id, data)`
- `deleteComplaint(id)`
- `updateComplaintStatus(id, status, remarks)`
- `getAnnouncements()` returns notices addressed to the caller plus their own authored notices, once each.
- `publishAnnouncement(data)`
- `updateAnnouncement(id, data)`
- `deleteAnnouncement(id)`

## Profile and notifications

The editable strings are email, phone, location, avatar, address and bio. Skills must be a string array. Pass a nonempty partial object. Email must have a local part and domain. Phone and location cannot be blank. A protected or invalid field rejects the entire patch. Identity, name, role, roll number, class, credits, grades, room assignments and other fields are protected. The Student form mirrors email and avatar into the existing session after a successful save. Login keeps using the fixed demo credentials. See [migration](STUDENT_DATA_MIGRATION.md) for the one-time legacy reconciliation.

All bells open the protected `/<role>/notifications` route and show the current recipient's unread count. The shared Notifications page uses `useNotifications()` with `notifications`, `unreadCount`, `markAsRead(id)`, `markAllAsRead()`, `clearAll()` and `addNotification(data)`. The underlying service exposes `getNotifications()`, `changeNotifications(operation, id)` (one, all, clear) and `addNotification(data)`. Read and write operations are scoped to the caller.

## Schemas and permissions
| Record | Fields and permissions |
| --- | --- |
| Attendance | studentId, classId, subjectId, date (YYYY-MM-DD), status (present/absent/late/excused), facultyId, updatedAt. Corrections require correctionReason and preserve history. Duplicate batches are rejected. |
| Assignment | title, description, classId, subjectId, dueAt, maxMarks, status (draft/published/closed), facultyId, authorId. Only the owner can make changes. Submissions prevent deletion or changes to scope and marks. |
| Submission | assignmentId, studentId, contentUrl (HTTP/S), submittedAt, status (submitted/graded), grade, feedback, gradedBy, gradedAt. Student identity comes from authentication. One submission per student and assignment before the deadline. Evaluation takes `{grade, feedback}` with grade between 0 and maxMarks. |
| Note | title, description, classId, subjectId, contentUrl, facultyId, authorId. Faculty owns writes. Students see their class. |
| Gate pass | reason, destination, departureAt, returnAt. The service derives studentId, hostelId and roomId. Pending passes can be approved or rejected by the Warden or cancelled by the Student. Approved passes can be marked returned. Decisions require remarks. Each decision replaces the latest remarks and review time on the original record. Student cards and Warden history show the current decision. |
| Complaint | title, description, category. The service derives studentId, hostelId and roomId. Status follows open → in_progress → resolved → closed. The owner may edit the description or delete only while open. Resolution stores resolution text and resolvedAt. Closing updates remarks while retaining the original resolution. |
| Announcement | title, description, audience (all/student/faculty/warden), authorId. Staff publish. Only authors may edit or delete. Authors retain access across audience changes. Publication notifies only the selected audience. Edits do not resend messages. Existing inbox entries remain after deletion. Author readback confirms persistence and cannot prove delivery. |
| Notification | recipientId, title, message, entityId, isRead, timestamp. NotificationContext acts on the signed-in recipient's records. |

Rooms/blocks/students retain seed JSON shapes. WAR001 may transfer only between distinct Alpha rooms. Allocation requires unambiguous room and block references, valid integer counts, positive capacity and enough counted beds for linked residents. It rejects maintenance and full targets. It updates roomId, hostelRoom, both occupiedBeds counts and both statuses together. Occupied means full, Available means space remains, and Maintenance stays reserved. Unlisted residents still count.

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

## Integrated portal behavior

- Faculty and Warden filter the shared feed by all four audiences. Warden creation and edit verification match ID, author, title, description and audience after refresh. An unverified result stays pending for Refresh / Reconcile. A completely empty response cannot confirm deletion because selectors also return empty arrays on read failure.
- Warden uses `getPendingGatePasses()` for the pending queue and `getHostelGatePasses()` for Alpha history and decision checks. Only approved passes offer Mark Returned. Rejected, cancelled and returned records are read-only.
- Hostel Overview prefers the shared Student email and avatar after login. Student attendance combines the read-only Semester 6 baseline with dated shared rows. Aggregate archives stay out of the calculation.
- Before React mounts, `initializeFreshDemo(storage)` enables all [seven verified workflows](WORKFLOW_READINESS.md) individually on an entirely empty origin. Existing keys prevent automatic activation. Profile and recipient notification writes remain independent. Service construction alone enables no workflow.

The operator functions `migrateLegacyData(storage, {apply, links})` and `activateWorkflow(storage, workflow, {verified, archiveOnly})` are separate from the React context. See [activation prerequisites](STUDENT_DATA_MIGRATION.md#operator-procedure).
