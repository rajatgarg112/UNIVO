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
| Gate pass | reason, destination, departureAt, returnAt. The service derives studentId, hostelId and roomId. Pending passes can be approved or rejected by the Warden or cancelled by the Student. Approved passes can be marked returned. Decisions require remarks. |
| Complaint | title, description, category. The service derives studentId, hostelId and roomId. Status follows open → in_progress → resolved → closed. The owner may edit the description or delete only while open. Resolution records remarks and resolvedAt. |
| Announcement | title, description, audience (all/student/faculty/warden), authorId. Staff publish. Only authors may edit or delete. Authors retain access across audience changes. Publication notifies only the selected audience. Author readback confirms persistence and cannot prove delivery. |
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

## Coordinated portal follow-up

- Rajat's FacultyAnnouncements.jsx consumes the shared feed, filters all four audiences and explains author visibility. Faculty pages read the cutover flags for their integration hints. See [workflow readiness](WORKFLOW_READINESS.md) for the verified Faculty–Student paths and remaining gates.
- Pranav's Announcements.jsx should remove the recipient-only `isWardenVisibleAudience` condition from create, update and reconciliation. Use the existing readback path for every authored audience. Compare id, authorId, title, description and audience. Retain pending verification when a refreshed match is missing. Keep deletion safeguards. Replace the recipient-only reconciliation and request-accepted messages, information banner and empty state. Add student and faculty to the audience filter. In WardenAnnouncementModal.jsx remove the “Not visible” suffixes and replace the warning with a reminder that author visibility does not confirm delivery.
- Pranav's GatePasses.jsx and WardenGatePassModal.jsx currently handle the pending queue only. Keep pending counts and approval/rejection on `getPendingGatePasses()`. Add a separate history view from `getHostelGatePasses()` and replace the unavailable-history copy. Verify decisions by ID and status in history. Only approved passes should expose `updateGatePassStatus(id, 'returned', remarks)`. Refresh both selectors after a decision. Other history rows are read-only. The service stores the current status and latest review on the original request.
- Tanvi should check HostelOverview's session-first email and avatar after a fresh login. The shared contact email can differ from the demo login email. Verify Profile save/reload and Topbar search, Dashboard attendance and assignment totals, the historical attendance baseline, hostel room details and Student receipt of decisions before activation. No Student archive writer should be restored.

The operator functions `migrateLegacyData(storage, {apply, links})` and `activateWorkflow(storage, workflow, {verified, archiveOnly})` are separate from the React context. See [activation prerequisites](STUDENT_DATA_MIGRATION.md#operator-procedure).
