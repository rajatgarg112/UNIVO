# UNIVO workflow readiness · Task 4A

15 December 2026 · Baseline `514da48` plus Task 4A. **Three workflows are ready for fresh demos.** Startup requires completely empty LocalStorage, validates the migration plan and references, then activates each verified gate separately. Existing installations keep their flags. No personal browser storage was accessed.

## Workflow audit

All implemented business readers and writers use the shared service. Faculty also reads flags for UI hints. No active legacy archive writer was found. The [six historical sources](STUDENT_DATA_MIGRATION.md#legacy-evidence-and-current-consumers) remain intact. The attendance JSON baseline is read-only.

| Workflow | Shared reads and writes | Fresh demo decision |
| --- | --- | --- |
| attendance | Faculty marks and corrects daily rows. Faculty history, Student Attendance, Dashboard and Profile read them. | **Enabled.** Check historical overlap separately for existing data. |
| assignments | Faculty publishes and evaluates. Student lists and submits. Dashboard, Topbar and submission views read shared records. | **Enabled.** Publication through graded feedback passed. |
| notes | Faculty manages notes. Notes Hub and Topbar read the Student's class. | **Enabled.** Section restrictions passed. |
| announcements | Staff publish and read. Student Hostel Overview and recipient bells receive notices. | **Gated.** One flag also enables the unfinished Warden publishing path. |
| rooms | Warden reads rooms and residents and calls `allocateRoom`. Student pages read allocations. | **Gated.** Verify an Alpha transfer, both bed counts, statuses and Student readback in Chrome. |
| gatePasses | Student creates, reads and cancels. Warden lists pending passes and approves or rejects. | **Gated.** Warden history and return controls are missing. |
| complaints | Student manages open requests. Warden reads the hostel queue and updates status. | **Gated.** Verify open → in_progress → resolved → closed, remarks, resolution and notifications across both UIs. |

## Chrome results

Disposable Chrome 158 profiles used the demo logins on one origin per run. All academic actions used the forms. External links opened mocked HTTPS resources. Records survived logout, login and refresh.

- On Vite development, startup left an existing aggregate archive gated. After preview and apply, the operator reviewed four exact baseline matches as archive-only and activated the four Faculty workflows in that fixture.
- On the production build preview, three workflows worked without console setup. An announcement attempt was blocked and saved nothing. Separate reload checks preserved malformed shared data, a malformed notes archive, mixed flags and an empty flag map. A preference alone prevented activation.

| Path | Evidence |
| --- | --- |
| Attendance | FAC001 marked STU001 present in Computer Science 6A, CS301. Faculty history and storage showed one daily row. Student totals changed from 36/40 to 37/41 and 122/143 to 123/144 overall, even with the matching archive. Dashboard and Profile showed 85.4%. Student Attendance displays totals, with dated rows in Faculty history. |
| Assignments | Student submitted a link and saw Submitted. Dashboard pending count fell from one to zero. Faculty opened the work and graded it 17/20. Student saw Graded, the score and matching feedback. Publication, submission and evaluation bells reached the intended roles. |
| Notes | Faculty published A and B notes. STU001 saw only A in Notes Hub and Topbar and opened its resource. Student access to Faculty notes and Warden access to Student notes redirected to their own dashboards. |
| Announcements | In the rehearsal, Faculty retained a Student-only notice. Student received the bell item and saw the full message at `/student/hostel`. Faculty and Warden received no notice notification. |

## Automated checks and migration fixtures

58 Node and 16 Jest tests passed, including six new startup regressions. Services cover transfers, gate-pass history and complaint decisions. Warden workflows still need browser verification.

Clean seeds had zero issues. The unlinked legacy fixture reported **22 items** for review.

- Semester 6 CS301–CS304 need owner and overlap checks. Aggregate archival created no daily rows.
- Assignment 1 needs deadline and mapping evidence. Notes n1 and n5 need ownership and class. The remaining five assignments and four notes have conflicting or unmapped authors or subjects.
- Pass gp-002 and complaints cmp-001–cmp-005 need owner and original room evidence. Past decisions require reviewer evidence.

Separate fixtures flagged ambiguous rooms, orphan submissions, invalid authors, duplicate IDs, collisions and invalid envelopes. Repeat migration preserved newer edits, intentional deletions and raw archives.

## Before release

1. **Tanvi** should correct session-first email precedence in `HostelOverview.jsx`. After re-login, Profile retained the new contact and avatar while Hostel showed the login email and correct avatar. A-102 details opened and A-104 was denied. Confirm historical overlap and Student receipt of transfers and decisions.
2. **Pranav** should use `getHostelGatePasses()` for history and decision verification, add approved → returned with remarks, and correct Warden announcement author verification, reconciliation, audience filters and modal copy. See the [handoff](SHARED_DATA_API.md#coordinated-portal-follow-up).
3. **Integration** should rerun the browser cases, outstanding Warden checks, tests, lint, build and whitespace checks after merging corrections. Expand the startup list only after each path passes. Use HTTPS or localhost, writable storage, UUID support and one origin for all demo roles.
4. **Existing installations** require the [operator procedure](STUDENT_DATA_MIGRATION.md#operator-procedure). Stop writers, back up, rehearse on a copy, review profile conflicts and individual archive IDs, apply verified mappings and preview again. Resolve pending imports and blockers including room dependencies. Activate one verified gate at a time on the target origin and retest after reload.

This client-side demo cannot secure real academic records.
