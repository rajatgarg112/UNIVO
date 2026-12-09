import { Bell, Building2, ClipboardList, DoorOpen, LayoutDashboard, MessageSquare, Ticket, User, Users } from 'lucide-react';

export const wardenNavigation = [
  { label: 'Main', items: [
    { label: 'Dashboard', path: '/warden/dashboard', icon: LayoutDashboard, end: true },
    { label: 'Profile', path: '/warden/profile', icon: User, end: true },
  ] },
  { label: 'Hostel', items: [
    { label: 'Hostel Overview', path: '/warden/hostel', icon: Building2, end: true },
    { label: 'Rooms', path: '/warden/rooms', icon: DoorOpen, end: true },
    { label: 'Residents', path: '/warden/residents', icon: Users, end: true },
    { label: 'Room Allocation', path: '/warden/room-allocation', icon: ClipboardList, end: true },
    { label: 'Gate Pass Requests', path: '/warden/gate-passes', icon: Ticket, end: true },
    { label: 'Complaints', path: '/warden/complaints', icon: MessageSquare, end: true },
    { label: 'Announcements', path: '/warden/announcements', icon: Bell, end: true },
  ] },
];
