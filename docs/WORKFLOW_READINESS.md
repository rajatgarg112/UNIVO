# UNIVO workflow readiness · Task 4B

15 December 2026 · Baseline `e25b82a8c79d87261f6d2377b5878810c0316d70` on `arnav-changes`, matching synchronized `develop` and `origin/develop`. Includes Warden PR #24 and Student PR #25.

**All seven workflows are ready for fresh demos.** The production preview started with empty LocalStorage, wrote seven verified activation backups and enabled each gate separately before sign-in. No manual setup was needed. Existing installations retain their flags and require [operator review](STUDENT_DATA_MIGRATION.md#operator-procedure).

## Chrome results

Headless Google Chrome 159.0.8154.59 used disposable profiles and the [demo accounts](TEAM_CONTRACT.md#supported-roles-and-demo-accounts). Each run kept all roles on one origin. On development (`http://127.0.0.1:42851`), the original three gates were active. Preview and apply found no outstanding work on that clean fixture. The operator activated the other four gates individually for testing. After verification, fresh profiles repeated the workflows against the production build at `http://127.0.0.1:42852`. Actions used the portal forms. Storage inspection checked persistence, history and backups.

| Gate | Fresh startup | Browser evidence |
| --- | --- | --- |
| attendance | Enabled | FAC001 marked STU001 absent and corrected it to present with a reason in CS301, Computer Science 6A. One dated row retained the earlier status. After reload, the Student saw 36/40 → 37/41 and 122/143 → 123/144 overall. Dashboard and Profile showed 85.4%. |
| assignments | Enabled | Faculty published a 20-mark assignment. Student submitted a link and the pending count fell from one to zero. Faculty opened it and graded 17/20. Student saw the score and matching feedback after reload. Each role received its own publication, submission or evaluation alert. |
| notes | Enabled | Faculty published separate A and B notes. STU001 saw only A in Notes Hub and Topbar search and opened its link. Assignment and note links used controlled HTTPS responses. |
| announcements | Enabled | Faculty and Warden published Student notices, retained them, edited their own content and deleted separate test notices. Both portals filtered all four audiences. Other authors' rows lacked edit/delete actions. Students saw the revised notices and campus-wide notice in Hostel Overview. Faculty-only and Warden-only notices reached the correct staff. |
| rooms | Enabled | WAR001 transferred STU001 from A-102 (2/2 Occupied → 1/2 Available) to A-104 (1/2 Available → 2/2 Occupied). Same-room, full and maintenance targets were disabled. Resident list, Student Hostel Overview and room details reflected the transfer after re-login and refresh. The old room URL showed Room Not Found. |
| gatePasses | Enabled | Student requested three passes and cancelled one. Warden reviewed the two pending requests, approved one, rejected one and later marked the approved pass returned. History showed the corresponding statuses, a returned filter and read-only rejection. Blank remarks failed. Student cards showed the latest decision and remarks after the display fix. |
| complaints | Enabled | Student reported a broken lamp. Warden moved it from open through in progress and resolved to closed. Student saw progress remarks, resolution and separate closing remarks. Edit controls disappeared after work began. |

## Cross-portal checks

- **Delivery and persistence.** Warden received three request alerts and one complaint alert. Student received three gate decisions and three complaint changes. Faculty's inbox stayed empty in this run. Reading one Student announcement reduced the count from three to two across reload. Marking all read left both staff inboxes unchanged. Announcement edits do not re-notify. Deletion leaves publication notifications intact. A simulated stale Warden read in development showed pending verification, then Refresh / Reconcile confirmed the saved notice without republishing.
- **Identity and routes.** A guest was redirected to login. Mismatched role credentials failed. Student access to Faculty notes and Warden allocation, and Warden access to Student notes, redirected to the caller's dashboard. Profile contact email and avatar survived logout and a fresh demo login in Hostel Overview.
- **Layout.** Checked 1536 × 960 and 390 × 844, desktop sidebar collapse/expand, mobile drawer navigation, light/dark switching, refresh and forms in all portals. Faculty attendance and Warden resident and announcement tables scrolled inside their wrappers. Fixed the hidden search container displacing mobile actions and low-contrast staff dialogs in light mode.
- **Library.** A live Open Library title search returned Pride and Prejudice by Jane Austen. Controlled responses exercised loading, empty, HTTP 503 and successful Retry. Local catalogue stock went from 3/5 to 2/5, survived reload and returned to 3/5 after return. The simulated 503 produced the expected network console error. No unexpected console errors or uncaught application errors were observed in the successful workflow runs. External images and fonts were isolated.

## Existing data and test coverage

Nine disposable Chrome fixtures covered pre-4A, Task 4A, disabled rooms, an edited imported note, the legacy review set, malformed complaints, backup failure, invalid flags and malformed shared data. Upgrades preserved the original shared bytes, including profile edits and an existing academic row. No-op activation returned null. Invalid data and failed backups stopped the affected operations.

The unlinked fixture still reports **22 items for individual review**. Original archives remain intact.

- Four Semester 6 aggregates, CS301–CS304, need owner and overlap checks. Archival created no daily rows.
- Assignments 1–6 and notes n1–n6 lack verified deadlines, classes, authors or subject mappings as applicable. Assignment 1 and notes n1 and n5 need independent evidence even where names match.
- Pass gp-002 and complaints cmp-001–cmp-005 need verified ownership and original room evidence. Past decisions also require reviewer evidence.

[Automated testing](TESTING.md) passed 64 Node tests and 22 React tests. Service fixtures additionally exercise invalid and unauthorized transitions, cross-hostel and inconsistent transfers, other-author writes, partial setup and concurrent storage changes. React tests verify rendered controls and messages in jsdom. The browser results above are separate.

## Release boundary

Ready for Task 5 on the demo baseline. An unresolved installation still needs review before affected gates can open. Keep one browser profile, one scheme/host/port and one writer during maintenance. LocalStorage has no cross-tab transactions or cross-device synchronization. Use HTTPS or localhost, writable storage and UUID support. Demo credentials and role checks are client-side. Real student records require a secure backend and server-side authorization.
