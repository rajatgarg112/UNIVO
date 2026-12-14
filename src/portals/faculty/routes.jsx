/* oxlint-disable react/only-export-components -- Lazy route registries export configuration, not refresh boundaries. */
import React, { lazy } from 'react';
const Notifications = lazy(() => import('../shared/Notifications'));
const Settings = lazy(() => import('../shared/Settings'));
const FacultyDashboard = lazy(() => import('./pages/FacultyDashboard'));
const FacultyProfile = lazy(() => import('./pages/FacultyProfile'));
const FacultyClasses = lazy(() => import('./pages/FacultyClasses'));
const FacultySubjects = lazy(() => import('./pages/FacultySubjects'));
const FacultyStudents = lazy(() => import('./pages/FacultyStudents'));
const FacultyTimetable = lazy(() => import('./pages/FacultyTimetable'));
const FacultyAttendance = lazy(() => import('./pages/FacultyAttendance'));
const FacultyAssignments = lazy(() => import('./pages/FacultyAssignments'));
const FacultySubmissions = lazy(() => import('./pages/FacultySubmissions'));
const FacultyNotes = lazy(() => import('./pages/FacultyNotes'));
const FacultyAnnouncements = lazy(() => import('./pages/FacultyAnnouncements'));

export const facultyRoutes = [
  { path: 'dashboard', title: 'Dashboard', Component: FacultyDashboard },
  { path: 'profile', title: 'Profile', Component: FacultyProfile },
  { path: 'classes', title: 'My Classes', Component: FacultyClasses },
  { path: 'subjects', title: 'My Subjects', Component: FacultySubjects },
  { path: 'students', title: 'Students', Component: FacultyStudents },
  { path: 'timetable', title: 'Timetable', Component: FacultyTimetable },
  { path: 'attendance', title: 'Attendance', Component: FacultyAttendance },
  { path: 'assignments', title: 'Assignments', Component: FacultyAssignments },
  { path: 'submissions', title: 'Submissions', Component: FacultySubmissions },
  { path: 'notes', title: 'Notes', Component: FacultyNotes },
  { path: 'announcements', title: 'Announcements', Component: FacultyAnnouncements },
  { path: 'notifications', title: 'Notifications', Component: Notifications },
  { path: 'settings', title: 'Settings', Component: Settings },
];
