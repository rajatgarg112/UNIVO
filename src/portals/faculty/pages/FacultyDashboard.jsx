import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import FacultyAvatar from './FacultyAvatar';
import { getUpcomingFacultySlots } from './facultyUtils';
import './FacultyShared.css';
import './FacultyDashboard.css';

export default function FacultyDashboard() {
  const { user } = useAuth();
  const api = useUniversityData();
  const navigate = useNavigate();

  const hasError = Boolean(api.error);
  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);
  const subjects = useMemo(() => (hasError ? [] : api.getFacultySubjects()), [api, hasError]);
  const students = useMemo(() => (hasError ? [] : api.getStudents()), [api, hasError]);

  const attendanceOverview = useMemo(() => {
    if (hasError || students.length === 0) {
      return { total: 0, present: 0, absent: 0, late: 0, excused: 0, rate: null };
    }
    const records = students.flatMap((student) => api.getStudentAttendance(student.id));
    if (records.length === 0) {
      return { total: 0, present: 0, absent: 0, late: 0, excused: 0, rate: null };
    }
    const counts = records.reduce(
      (acc, rec) => {
        if (rec.status === 'present') acc.present += 1;
        else if (rec.status === 'absent') acc.absent += 1;
        else if (rec.status === 'late') acc.late += 1;
        else if (rec.status === 'excused') acc.excused += 1;
        return acc;
      },
      { present: 0, absent: 0, late: 0, excused: 0 },
    );
    const total = records.length;
    // Match the Student view. Excused entries remain visible but do not count as classes.
    const conducted = counts.present + counts.late + counts.absent;
    const attended = counts.present + counts.late;
    const rate = conducted ? Number((100 * attended / conducted).toFixed(1)) : null;
    return { total, ...counts, rate };
  }, [api, hasError, students]);

  const upcomingClasses = useMemo(() => getUpcomingFacultySlots(user, 4), [user]);

  const recentActivity = useMemo(() => {
    if (hasError) return [];
    const assignments = api.getFacultyAssignments().map((item) => ({
      id: `asg-${item.id}`,
      kind: 'Assignment',
      variant: 'info',
      title: item.title,
      subtitle: `${item.subjectId} • ${item.status}`,
      timestamp: item.updatedAt || item.createdAt || '',
    }));
    const notes = api.getNotes().map((item) => ({
      id: `note-${item.id}`,
      kind: 'Note',
      variant: 'purple',
      title: item.title,
      subtitle: item.subjectId,
      timestamp: item.updatedAt || item.createdAt || '',
    }));
    const announcements = api.getAnnouncements().map((item) => ({
      id: `ann-${item.id}`,
      kind: 'Announcement',
      variant: 'warning',
      title: item.title,
      subtitle: `Audience: ${item.audience}`,
      timestamp: item.updatedAt || item.createdAt || '',
    }));
    return [...assignments, ...notes, ...announcements]
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
      .slice(0, 5);
  }, [api, hasError]);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Welcome, {user?.name || 'Faculty'}</h1>
          <p className="faculty-page-subtitle">
            Manage your classes, subjects, student rosters, and teaching schedule from one place.
          </p>
        </div>
        <div className="faculty-header-meta">
          <Calendar size={15} />
          <span>{todayFormatted}</span>
        </div>
      </div>

      {hasError && (
        <div className="faculty-alert faculty-alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Shared storage unavailable:</strong> {api.error}
          </div>
        </div>
      )}

      {/* Faculty Profile Summary */}
      <section className="faculty-card" aria-label="Faculty profile summary">
        <div className="faculty-profile-summary">
          <div className="faculty-profile-summary-main">
            <FacultyAvatar name={user?.name} avatar={user?.avatar} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 className="faculty-card-title">{user?.name || 'Faculty Member'}</h2>
                <Badge variant="purple">{user?.role || 'faculty'}</Badge>
              </div>
              <div className="faculty-profile-summary-meta">
                <span>
                  <IdCard size={14} /> {user?.id || '—'}
                </span>
                <span>
                  <Building2 size={14} /> {user?.department || 'Computer Science'}
                </span>
                <span>
                  <Mail size={14} /> {user?.email || '—'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="faculty-btn faculty-btn-secondary faculty-btn-sm"
            onClick={() => navigate('/faculty/profile')}
          >
            View & Edit Profile <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* Summary Stat Cards */}
      <section className="faculty-stats-grid" aria-label="Faculty overview metrics">
        <div className="faculty-stat-card">
          <div className="faculty-stat-top">
            <span className="faculty-stat-label">Assigned Classes</span>
            <span className="faculty-stat-icon">
              <Users size={18} />
            </span>
          </div>
          <div className="faculty-stat-value">{classes.length}</div>
          <div className="faculty-stat-sub">Active sections assigned</div>
          <button
            type="button"
            className="faculty-link-btn"
            onClick={() => navigate('/faculty/classes')}
          >
            View Classes <ArrowRight size={13} />
          </button>
        </div>

        <div className="faculty-stat-card">
          <div className="faculty-stat-top">
            <span className="faculty-stat-label">Assigned Subjects</span>
            <span className="faculty-stat-icon">
              <BookOpen size={18} />
            </span>
          </div>
          <div className="faculty-stat-value">{subjects.length}</div>
          <div className="faculty-stat-sub">Course load from curriculum</div>
          <button
            type="button"
            className="faculty-link-btn"
            onClick={() => navigate('/faculty/subjects')}
          >
            View Subjects <ArrowRight size={13} />
          </button>
        </div>

        <div className="faculty-stat-card">
          <div className="faculty-stat-top">
            <span className="faculty-stat-label">Total Students</span>
            <span className="faculty-stat-icon">
              <GraduationCap size={18} />
            </span>
          </div>
          <div className="faculty-stat-value">{students.length}</div>
          <div className="faculty-stat-sub">Enrolled in your classes</div>
          <button
            type="button"
            className="faculty-link-btn"
            onClick={() => navigate('/faculty/students')}
          >
            View Students <ArrowRight size={13} />
          </button>
        </div>

        <div className="faculty-stat-card">
          <div className="faculty-stat-top">
            <span className="faculty-stat-label">Attendance Overview</span>
            <span className="faculty-stat-icon">
              <CheckSquare size={18} />
            </span>
          </div>
          <div className="faculty-stat-value">
            {attendanceOverview.rate !== null ? `${attendanceOverview.rate}%` : '—'}
          </div>
          <div className="faculty-stat-sub">
            {attendanceOverview.total > 0
              ? `${attendanceOverview.total} shared records`
              : 'No shared records yet'}
          </div>
          <button
            type="button"
            className="faculty-link-btn"
            onClick={() => navigate('/faculty/attendance')}
          >
            View Attendance <ArrowRight size={13} />
          </button>
        </div>
      </section>

      <div className="faculty-grid-2">
        {/* Upcoming Timetable Classes */}
        <section className="faculty-card">
          <div className="faculty-card-header">
            <h2 className="faculty-card-title">
              <Clock size={18} color="#D71920" /> Upcoming Timetable Classes
            </h2>
            <button
              type="button"
              className="faculty-link-btn"
              onClick={() => navigate('/faculty/timetable')}
            >
              Full Schedule <ArrowRight size={13} />
            </button>
          </div>

          {upcomingClasses.length === 0 ? (
            <div className="faculty-state-box">
              <Calendar size={32} className="faculty-state-icon" />
              <div className="faculty-state-title">No scheduled sessions</div>
              <p className="faculty-state-desc">
                No timetable entries are currently assigned to {user?.name || 'your account'}.
              </p>
            </div>
          ) : (
            <div className="faculty-list">
              {upcomingClasses.map((slot) => (
                <div key={`${slot.day}-${slot.id}`} className="faculty-list-item">
                  <div>
                    <div className="faculty-item-title">
                      {slot.subject} ({slot.code})
                    </div>
                    <div className="faculty-item-sub">
                      <span>
                        <Calendar size={13} /> {slot.isToday ? `${slot.day} (Today)` : slot.day}
                      </span>
                      <span>
                        <Clock size={13} /> {slot.time}
                      </span>
                      <span>
                        <MapPin size={13} /> {slot.room}
                      </span>
                    </div>
                  </div>
                  <Badge variant={slot.type === 'Lab' ? 'info' : 'purple'}>{slot.type}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Attendance Overview */}
        <section className="faculty-card">
          <div className="faculty-card-header">
            <h2 className="faculty-card-title">
              <CheckSquare size={18} color="#10b981" /> Attendance Overview
            </h2>
            <Badge variant={attendanceOverview.total > 0 ? 'success' : 'warning'}>
              {attendanceOverview.total > 0 ? 'Live Shared Data' : 'No records'}
            </Badge>
          </div>

          {attendanceOverview.total === 0 ? (
            <div className="faculty-state-box">
              <CheckSquare size={32} className="faculty-state-icon" />
              <div className="faculty-state-title">No shared daily attendance recorded yet</div>
              <p className="faculty-state-desc">
                Counts will appear here once attendance sessions are recorded.
              </p>
            </div>
          ) : (
            <>
              <div className="faculty-attendance-rate">
                <div>
                  <div className="faculty-info-label">Overall Present + Late Rate</div>
                  <div className="faculty-stat-sub">
                    {attendanceOverview.total} recorded entries · Excused entries excluded from the rate
                  </div>
                </div>
                <div className="faculty-attendance-rate-val">{attendanceOverview.rate === null ? '—' : `${attendanceOverview.rate}%`}</div>
              </div>

              <div className="faculty-attendance-grid">
                <div className="faculty-info-box">
                  <div className="faculty-info-label">Present</div>
                  <div className="faculty-info-value">{attendanceOverview.present}</div>
                </div>
                <div className="faculty-info-box">
                  <div className="faculty-info-label">Absent</div>
                  <div className="faculty-info-value">{attendanceOverview.absent}</div>
                </div>
                <div className="faculty-info-box">
                  <div className="faculty-info-label">Late</div>
                  <div className="faculty-info-value">{attendanceOverview.late}</div>
                </div>
                <div className="faculty-info-box">
                  <div className="faculty-info-label">Excused</div>
                  <div className="faculty-info-value">{attendanceOverview.excused}</div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Recent Academic Activity */}
      <section className="faculty-card">
        <div className="faculty-card-header">
          <h2 className="faculty-card-title">
            <Activity size={18} color="#06b6d4" /> Recent Academic Activity
          </h2>
          <Badge variant={recentActivity.length > 0 ? 'info' : 'default'}>
            {recentActivity.length} {recentActivity.length === 1 ? 'Item' : 'Items'}
          </Badge>
        </div>

        {recentActivity.length === 0 ? (
          <div className="faculty-state-box">
            <Activity size={32} className="faculty-state-icon" />
            <div className="faculty-state-title">No recent academic activity</div>
            <p className="faculty-state-desc">
              Published assignments, shared notes, and announcements will appear here once shared
              workflows are active.
            </p>
          </div>
        ) : (
          <div className="faculty-list">
            {recentActivity.map((item) => (
              <div key={item.id} className="faculty-list-item">
                <div>
                  <div className="faculty-item-title">{item.title}</div>
                  <div className="faculty-item-sub">
                    <span>{item.subtitle}</span>
                    {item.timestamp && (
                      <span>• {new Date(item.timestamp).toLocaleDateString('en-IN')}</span>
                    )}
                  </div>
                </div>
                <div className="faculty-activity-meta">
                  <Badge variant={item.variant}>{item.kind}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

