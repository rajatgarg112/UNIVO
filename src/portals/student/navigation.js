import { BookOpen, Briefcase, Building2, Calendar, ClipboardList, Compass, FileText, GraduationCap, LayoutDashboard, Library, MessageSquare, Send, Sparkles, Ticket, User, Users } from 'lucide-react';

export const studentNavigation = [
  {
    label: 'Main',
    items: [
      { label: 'Dashboard', path: '/student/dashboard', end: true, icon: LayoutDashboard },
      { label: 'Profile', path: '/student/profile', end: true, icon: User },
    ],
  },
  {
    label: 'Academic',
    items: [
      { label: 'Attendance', path: '/student/attendance', end: true, icon: BookOpen },
      { label: 'Timetable', path: '/student/timetable', end: true, icon: Calendar },
      { label: 'Assignments', path: '/student/assignments', end: true, icon: ClipboardList },
      { label: 'Notes', path: '/student/notes', end: true, icon: FileText },
    ],
  },
  {
    label: 'Campus Life',
    items: [
      { label: 'Clubs & Societies', path: '/student/clubs', end: true, icon: Users },
      { label: 'Campus Events', path: '/student/events', end: true, icon: Sparkles },
    ],
  },
  {
    label: 'Placement',
    items: [
      { label: 'Placement Drives', path: '/student/placements', end: true, icon: Briefcase },
      { label: 'My Applications', path: '/student/placements/applications', end: true, icon: Send },
    ],
  },
  {
    label: 'Career',
    items: [
      { label: 'Career Pathways', path: '/student/career', end: true, icon: Compass },
      { label: 'Internships', path: '/student/career/internships', end: true, icon: GraduationCap },
    ],
  },
  {
    label: 'Campus',
    items: [
      { label: 'Library', path: '/student/library', end: true, icon: Library },
      { label: 'Hostel', path: '/student/hostel', end: true, icon: Building2 },
      { label: 'Hostel Requests', path: '/student/hostel/requests', end: true, icon: MessageSquare },
      { label: 'Gate Pass', path: '/student/hostel/gatepass', end: true, icon: Ticket },
    ],
  },
];

