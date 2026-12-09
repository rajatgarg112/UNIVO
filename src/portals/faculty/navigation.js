import { Bell, BookOpen, Calendar, ClipboardList, FileText, GraduationCap, LayoutDashboard, Send, User, Users } from 'lucide-react';

export const facultyNavigation = [
  { label: 'Main', items: [
    { label: 'Dashboard', path: '/faculty/dashboard', icon: LayoutDashboard, end: true },
    { label: 'Profile', path: '/faculty/profile', icon: User, end: true },
  ] },
  { label: 'Academic', items: [
    { label: 'My Classes', path: '/faculty/classes', icon: Users, end: true },
    { label: 'My Subjects', path: '/faculty/subjects', icon: BookOpen, end: true },
    { label: 'Students', path: '/faculty/students', icon: GraduationCap, end: true },
    { label: 'Timetable', path: '/faculty/timetable', icon: Calendar, end: true },
    { label: 'Attendance', path: '/faculty/attendance', icon: ClipboardList, end: true },
    { label: 'Assignments', path: '/faculty/assignments', icon: FileText, end: true },
    { label: 'Submissions', path: '/faculty/submissions', icon: Send, end: true },
    { label: 'Notes', path: '/faculty/notes', icon: BookOpen, end: true },
    { label: 'Announcements', path: '/faculty/announcements', icon: Bell, end: true },
  ] },
];
