import React, { useMemo, useState } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUniversityData } from '../../context/UniversityDataContext';
import {
  getSafeStudentAttendance,
  getSubjectAttendanceStats,
  getOverallAttendanceStats
} from './attendanceStats';
import './Attendance.css';

const SEMESTERS = ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6'];
const GRID_LEVELS = [0, 20, 40, 60, 80, 100];
const MAX_BAR_HEIGHT = 180;

// Maps a subject's attendance percentage to table text and badge CSS classes.
function getTableStatusInfo(pct) {
  if (pct === null || pct === undefined) {
    return { label: 'No records yet', colorClass: 'pct-empty', badgeClass: 'status-badge-empty' };
  }
  if (pct >= 75) {
    return { label: 'Safe', colorClass: 'pct-safe', badgeClass: 'status-badge-safe' };
  }
  if (pct >= 65) {
    return { label: 'Warning', colorClass: 'pct-warning', badgeClass: 'status-badge-warning' };
  }
  return { label: 'Danger', colorClass: 'pct-danger', badgeClass: 'status-badge-danger' };
}

// Renders a circular SVG progress ring showing the attendance percentage or a dash when empty.
function ProgressRing({ percent, size = 56, strokeWidth = 5, status }) {
  const hasRecords = percent !== null && percent !== undefined;
  const safePercent = hasRecords ? Math.min(100, Math.max(0, percent)) : 0;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safePercent / 100) * circumference;

  const colorMap = { safe: '#10b981', warning: '#f59e0b', danger: '#ef4444' };
  const color = hasRecords ? (colorMap[status] || '#D71920') : '#64748b';

  return (
    <div className="progress-ring-wrapper" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="progress-ring-svg">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255, 255, 255, 0.08)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="progress-ring-text">
        <span className="progress-ring-percent" style={{ color }}>
          {hasRecords ? `${safePercent}%` : '—'}
        </span>
      </div>
    </div>
  );
}

// Renders a single subject's attendance card with counts, status badge, and guidance text.
function AttendanceCard({ subject }) {
  const { attended, total, missed, percentage, status, needed75, canMiss } = subject;
  const hasRecords = percentage !== null;
  const statusLabel = { safe: 'SAFE', warning: 'WARNING', danger: 'CRITICAL' }[status];

  return (
    <div className={`subject-attendance-card ${hasRecords ? `${status}-card` : 'empty-card'}`}>
      <div className="sac-header">
        <div className="sac-header-left">
          <div className="sac-title-row">
            <h3 className="subject-name">{subject.name}</h3>
            {hasRecords && <span className={`status-badge-inline ${status}`}>{statusLabel}</span>}
          </div>
          <div className="subject-faculty-row">
            <span className="code-pill">{subject.code}</span>
            <span>•</span>
            <span>{subject.faculty}</span>
          </div>
        </div>
        <ProgressRing percent={percentage} size={54} status={status} />
      </div>

      <div className="sac-stats-row">
        <div className="sac-stat-col">
          <span className="sac-stat-label">Attended</span>
          <span className="sac-stat-val attended-green">{attended}</span>
        </div>
        <div className="sac-stat-col">
          <span className="sac-stat-label">Total</span>
          <span className="sac-stat-val">{total}</span>
        </div>
        <div className="sac-stat-col">
          <span className="sac-stat-label">Missed</span>
          <span className="sac-stat-val missed-red">{missed}</span>
        </div>
      </div>

      <div className={`sac-guidance-box ${hasRecords && status !== 'safe' ? 'warning-guidance' : ''}`}>
        {!hasRecords && <>No records yet</>}
        {hasRecords && status === 'safe' && <>You can miss <strong>{canMiss}</strong> more class{canMiss !== 1 ? 'es' : ''}</>}
        {hasRecords && status === 'warning' && <>Attend <strong>{needed75}</strong> more class{needed75 !== 1 ? 'es' : ''} to reach 75%</>}
        {hasRecords && status === 'danger' && <>Critical — attend <strong>{needed75}</strong> consecutive classes</>}
      </div>
    </div>
  );
}

// Renders the vertical bar chart comparing attendance percentages across subjects.
function AttendanceChart({ data, title }) {
  const chartTitle = title || 'Subject-wise Attendance Distribution (Semester 6)';

  return (
    <div className="attendance-chart-card">
      <h3 className="attendance-chart-title">
        {chartTitle}
      </h3>

      <div className="attendance-chart-area">
        <div className="chart-y-axis">
          {[...GRID_LEVELS].reverse().map((level) => (
            <span key={level} className="chart-y-label">
              {level}%
            </span>
          ))}
        </div>

        <div className="chart-content-area">
          <div className="chart-grid-lines">
            {GRID_LEVELS.map((level) => (
              <div
                key={level}
                className={`chart-grid-line ${level === 0 ? 'zero-line' : ''}`}
              />
            ))}
          </div>

          <div className="chart-bars-row">
            {data?.labels?.map((label, idx) => {
              const val = data?.datasets?.[0]?.data?.[idx];
              const hasRecords = val !== null && val !== undefined;
              const barHeightPx = hasRecords ? Math.round((val / 100) * MAX_BAR_HEIGHT) : 0;
              const isWarning = hasRecords && val < 75;
              const valClass = !hasRecords ? 'empty-val' : isWarning ? 'warning-val' : 'safe-val';

              return (
                <div key={label} className="chart-bar-item">
                  <span className={`chart-bar-val ${valClass}`}>
                    {hasRecords ? `${val}%` : '—'}
                  </span>
                  <div
                    className={`chart-bar-fill ${isWarning ? 'bar-warning' : 'bar-safe'}`}
                    style={{ height: `${barHeightPx}px` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="chart-x-baseline" />

          <div className="chart-x-labels">
            {data?.labels?.map((label) => (
              <div key={label} className="chart-x-label">
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Renders the Student Attendance portal page, merging Semester 6 baseline data with live faculty records.
export default function Attendance() {
  const { user } = useAuth();
  const api = useUniversityData();
  const [selectedSemester, setSelectedSemester] = useState('Semester 6');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'

  // Only Semester 6 reads live daily attendance; earlier semesters show legacy baseline data only.
  const isLiveSemester = selectedSemester === 'Semester 6';

  const dailyRecords = useMemo(() => {
    if (!isLiveSemester) {
      return [];
    }
    return getSafeStudentAttendance(api, user?.id);
  }, [api, user?.id, isLiveSemester]);

  const subjects = useMemo(() => getSubjectAttendanceStats(dailyRecords), [dailyRecords]);
  const overall = useMemo(() => getOverallAttendanceStats(subjects), [subjects]);

  const hasOverallRecords = overall.percentage !== null;
  const overallColorClass = !hasOverallRecords
    ? 'overall-empty'
    : overall.percentage >= 75
      ? 'overall-safe'
      : overall.percentage >= 65
        ? 'overall-warning'
        : 'overall-danger';
  const overallSubClass = !hasOverallRecords
    ? ''
    : overall.percentage >= 75
      ? 'sub-safe'
      : 'sub-warning';

  const showBaselineNote = isLiveSemester && dailyRecords.length === 0;

  // Chart dataset derived from the computed per-subject stats.
  const chartData = useMemo(() => ({
    labels: subjects.map((s) => s.code),
    datasets: [
      {
        label: 'Attendance %',
        data: subjects.map((s) => s.percentage)
      }
    ]
  }), [subjects]);

  return (
    <div className="attendance-page">
      {/* Header */}
      <div className="attendance-header">
        <div>
          <div className="attendance-header-title-box">
            <h2 className="attendance-header-title">Attendance Portal</h2>
            <span className="attendance-view-only-badge">
              View-only • Attendance is updated by faculty
            </span>
          </div>
          <p className="attendance-header-subtitle">Semester subject-wise class attendance tracking and summary</p>
        </div>

        <div className="attendance-header-controls">
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="attendance-semester-select"
          >
            {SEMESTERS.map((sem) => (
              <option key={sem} value={sem}>{sem}</option>
            ))}
          </select>

          <div className="attendance-view-toggle">
            <button
              onClick={() => setViewMode('grid')}
              className={`attendance-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Grid View"
            >
              <LayoutGrid size={15} /> Grid
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`attendance-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              title="Table View"
            >
              <List size={15} /> Table
            </button>
          </div>
        </div>
      </div>

      {showBaselineNote && (
        <p className="attendance-baseline-note">
          Showing semester baseline - no live daily records marked yet
        </p>
      )}

      {/* Summary Cards */}
      <div className="attendance-summary-grid">
        <div className="attendance-summary-card">
          <span className="summary-card-lbl">Overall Attendance</span>
          <span className={`summary-card-val ${overallColorClass}`}>
            {hasOverallRecords ? `${overall.percentage}%` : 'No records yet'}
          </span>
          <span className={`summary-card-sub ${overallSubClass}`}>
            {!hasOverallRecords
              ? 'No classes conducted yet'
              : overall.percentage < 75
                ? `Need ${overall.needed75} classes for 75%`
                : 'Status: Safe Standing'}
          </span>
        </div>

        <div className="attendance-summary-card">
          <span className="summary-card-lbl">Classes Attended</span>
          <span className="summary-card-val attended-color">
            {overall.attended} <span className="summary-card-val-sub">/ {overall.total}</span>
          </span>
          <span className="summary-card-sub">Total Conducted</span>
        </div>

        <div className="attendance-summary-card">
          <span className="summary-card-lbl">Classes Missed</span>
          <span className="summary-card-val missed-color">
            {overall.missed}
          </span>
          <span className="summary-card-sub">Total Absent Classes</span>
        </div>

        <div className="attendance-summary-card">
          <span className="summary-card-lbl">Subjects Tracked</span>
          <span className="summary-card-val tracked-color">
            {overall.subjectsTracked}
          </span>
          <span className="summary-card-sub">In {selectedSemester}</span>
        </div>
      </div>

      {/* Grid or Table View */}
      {viewMode === 'grid' ? (
        <div className="attendance-subjects-grid">
          {subjects.map((subj) => (
            <AttendanceCard key={subj.id || subj.code} subject={subj} />
          ))}
        </div>
      ) : (
        <div className="attendance-table-card">
          <table className="attendance-table">
            <thead>
              <tr className="attendance-table-header-row">
                <th className="attendance-th">Subject</th>
                <th className="attendance-th">Code</th>
                <th className="attendance-th">Faculty</th>
                <th className="attendance-th">Attended</th>
                <th className="attendance-th">Total</th>
                <th className="attendance-th">Attendance %</th>
                <th className="attendance-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subj) => {
                const statusInfo = getTableStatusInfo(subj.percentage);

                return (
                  <tr key={subj.id || subj.code} className="attendance-tr">
                    <td className="attendance-td attendance-td-subject">{subj.name}</td>
                    <td className="attendance-td attendance-td-code">{subj.code}</td>
                    <td className="attendance-td attendance-td-faculty">{subj.faculty}</td>
                    <td className="attendance-td attendance-td-attended">{subj.attended}</td>
                    <td className="attendance-td attendance-td-total">{subj.total}</td>
                    <td className={`attendance-td attendance-td-percent ${statusInfo.colorClass}`}>
                      {subj.percentage !== null ? `${subj.percentage}%` : 'No records yet'}
                    </td>
                    <td className="attendance-td">
                      <span className={`attendance-status-badge ${statusInfo.badgeClass}`}>
                        {statusInfo.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Chart */}
      <div className="attendance-chart-wrapper">
        <AttendanceChart data={chartData} title={`Subject-wise Attendance Distribution (${selectedSemester})`} />
      </div>
    </div>
  );
}
