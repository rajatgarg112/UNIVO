import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckSquare,
  ClipboardList,
  Clock,
  Save,
} from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import {
  formatClassLabel,
  formatDateTime,
  formatShortDate,
  getTodayUtcDate,
  isWorkflowCutoverEnabled,
} from './facultyUtils';
import './FacultyShared.css';
import './FacultyAttendance.css';

const ATTENDANCE_STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
];

function statusBadgeVariant(status) {
  if (status === 'present') return 'success';
  if (status === 'absent') return 'danger';
  if (status === 'late') return 'warning';
  return 'default';
}

export default function FacultyAttendance() {
  const api = useUniversityData();
  const hasError = Boolean(api.error);
  const cutoverActive = isWorkflowCutoverEnabled('attendance');

  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);
  const subjects = useMemo(() => (hasError ? [] : api.getFacultySubjects()), [api, hasError]);

  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayUtcDate);
  const [draftStatuses, setDraftStatuses] = useState({});
  const [correctionMode, setCorrectionMode] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState(null);

  const activeClass =
    selectedClass && classes.includes(selectedClass) ? selectedClass : classes[0] || '';
  const activeSubject =
    selectedSubject && subjects.some((s) => s.code === selectedSubject)
      ? selectedSubject
      : subjects[0]?.code || '';

  const classStudents = useMemo(() => {
    if (hasError || !activeClass) return [];
    return api.getClassStudents(activeClass);
  }, [api, hasError, activeClass]);

  const classAttendanceHistory = useMemo(() => {
    if (hasError || classStudents.length === 0) return [];
    return classStudents
      .flatMap((student) =>
        api.getStudentAttendance(student.id).map((record) => ({
          ...record,
          studentName: student.name,
          rollNo: student.rollNo,
        })),
      )
      .filter((record) => record.classId === activeClass)
      .sort((a, b) => String(b.updatedAt || b.date).localeCompare(String(a.updatedAt || a.date)));
  }, [api, hasError, classStudents, activeClass]);

  const existingForSelection = useMemo(() => {
    const map = new Map();
    for (const rec of classAttendanceHistory) {
      if (rec.subjectId === activeSubject && rec.date === selectedDate) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [classAttendanceHistory, activeSubject, selectedDate]);

  const hasExistingForSelection = existingForSelection.size > 0;

  const getStudentDraftStatus = (studentId) => {
    const key = `${activeClass}|${activeSubject}|${selectedDate}|${studentId}`;
    if (draftStatuses[key]) return draftStatuses[key];
    const existing = existingForSelection.get(studentId);
    if (existing && ['present', 'absent', 'late'].includes(existing.status)) {
      return existing.status;
    }
    return 'present';
  };

  const setStudentDraftStatus = (studentId, status) => {
    const key = `${activeClass}|${activeSubject}|${selectedDate}|${studentId}`;
    setDraftStatuses((prev) => ({ ...prev, [key]: status }));
    setFormError('');
  };

  const summary = useMemo(() => {
    return classStudents.reduce(
      (acc, student) => {
        const status = getStudentDraftStatus(student.id);
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      },
      { present: 0, absent: 0, late: 0 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classStudents, activeClass, activeSubject, selectedDate, draftStatuses, existingForSelection]);

  const handleMarkAll = (status) => {
    const next = { ...draftStatuses };
    for (const student of classStudents) {
      next[`${activeClass}|${activeSubject}|${selectedDate}|${student.id}`] = status;
    }
    setDraftStatuses(next);
    setFormError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (!activeClass) {
      setFormError('Please select a class section.');
      return;
    }
    if (!activeSubject) {
      setFormError('Please select an assigned subject.');
      return;
    }
    const todayUtc = getTodayUtcDate();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) || Number.isNaN(Date.parse(selectedDate))) {
      setFormError('Please select a valid attendance date.');
      return;
    }
    if (selectedDate > todayUtc) {
      setFormError('Attendance cannot be marked for a future date.');
      return;
    }
    if (classStudents.length === 0) {
      setFormError('No students are enrolled in the selected class.');
      return;
    }
    if (hasExistingForSelection && !correctionMode) {
      setFormError(
        'Attendance is already recorded for this class, subject, and date. Enable correction mode with a reason to update.',
      );
      return;
    }
    if (hasExistingForSelection && correctionMode && !correctionReason.trim()) {
      setFormError('Please provide a correction reason before updating existing records.');
      return;
    }

    const records = classStudents.map((student) => ({
      studentId: student.id,
      classId: activeClass,
      subjectId: activeSubject,
      date: selectedDate,
      status: getStudentDraftStatus(student.id),
      ...(hasExistingForSelection && correctionMode
        ? { correctionReason: correctionReason.trim() }
        : {}),
    }));

    const result = api.markAttendance(records);
    if (!result.success) {
      setFormError(result.error || 'Unable to save attendance.');
      setToast({ message: result.error || 'Unable to save attendance.', type: 'error' });
      return;
    }

    setCorrectionMode(false);
    setCorrectionReason('');
    setToast({
      message: `Saved attendance for ${records.length} students (${selectedDate}).`,
      type: 'success',
    });
  };

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Attendance</h1>
          <p className="faculty-page-subtitle">
            Record daily class attendance and review saved shared attendance entries.
          </p>
        </div>
        <div className="faculty-header-meta">
          <ClipboardList size={15} />
          <span>{cutoverActive ? 'Shared Attendance Active' : 'Integration Pending'}</span>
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

      {!cutoverActive && (
        <div className="faculty-alert faculty-alert-warning" role="status">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Integration Pending:</strong> Shared attendance writes are currently gated by{' '}
            <code>uv_shared_cutover.attendance</code> until coordinated Student Attendance cutover
            is completed by Tanvi and Arnav. Form validation works, and submissions will report the
            gate error without falsely saving.
          </div>
        </div>
      )}

      {/* Selection Controls */}
      <section className="faculty-card">
        <form onSubmit={handleSubmit} noValidate>
          <div className="faculty-att-controls">
            <div className="faculty-att-field">
              <label className="faculty-att-label" htmlFor="att-class-select">
                Class & Section
              </label>
              <select
                id="att-class-select"
                className="faculty-select"
                value={activeClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setFormError('');
                }}
              >
                {classes.length === 0 ? (
                  <option value="">No assigned classes</option>
                ) : (
                  classes.map((classId) => (
                    <option key={classId} value={classId}>
                      {formatClassLabel(classId)}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="faculty-att-field">
              <label className="faculty-att-label" htmlFor="att-subject-select">
                Subject
              </label>
              <select
                id="att-subject-select"
                className="faculty-select"
                value={activeSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setFormError('');
                }}
              >
                {subjects.length === 0 ? (
                  <option value="">No assigned subjects</option>
                ) : (
                  subjects.map((subject) => (
                    <option key={subject.code} value={subject.code}>
                      {subject.code} — {subject.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="faculty-att-field">
              <label className="faculty-att-label" htmlFor="att-date-input">
                Attendance Date
              </label>
              <input
                id="att-date-input"
                type="date"
                className="faculty-input"
                value={selectedDate}
                max={getTodayUtcDate()}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setCorrectionMode(false);
                  setCorrectionReason('');
                  setFormError('');
                }}
              />
            </div>
          </div>

          {/* Duplicate Prevention / Existing Records Guard */}
          {hasExistingForSelection && (
            <div className="faculty-att-correction">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Badge variant="warning">Already Recorded</Badge>
                <span style={{ fontSize: 13 }}>
                  Attendance for <strong>{activeClass}</strong> ({activeSubject}) on{' '}
                  <strong>{formatShortDate(selectedDate)}</strong> already exists (
                  {existingForSelection.size} record
                  {existingForSelection.size === 1 ? '' : 's'}).
                </span>
              </div>

              <label className="faculty-att-checkbox-row">
                <input
                  type="checkbox"
                  checked={correctionMode}
                  onChange={(e) => {
                    setCorrectionMode(e.target.checked);
                    setFormError('');
                  }}
                />
                Enable correction mode to update existing records
              </label>

              {correctionMode && (
                <div className="faculty-att-field">
                  <label className="faculty-att-label" htmlFor="att-correction-reason">
                    Correction Reason *
                  </label>
                  <input
                    id="att-correction-reason"
                    type="text"
                    className="faculty-input"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="Reason for correcting previously submitted attendance"
                  />
                </div>
              )}
            </div>
          )}

          {/* Student Marking Table */}
          <div style={{ marginTop: 20 }}>
            <div className="faculty-card-header">
              <h2 className="faculty-card-title">
                <CheckSquare size={18} color="#D71920" />
                Class Roster ({classStudents.length})
              </h2>

              {classStudents.length > 0 && (
                <div className="faculty-actions-row">
                  <button
                    type="button"
                    className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                    onClick={() => handleMarkAll('present')}
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                    onClick={() => handleMarkAll('absent')}
                  >
                    Mark All Absent
                  </button>
                </div>
              )}
            </div>

            {classStudents.length === 0 ? (
              <div className="faculty-state-box">
                <ClipboardList size={34} className="faculty-state-icon" />
                <div className="faculty-state-title">No students in selected class</div>
                <p className="faculty-state-desc">
                  Select a class section with enrolled students to mark attendance.
                </p>
              </div>
            ) : (
              <div className="faculty-table-wrap">
                <table className="faculty-table">
                  <thead>
                    <tr>
                      <th>Roll No</th>
                      <th>Student</th>
                      <th>Existing Record</th>
                      <th>Mark Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((student) => {
                      const currentStatus = getStudentDraftStatus(student.id);
                      const existingRecord = existingForSelection.get(student.id);
                      return (
                        <tr key={student.id}>
                          <td>
                            <Badge variant="default">{student.rollNo}</Badge>
                          </td>
                          <td style={{ fontWeight: 600 }}>{student.name}</td>
                          <td>
                            {existingRecord ? (
                              <Badge variant={statusBadgeVariant(existingRecord.status)}>
                                {existingRecord.status}
                              </Badge>
                            ) : (
                              <span style={{ fontSize: 12, color: '#94a3b8' }}>Not marked</span>
                            )}
                          </td>
                          <td>
                            <div className="faculty-att-status-group" role="group" aria-label={`Attendance for ${student.name}`}>
                              {ATTENDANCE_STATUSES.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  className={`faculty-att-pill ${
                                    currentStatus === opt.value ? `active-${opt.value}` : ''
                                  }`}
                                  onClick={() => setStudentDraftStatus(student.id, opt.value)}
                                  aria-pressed={currentStatus === opt.value}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {formError && (
            <div className="faculty-alert faculty-alert-error" style={{ marginTop: 16 }} role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{formError}</span>
            </div>
          )}

          <div className="faculty-att-footer">
            <div className="faculty-att-summary">
              <Badge variant="success">Present: {summary.present}</Badge>
              <Badge variant="danger">Absent: {summary.absent}</Badge>
              <Badge variant="warning">Late: {summary.late}</Badge>
            </div>

            <button
              type="submit"
              className="faculty-btn faculty-btn-primary"
              disabled={classStudents.length === 0 || (hasExistingForSelection && !correctionMode)}
            >
              <Save size={16} />
              {hasExistingForSelection ? 'Update Attendance' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </section>

      {/* Existing Shared Attendance Records */}
      <section className="faculty-card">
        <div className="faculty-card-header">
          <h2 className="faculty-card-title">
            <Clock size={18} color="#06b6d4" /> Recorded Shared Attendance ({activeClass || '—'})
          </h2>
          <Badge variant="info">{classAttendanceHistory.length} Records</Badge>
        </div>

        {classAttendanceHistory.length === 0 ? (
          <div className="faculty-state-box">
            <Calendar size={34} className="faculty-state-icon" />
            <div className="faculty-state-title">No shared attendance records yet</div>
            <p className="faculty-state-desc">
              {cutoverActive
                ? 'Save an attendance session above to see recorded entries here.'
                : 'No attendance records exist in shared storage yet while attendance cutover is pending.'}
            </p>
          </div>
        ) : (
          <div className="faculty-table-wrap">
            <table className="faculty-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Roll No</th>
                  <th>Student</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {classAttendanceHistory.map((record) => (
                  <tr key={record.id}>
                    <td>{formatShortDate(record.date)}</td>
                    <td>
                      <Badge variant="default">{record.rollNo}</Badge>
                    </td>
                    <td style={{ fontWeight: 600 }}>{record.studentName}</td>
                    <td>{record.subjectId}</td>
                    <td>
                      <Badge variant={statusBadgeVariant(record.status)}>{record.status}</Badge>
                    </td>
                    <td>{formatDateTime(record.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

