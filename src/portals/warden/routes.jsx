/* oxlint-disable react/only-export-components -- Lazy route registries export configuration, not refresh boundaries. */
import React, { lazy } from 'react';
const Placeholder = lazy(() => import('./pages/WardenPlaceholder'));
const Settings = lazy(() => import('../shared/Settings'));

export const wardenRoutes = [
  { path: 'dashboard', title: 'Dashboard', element: <Placeholder title="Dashboard" /> },
  { path: 'profile', title: 'Profile', element: <Placeholder title="Profile" /> },
  { path: 'hostel', title: 'Hostel Overview', element: <Placeholder title="Hostel Overview" /> },
  { path: 'rooms', title: 'Rooms', element: <Placeholder title="Rooms" /> },
  { path: 'residents', title: 'Residents', element: <Placeholder title="Residents" /> },
  { path: 'room-allocation', title: 'Room Allocation', element: <Placeholder title="Room Allocation" /> },
  { path: 'gate-passes', title: 'Gate Pass Requests', element: <Placeholder title="Gate Pass Requests" /> },
  { path: 'complaints', title: 'Complaints', element: <Placeholder title="Complaints" /> },
  { path: 'announcements', title: 'Announcements', element: <Placeholder title="Announcements" /> },
  { path: 'settings', title: 'Settings', Component: Settings },
];
