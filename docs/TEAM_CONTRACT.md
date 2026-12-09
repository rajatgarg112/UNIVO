# UNIVO Phase 1 — Team Contract

## Status and boundaries

Implemented: three demo roles, validated credentials, canonical account IDs, sanitized LocalStorage sessions, logout, role guards, lazy portal route registries, role-specific navigation/search/titles, legacy Student redirects, and temporary Faculty/Warden pages. Existing Student implementations stay in `src/pages/` and existing module components stay in place. Settings reuses ThemeContext; Student Notifications exposes the existing NotificationContext. Public signup is explicitly unavailable; password recovery and OTP remain existing UI demonstrations and do not create sessions.

**Frontend demonstration, not production security:** credentials are intentionally shipped in client code. LocalStorage can be changed by the browser owner; route guards are UI boundaries, not a secure authorization system. No backend, password recovery service, real registration, or secure identity verification is provided. Do not use real credentials or sensitive records. Passwords are excluded from `uv_auth`; profile updates accept only `name`, `email`, and `avatar`. Login always validates the fixed demo credentials, even if a contact email is edited. Invalid/old sessions (including the previous erroneous STUDENT001 identity) require login again. If storage is unavailable, auth works in memory only.

Faculty and Warden routes are labeled placeholders, including their profiles; no business workflows or shared UniversityDataContext have been implemented. Shared interfaces below are proposals only.

## Ownership

| Developer | Responsibility | Owned files/folders |
| --- | --- | --- |
| Arnav | Core architecture, authentication, routing, shared data design and integration | `src/config/`, `src/context/`, `src/router/`, `src/portals/registry.js`, `src/portals/shared/`, shared layouts/components, tests, this contract |
| Tanvi | Student Portal | `src/portals/student/`; existing Student pages under `src/pages/` (Dashboard, Profile, Attendance, Timetable, Assignments, NotesHub, Library, Hostel, Placement, Career, clubs, events) and corresponding module components/hooks |
| Rajat | Faculty Portal | `src/portals/faculty/` |
| Pranav | Warden Portal | `src/portals/warden/` |

Coordinate changes to shared files with Arnav. Do not edit another developer's portal or move Student pages as part of new portal work.

## Supported roles and demo accounts

Only `student`, `faculty`, and `warden` are supported. Use constants/validation/dashboard mappings from `src/config/roles.js`. Parent and Admin are unsupported.

| Role | ID | Name | Email | Password |
| --- | --- | --- | --- | --- |
| student | STU001 | Aryan Sharma | aryan@universityverse.edu | student123 |
| faculty | FAC001 | Dr. Priya Nair | priya@universityverse.edu | faculty123 |
| warden | WAR001 | Dr. Rajesh Verma | warden@universityverse.edu | warden123 |

Login auto-fill fills credentials; Sign In validates them through AuthContext. Successful login goes to the role dashboard. Authenticated visits to login/signup return to that dashboard. Logout removes the session. A wrong-role URL returns to the user's own dashboard; an unauthenticated protected URL goes to `/login`. Storage events synchronize session changes across tabs.

## Route definitions

Each prefix below owns its entire namespace, including a guarded local 404. Opening a bare portal prefix goes to its dashboard. Route paths in registration are **relative** to that prefix.

| Prefix | Registered relative routes |
| --- | --- |
| `/student` | `dashboard`, `profile`, `attendance`, `timetable`, `assignments`, `notes`, `library`, `hostel`, `hostel/room/:roomId`, `hostel/requests`, `hostel/gatepass`, `placements`, `placements/:id`, `placements/applications`, `placement` (alias), `career`, `career/internships`, `clubs`, `clubs/:clubId`, `events`, `events/:eventId`, `settings`, `notifications` |
| `/faculty` | `dashboard`, `profile`, `classes`, `subjects`, `students`, `timetable`, `attendance`, `assignments`, `submissions`, `notes`, `announcements`, `settings` |
| `/warden` | `dashboard`, `profile`, `hostel`, `rooms`, `residents`, `room-allocation`, `gate-passes`, `complaints`, `announcements`, `settings` |

Existing unprefixed Student routes redirect to `/student` plus the original path, preserving actual dynamic values, query strings, fragments and router state. `/placement` redirects via `/student/placement` to `/student/placements`; query/fragment are retained. Static `placements/applications` takes precedence over `placements/:id`. Existing Student links therefore remain compatible without rewriting page implementations. New Student links should use `/student/...` directly. These aliases remain Student-only; Faculty/Warden do not use unprefixed Student URLs.

Public routes remain `/`, `/about`, `/login`, `/signup`, `/forgot-password`, `/otp-verify`, with `/register` as a compatibility alias for signup. Unknown paths show the existing 404. Features, Modules and Contact fragment links target existing sections. Pricing and footer links without implemented pages are labeled unavailable through `aria-disabled` and a Coming soon tooltip rather than navigating to a broken route.

## Registering pages and navigation independently

1. Add a page under your portal's `pages/` folder (Tanvi retains existing Student page locations).
2. Lazy-import it in your portal's `routes.jsx` and add `{ path, title, Component }` or `{ path, title, element }`. Replace the corresponding placeholder registration when implementing a module.
3. Add a navigation item in your portal's `navigation.js`, inside an existing/new group: `{ label, path, icon, end }`. Paths are absolute (`/faculty/classes`); `icon` is a lucide component reference, not JSX. `end: true` matches only that destination; use `false` intentionally for a section.
4. Do not edit central AppRouter or Sidebar. The registry already imports each portal. Topbar titles derive from matching route `title`, and portal page search derives from navigation.

Example for Rajat:

```jsx
// src/portals/faculty/routes.jsx
const MyClasses = lazy(() => import('./pages/MyClasses'));
// Replace the existing classes placeholder record:
{ path: 'classes', title: 'My Classes', Component: MyClasses }
```

```js
// src/portals/faculty/navigation.js (already registered)
{ label: 'My Classes', path: '/faculty/classes', icon: Users, end: true }
```

Nested registration uses `children: [{ path: ':id', title: 'Class Details', Component: ClassDetails }]`; the parent page must render React Router's `<Outlet />`. Index records use `index: true`. Relative children must stay inside their portal; no absolute cross-portal paths. The legacy Student alias generator also traverses nested route records.

## Shared components and authentication API

All portals reuse DashboardLayout, Sidebar, Topbar, Badge, forms, Modal, Toast and existing CSS as appropriate. Shared placeholders use Badge plus the existing layout and page classes. Use `useAuth()` for `{ user, isLoggedIn, login, logout, updateUser, demoLogin }`. `login({ role, email, password })` returns `{ ok, user }` or `{ ok: false, error }`; arbitrary caller-supplied user objects cannot establish sessions. `demoLogin(role)` remains a compatibility helper using the same credential path. Never implement role selection in signup/profile.

Topbar Student search retains existing content sources and adds navigation matches. Faculty/Warden search indexes only their own navigation until real modules exist. Enter opens the first match; no-match queries stay in the dropdown. Profile and Settings destinations use the current role. Student bell opens existing notifications; Faculty/Warden bells open their Announcements placeholders without displaying Student notification counts.

## Theme and responsiveness

Preserve all existing red, white, navy and dark styling. Do not replace App.css or ThemeContext.jsx. Preserve light/dark/system behavior. Use current classes, shared components and scoped regular CSS for future additions. No new framework, theme system, global reset, backend, or UI kit. Verify desktop expanded/collapsed Sidebar and mobile drawer. DashboardLayout closes the mobile drawer on navigation.

## Proposed shared data contracts — NOT IMPLEMENTED

These are planning interfaces for later integration; current Student LocalStorage keys and data shapes remain unchanged. No migration, repository layer or UniversityDataContext is introduced in Phase 1. Agree these shapes with Arnav before adopting them.

All records use stable string IDs, ISO 8601 timestamp strings and canonical user IDs (`STU001`, `FAC001`, `WAR001`). Dates use `YYYY-MM-DD`; agree campus timezone explicitly. Avoid duplicating user profiles inside records. References must point to existing entities. Proposed storage namespace: `uv_shared_v1_*` (not created yet).

| Entity | Proposed required fields | Proposed lifecycle and ownership |
| --- | --- | --- |
| Attendance | `id`, `studentId`, `facultyId`, `classId`, `subjectId`, `date`, `status`, `updatedAt` | `present`, `absent`, `late`, `excused`; Faculty writes, Student reads; unique student/class/subject/date record (add sessionId if multiple daily sessions) |
| Assignment | `id`, `facultyId`, `classId`, `subjectId`, `title`, `description`, `dueAt`, `maxMarks`, `status`, `createdAt`, `updatedAt` | `draft`, `published`, `closed`; Faculty owns; Student reads published items |
| Submission | `id`, `assignmentId`, `studentId`, `submittedAt`, `contentUrl`, `status`, `grade`, `feedback`, `gradedBy`, `gradedAt` | `submitted`, `returned`, `graded`; Student submits own work, Faculty grades; grading fields nullable until grading; agree resubmission versioning |
| Gate pass | `id`, `studentId`, `hostelId`, `reason`, `destination`, `departureAt`, `returnAt`, `status`, `reviewedBy`, `reviewedAt`, `reviewNote`, `createdAt` | `pending`, `approved`, `rejected`, `cancelled`, `returned`; Student requests, Warden reviews; review fields nullable until decision; return after departure |
| Complaint | `id`, `studentId`, `hostelId`, `roomId`, `category`, `description`, `status`, `assignedTo`, `resolution`, `createdAt`, `updatedAt`, `resolvedAt` | `open`, `in_progress`, `resolved`, `closed`; Student raises, Warden manages; resolution fields nullable until resolved |

Proposed operations (not exported): `listAttendance(studentId)`, `recordAttendance(record)`, `listAssignments(classId)`, `createAssignment(record)`, `submitAssignment(record)`, `gradeSubmission(id, grade, feedback)`, `requestGatePass(record)`, `reviewGatePass(id, decision)`, `createComplaint(record)`, `updateComplaintStatus(id, status)`. Later integration must define validation, transitions, data migration, collision handling and persistence tests together. Frontend role ownership describes demo UI behavior only; production authorization requires a server.

## Git workflow and handoff

Baseline inspected: `e2bd59c`; current branch: `arnav-changes`; integration: `develop`; stable: `main`. Phase 1 is left uncommitted for review. No automatic branch switch, commit, push or merge.

After the user reviews this foundation, Arnav can commit it on `arnav-changes` and open a reviewed PR into `develop`. Teammates should integrate the approved foundation from `develop` into their own feature branches before building pages. Work within owned folders, run lint/build/tests, and submit focused PRs back to `develop`. Promote to `main` only after team review and integration verification. Do not independently rebuild shared auth/layouts or commit generated dist/node_modules.

- Tanvi: keep Student pages in place; register future pages/navigation under `src/portals/student/`; use prefixed URLs for new links.
- Rajat: replace Faculty placeholders one at a time under `src/portals/faculty/pages/`; update only Faculty route/navigation registries.
- Pranav: replace Warden placeholders one at a time under `src/portals/warden/pages/`; update only Warden registries.
- Everyone: use canonical IDs; propose data changes before coupling portals; preserve theme; do not build the complete shared UniversityDataContext yet.

## Verification commands

```sh
npm run lint
npm run build
npm run test:foundation
```

Browser checklist: each demo auto-fill/login and canonical profile; invalid password; wrong-role URL; unauthenticated deep link; reload; logout; legacy dynamic/nested links with query/fragment; role-specific Sidebar/Topbar; light/dark/system; desktop collapse and mobile drawer. Tests validate credential/session behavior, password exclusion, malformed storage and attempted profile privilege escalation. See `docs/PHASE_1_VERIFICATION.md` for actual results and remaining limitations.

## Phase 2 supersedes proposed shared interfaces
UniversityDataProvider and useUniversityData are implemented. See SHARED_DATA_API.md for exact implemented signatures and STUDENT_DATA_MIGRATION.md for mandatory cutover gates. Existing Phase 1 proposed names are historical proposals, not exports. Arnav owns service/migration integration; Tanvi replaces legacy readers/writers; Rajat and Pranav use role-scoped shared APIs. No business UI is added.
