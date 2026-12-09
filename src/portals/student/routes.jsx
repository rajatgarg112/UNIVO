/* oxlint-disable react/only-export-components -- Lazy route registries export configuration, not refresh boundaries. */
import React, { lazy } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
// Dashboard Pages
const Dashboard     = lazy(() => import('../../pages/Dashboard/Dashboard'));
const Profile       = lazy(() => import('../../pages/Profile/Profile'));
const Attendance    = lazy(() => import('../../pages/Attendance/Attendance'));
const Timetable     = lazy(() => import('../../pages/Timetable/Timetable'));
const Assignments   = lazy(() => import('../../pages/Assignments/Assignments'));
const NotesHub      = lazy(() => import('../../pages/NotesHub/NotesHub'));
const Library       = lazy(() => import('../../pages/Library/Library'));
const HostelOverview = lazy(() => import('../../pages/Hostel/HostelOverview/HostelOverview'));
const RoomDetailsPage = lazy(() => import('../../pages/Hostel/RoomDetails/RoomDetailsPage'));
const HostelRequests = lazy(() => import('../../pages/Hostel/HostelRequests/HostelRequests'));
const GatePass       = lazy(() => import('../../pages/Hostel/GatePass/GatePass'));

// Placement Module Pages
const PlacementList    = lazy(() => import('../../pages/Placement/PlacementList'));
const PlacementDetails = lazy(() => import('../../pages/Placement/PlacementDetails'));
const MyApplications   = lazy(() => import('../../pages/Placement/MyApplications'));

// Career Module Pages
const CareerPathways   = lazy(() => import('../../pages/Career/CareerPathways'));
const Internships      = lazy(() => import('../../pages/Career/Internships'));

// Clubs & Events Module Pages
const Clubs        = lazy(() => import('../../pages/clubs/Clubs'));
const ClubDetails  = lazy(() => import('../../pages/clubs/ClubDetails'));
const Events       = lazy(() => import('../../pages/events/Events'));
const EventDetails = lazy(() => import('../../pages/events/EventDetails'));

const Settings = lazy(() => import('../shared/Settings'));
const Notifications = lazy(() => import('../shared/Notifications'));
function PlacementAlias() {
  const { search, hash } = useLocation();
  return <Navigate to={'/student/placements' + search + hash} replace />;
}
export const studentRoutes = [
  { path: 'dashboard', Component: Dashboard, title: 'Dashboard' },
  { path: 'profile', Component: Profile, title: 'My Profile' },
  { path: 'attendance', Component: Attendance, title: 'Attendance' },
  { path: 'timetable', Component: Timetable, title: 'Timetable' },
  { path: 'assignments', Component: Assignments, title: 'Assignments' },
  { path: 'notes', Component: NotesHub, title: 'Notes' },
  { path: 'library', Component: Library, title: 'Library' },
  { path: 'hostel', Component: HostelOverview, title: 'Hostel' },
  { path: 'hostel/room/:roomId', Component: RoomDetailsPage, title: 'Room Details' },
  { path: 'hostel/requests', Component: HostelRequests, title: 'Hostel Requests' },
  { path: 'hostel/gatepass', Component: GatePass, title: 'Gate Pass' },
  { path: 'placements', Component: PlacementList, title: 'Placement Drives' },
  { path: 'placements/:id', Component: PlacementDetails, title: 'Placement Drive Details' },
  { path: 'placements/applications', Component: MyApplications, title: 'My Applications' },
  { path: 'career', Component: CareerPathways, title: 'Career Pathways' },
  { path: 'career/internships', Component: Internships, title: 'Internships Hub' },
  { path: 'clubs', Component: Clubs, title: 'Clubs & Societies' },
  { path: 'clubs/:clubId', Component: ClubDetails, title: 'Club Details' },
  { path: 'events', Component: Events, title: 'Campus Events' },
  { path: 'events/:eventId', Component: EventDetails, title: 'Event Details' },
  { path: 'placement', Component: PlacementAlias, title: 'Placement Drives' },
  { path: 'settings', Component: Settings, title: 'Settings' },
  { path: 'notifications', Component: Notifications, title: 'Notifications' },
];
