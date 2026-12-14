/* oxlint-disable react/only-export-components -- Lazy route registries export configuration, not refresh boundaries. */
import React, { lazy } from 'react';
const Placeholder = lazy(() => import('./pages/WardenPlaceholder'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const HostelOverview = lazy(() => import('./pages/HostelOverview'));
const Rooms = lazy(() => import('./pages/Rooms'));
const Residents = lazy(() => import('./pages/Residents'));
const RoomAllocation = lazy(() => import('./pages/RoomAllocation'));
const GatePasses = lazy(() => import('./pages/GatePasses'));
const Complaints = lazy(() => import('./pages/Complaints'));
const Settings = lazy(() => import('../shared/Settings'));

export const wardenRoutes = [
  { path: 'dashboard', title: 'Dashboard', Component: Dashboard },
  { path: 'profile', title: 'Profile', Component: Profile },
  { path: 'hostel', title: 'Hostel Overview', Component: HostelOverview },
  { path: 'rooms', title: 'Rooms Management', Component: Rooms },
  { path: 'residents', title: 'Residents', Component: Residents },
  { path: 'room-allocation', title: 'Room Allocation', Component: RoomAllocation },
  { path: 'gate-passes', title: 'Gate Pass Requests', Component: GatePasses },
  { path: 'complaints', title: 'Complaints', Component: Complaints },
  { path: 'announcements', title: 'Announcements', element: <Placeholder title="Announcements" /> },
  { path: 'settings', title: 'Settings', Component: Settings },
];
