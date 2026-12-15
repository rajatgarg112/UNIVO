# UNIVO — Team Contract

## Status and boundaries

Implemented: three demo roles, validated credentials, canonical account IDs, sanitized LocalStorage sessions, logout, role guards, lazy portal route registries, role-specific navigation/search/titles, legacy Student redirects, and integrated Student, Faculty and Warden portals. Existing Student implementations stay in `src/pages/` and existing module components stay in place. Settings reuses ThemeContext; each portal exposes the existing NotificationContext. Public signup is explicitly unavailable; password recovery and OTP remain existing UI demonstrations and do not create sessions.

**Frontend demonstration, not production security:** credentials are intentionally shipped in client code. LocalStorage can be changed by the browser owner; route guards are UI boundaries, not a secure authorization system. No backend, password recovery service, real registration, or secure identity verification is provided. Do not use real credentials or sensitive records. Passwords are excluded from `uv_auth`; AuthContext session updates accept only `name`, `email`, and `avatar`. Login always validates the fixed demo credentials, even if a contact email is edited. Invalid/old sessions (including the previous erroneous STUDENT001 identity) require login again. If storage is unavailable, auth works in memory only.

The shared UniversityDataProvider is active. Student personal edits use the shared student record. [Fresh demo startup](STUDENT_DATA_MIGRATION.md#fresh-demo) enables attendance, assignments, notes, announcements, rooms, gatePasses and complaints individually on an entirely empty origin. Existing installations require [operator review](STUDENT_DATA_MIGRATION.md#operator-procedure). Keep all demo roles in one browser profile on the same origin. LocalStorage cannot coordinate across devices or serialize concurrent edits.

## Ownership

| Developer | Responsibility | Owned files/folders |
| --- | --- | --- |
| Arnav | Core architecture, authentication, routing, shared data design, integration and Library | `src/services/`, `src/pages/Library/`, `src/data/library.json`, `src/config/`, `src/context/`, `src/router/`, `src/portals/registry.js`, `src/portals/shared/`, shared layouts/components, tests, this contract |
| Tanvi | Student Portal | `src/portals/student/`; existing Student pages under `src/pages/` (Dashboard, Profile, Attendance, Timetable, Assignments, NotesHub, Hostel, Placement, Career, clubs, events) and corresponding module components/hooks |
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
| `/faculty` | `dashboard`, `profile`, `classes`, `subjects`, `students`, `timetable`, `attendance`, `assignments`, `submissions`, `notes`, `announcements`, `settings`, `notifications` |
| `/warden` | `dashboard`, `profile`, `hostel`, `rooms`, `residents`, `room-allocation`, `gate-passes`, `complaints`, `announcements`, `settings`, `notifications` |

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

Topbar Student search retains existing content sources and adds navigation matches. Faculty/Warden search indexes only their own navigation for the current role. Enter opens the first match; no-match queries stay in the dropdown. Profile and Settings destinations use the current role. All three bells link to the role-protected shared Notifications page. Badges count only unread items for the authenticated recipient.

## Theme and responsiveness

Preserve all existing red, white, navy and dark styling. Do not replace App.css or ThemeContext.jsx. Preserve light/dark/system behavior. Use current classes, shared components and scoped regular CSS for future additions. No new framework, theme system, global reset, backend, or UI kit. Verify desktop expanded/collapsed Sidebar and mobile drawer. DashboardLayout closes the mobile drawer on navigation.

## Shared contracts and handoff

[SHARED_DATA_API.md](SHARED_DATA_API.md) lists the implemented signatures, permissions and portal behavior. [STUDENT_DATA_MIGRATION.md](STUDENT_DATA_MIGRATION.md) describes verified backups, migration review, validation and explicit per-workflow activation. Use `useUniversityData()` for business records. Keep `getStudentSubmissions(studentId)` and the pending Warden queue contract intact. Never infer recipient delivery from an author's own readback.

- Arnav owns shared services, reconciliation, notification routes and cutover decisions. Library belongs to Arnav.
- Tanvi owns Student pages outside Library. Keep shared contact details authoritative across fresh logins. Confirm ownership and baseline overlap before using historical attendance. Keep the existing assignment and submission integration.
- Rajat owns Faculty UI. Pranav owns Warden announcement verification, audience filters and the history/return UI. Keep business changes coordinated with those owners.

## Git workflow

Task 4B integration baseline `e25b82a8c79d87261f6d2377b5878810c0316d70` on `arnav-changes`. See [verification and remaining legacy review](WORKFLOW_READINESS.md). Submit reviewed changes to `develop` and promote to `main` only after team review and integration verification. Exclude generated dist and node_modules.

## Verification commands

```sh
npm run lint
npm run build
npm test
git diff --check
```

The default Node suite covers authentication, shared service contracts, seed reconciliation, isolated migration and Rajat's Faculty utilities. For browser verification exercise demo login, guards, role-specific bells and badges, profile save and reload, legacy links, each cross-role workflow, theme switching and mobile navigation. Use disposable storage for tests. Historical phase reports apply only to their own baselines.
