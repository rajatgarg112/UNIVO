/* oxlint-disable react/only-export-components -- Lazy route registries export configuration, not refresh boundaries. */
import React, { lazy } from 'react';
const Placeholder = lazy(() => import('./pages/FacultyPlaceholder'));
const Settings = lazy(() => import('../shared/Settings'));

export const facultyRoutes = [
  { path: 'dashboard', title: 'Dashboard', element: <Placeholder title="Dashboard" /> },
  { path: 'profile', title: 'Profile', element: <Placeholder title="Profile" /> },
  { path: 'classes', title: 'My Classes', element: <Placeholder title="My Classes" /> },
  { path: 'subjects', title: 'My Subjects', element: <Placeholder title="My Subjects" /> },
  { path: 'students', title: 'Students', element: <Placeholder title="Students" /> },
  { path: 'timetable', title: 'Timetable', element: <Placeholder title="Timetable" /> },
  { path: 'attendance', title: 'Attendance', element: <Placeholder title="Attendance" /> },
  { path: 'assignments', title: 'Assignments', element: <Placeholder title="Assignments" /> },
  { path: 'submissions', title: 'Submissions', element: <Placeholder title="Submissions" /> },
  { path: 'notes', title: 'Notes', element: <Placeholder title="Notes" /> },
  { path: 'announcements', title: 'Announcements', element: <Placeholder title="Announcements" /> },
  { path: 'settings', title: 'Settings', Component: Settings },
];
