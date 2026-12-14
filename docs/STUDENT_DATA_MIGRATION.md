# Student data migration and workflow activation

Existing installations require explicit review for each write gate. Profile edits and recipient notifications work independently. See the [workflow readiness report](WORKFLOW_READINESS.md) for browser evidence and outstanding dependencies.

## Fresh demo

Open the deployed demo over HTTPS (or use localhost) in a new profile and sign in with the demo buttons. Keep all roles on the same origin in that profile. No console setup is needed. Publish as Faculty first, then sign out and sign in as Student to see the work.

Before React mounts, `src/main.jsx` calls `initializeFreshDemo` once. Only an entirely empty LocalStorage qualifies. Any key, including an old backup, a preference, an empty collection, disabled flags or malformed data, skips automatic activation. Never empty an existing installation to make it qualify.

The initializer uses the operator's migration plan, checks for a fresh origin, no imports or issues, and the verified STU001 section A and CS301 references. It persists the seed envelope and calls `activateWorkflow` separately for `attendance`, `assignments` and `notes`. Each activation revalidates and creates a verified backup. Announcements, rooms, gate passes and complaints stay gated. The service on its own still enables nothing.

If setup fails, inspect the reported error and current flags. A failure can leave earlier successful steps in place. An existing envelope prevents automatic retries. Review the remaining steps using the operator procedure. Neither `origin` nor `firstSeen` alone authorizes activation.

## Storage and recovery

`uv_shared_v2` contains `{version:2,data}` with students, rooms, blocks, attendance, assignments, submissions, notes, gatePasses, complaints, announcements and notifications. `data.integration` records first-run origin, personal field conflicts and imported IDs. Optional `data.attendanceHistory` keeps the original semester map outside daily attendance. No second gate pass collection exists.

The first service initialization seeds a fresh install or reconciles an existing installation once. `origin` is `shared` if the envelope already exists, `legacy` for a known archive or flags without an envelope, and `fresh` when all relevant keys are absent. After initialization the dry run reports `shared` and retains the original classification in `firstSeen`. An empty existing collection still counts as existing storage. A fresh demo starts with the current student, room and block seeds and empty workflow arrays. It does not publish example assignments, notes or advisories.

Before changing existing data, initialization, migration and activation each write a new `uv_shared_backup_<UUID>` containing the raw envelope, flags, notifications and legacy values listed below, including null for missing keys. They verify the backup and recheck the source before saving. No-op runs create no backup. Keep one tab open during maintenance. LocalStorage lacks cross-tab transactions. A failed backup, quota error, invalid shared structure or unknown version requires review. Preserve the raw values, export the backup to a safe location and retry on a copy. Never clear storage. To roll back, stop writers, back up current state and restore the reviewed raw shared envelope and flags from the appropriate snapshot on a copy first. A null entry means the key was absent. Never replace an archive or discard intervening edits.

### Automatic reconciliation

- Profile, Dashboard, Topbar and HostelOverview use the authenticated shared student. `uv_students_data` was a full array of seed copies plus personal edits. Merge only unique matching student IDs with compatible roll numbers. Copy valid personal fields changed from seed where shared values are missing or still at seed. Keep shared edits on conflict and review `profileIssues`. Never replay the archive over later edits. Protected values from the archive have no write path.
- For the pre-`588c32a` allocation labels, require a matching seed student, no conflicting stored ID, no real room matching the obsolete label, and an unambiguous current room and block. The verified replacements are STU001 A-204 → A-102, STU002 C-110 → G-102, STU003 B-312 → B-102, STU004 C-208 → G-102, STU006 C-305 → G-104, STU007 A-401 → A-102 and STU008 C-102 → D-102. STU005 B-105 uniquely matches rm-beta-105. Preserve valid transfers. Fill a missing room ID only for a unique label. Raise old counts only as required by these repairs, including the pre-existing unlisted G-104 resident. Never rebuild counts from the roster. Preserve Maintenance.
- When creating an envelope, the existing `uv_notifications` array is adopted once. Unscoped historical notifications retain the original STU001 fallback. They are never broadcast. Archives stay untouched.

## Legacy evidence and current consumers

The historical writers are in the Git history of the corresponding Student pages. The current shared service handles live reads and writes.

| Gate | Historical source and import rule | Current Student consumers |
| --- | --- | --- |
| attendance | `uv_attendance_data_v2` maps Semester N to subject arrays with code, attended and total, sometimes attendedClasses and totalClasses. Archive as-is. Review owner and overlap with attendance.json. No synthetic dates, daily rows or double counting. | Attendance, Dashboard and Profile combine the Semester 6 JSON baseline with shared daily records through attendanceStats. |
| assignments | `uv_assignments_local_v1` array combines faculty name, subjectCode, dueDate, totalMarks and pending/submitted/graded status. Require a verified class, faculty and precise deadline for a clean pending definition. Keep submittedDate, submitNotes, mock submitAttachmentName, marks and letter grades for manual review. Never infer a submission URL, student or evaluator. | Assignments uses getStudentAssignments, getStudentSubmissions and submitAssignment. Dashboard merges submissions for pending work. Topbar searches shared assignments. |
| notes | `uv_notes_hub_v2` array includes editable author text, subject code in subject, date, contentSnippet, type and downloadCount. Require explicit faculty ownership and class. Map the snippet to description. | NotesHub and Topbar use getNotes. Students have read-only access. |
| rooms | `uv_students_data` plus students, hostelRooms and hostelBlocks JSON. Shared allocations win. Report conflicts, duplicates, missing references, inconsistent counts and status. | HostelOverview, RoomDetailsPage, Profile and HostelRequests read shared allocations. Only the scoped Warden transfers residents. |
| gatePasses | `univo_hostel_gate_passes` array has passType, leavingTime, returnTime, reason and status. No reliable student or historical room. Require both, check room against the resident and map travel times and category. | GatePass lists, creates and cancels the signed-in Student's requests. |
| complaints | `univo_hostel_complaints` array has roomNumber, category, priority, description, date and status. Require verified owner and matching room. Pending becomes open, In Progress becomes in_progress, Resolved becomes resolved. | HostelRequests reads own complaints and uses shared create, update and delete. |
| announcements | The old HostelOverview fetched sample content and rendered static advisories. There was no persistent author-owned collection. Validate existing shared author, audience and title. Do not manufacture announcements. | HostelOverview uses getAnnouncements. |

Historical decisions need verified reviewer, reviewedAt and remarks. Resolutions also need resolution and resolvedAt. Only WAR001 in Alpha is currently mapped. Records for a former room, conflicting evidence, invalid dates, unknown faculty, duplicate IDs and existing shared ID collisions require review. A current login, room number or display name alone cannot prove ownership.

## Operator procedure

Use a disposable copy first. Keep old builds and other tabs closed. Run the following in the Vite development origin's console. The source import is for Vite development only. LocalStorage is scoped to scheme, host and port. A review on localhost cannot activate a deployed origin. For an existing deployment, arrange reviewed access to the same helpers on that origin before cutover.

```js
const ops = await import('/src/services/workflowMigration.js')
const preview = ops.migrateLegacyData(localStorage)
console.table(preview.imports)
console.table(preview.issues)
console.log(preview.firstSeen, preview.profileIssues, preview.flags)
```

1. Review each source, ID and reason. Check the automatic reconciliation above separately. The preview writes nothing. `imports` lists proposed workflow imports and aggregate archival. Resolve personal conflicts with Tanvi and the record owner. An invalid envelope fails closed.
2. Supply independently verified missing fields via `links[workflow][legacyId]`. For assignments use `{facultyId, classId, dueAt}` with a time and verified offset on the original date. For notes use `{facultyId, classId}`. Only FAC001, Dr. Priya Nair, CS301 and Computer Science semester 6 sections are mapped. Hostel records accept `{studentId, roomId, hostelId}` and documented decision fields. Confirm the original time zone of local travel times. Conflicting source fields block conversion. Do not guess values to make an import pass.
3. Preview again with `ops.migrateLegacyData(localStorage, {links})`. After review, explicitly run `ops.migrateLegacyData(localStorage, {links, apply:true})` on the target copy. Check the returned backup key. This processes all eligible records together and leaves unresolved rows in their original archives. No notifications or flags are generated. Imported IDs prevent replays after edits or deletions. Keep archives frozen. New edits from old clients need separate review. Reload, repeat the preview and compare counts, ownership and references.
4. Verify both ends of each workflow in isolated storage, including wrong-role denials, scope, notification isolation, reload and transitions. Confirm all legacy writers are retired. Agree on aggregate overlap with Tanvi. Check the Faculty and Warden coordination items in SHARED_DATA_API.md. Confirm room integrity before gate passes or complaints.
5. Only after that review, Arnav can call `ops.activateWorkflow(localStorage, workflow, {verified:true})` for one of the seven exact gate names. The helper requires initialized shared data, repeats validation, backs up the flags, and merges just that boolean into `uv_shared_cutover`. Reload after activation. Leave unrelated flags alone. A repeat with the same successful checks returns null.

A pending import or shared validation error blocks its workflow. If a legacy record has been explicitly reviewed and will remain archive-only, supply its individual report ID in the `archiveOnly` array alongside `verified:true` for that workflow. For example, an aggregate ID looks like `Semester 6/CS301`. Review all IDs individually. This cannot waive shared errors or unresolved room dependencies. Preserve the review decision with the backup. No waiver deletes a record or creates live attendance.
