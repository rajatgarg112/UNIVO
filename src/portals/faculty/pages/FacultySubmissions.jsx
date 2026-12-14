import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Modal from '../../../components/ui/Modal/Modal';
import Toast from '../../../components/ui/Toast/Toast';
import {
  formatClassLabel,
  formatDateTime,
  isValidHttpUrl,
  isWorkflowCutoverEnabled,
} from './facultyUtils';
import './FacultyShared.css';
import './FacultySubmissions.css';

function SubmissionTable({ rows, onEvaluate }) {
  return (
    <div className="faculty-table-wrap">
      <table className="faculty-table">
        <thead>
          <tr>
            <th>Student</th>
            <th>Assignment</th>
            <th>Class</th>
            <th>Submitted At</th>
            <th>Submitted Work</th>
            <th>Status</th>
            <th>Score</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>
                <div style={{ fontWeight: 700 }}>{item.studentName}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{item.studentRollNo}</div>
              </td>
              <td>
                <div style={{ fontWeight: 600 }}>{item.assignmentTitle}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{item.subjectId}</div>
              </td>
              <td>{formatClassLabel(item.classId)}</td>
              <td>{formatDateTime(item.submittedAt)}</td>
              <td>
                {isValidHttpUrl(item.contentUrl) ? (
                  <a
                    href={item.contentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="faculty-sub-link"
                  >
                    Open Work <ExternalLink size={13} />
                  </a>
                ) : (
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>Unavailable</span>
                )}
              </td>
              <td>
                <Badge variant={item.status === 'graded' ? 'success' : 'warning'}>
                  {item.status === 'graded' ? 'Evaluated' : 'Pending'}
                </Badge>
              </td>
              <td>
                {item.status === 'graded' && item.grade !== null
                  ? `${item.grade} / ${item.maxMarks}`
                  : `— / ${item.maxMarks}`}
              </td>
              <td>
                <button
                  type="button"
                  className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                  onClick={() => onEvaluate(item)}
                >
                  <Award size={14} /> {item.status === 'graded' ? 'Update' : 'Evaluate'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FacultySubmissions() {
  const api = useUniversityData();
  const hasError = Boolean(api.error);
  const cutoverActive = isWorkflowCutoverEnabled('assignments');

  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);
  const assignments = useMemo(() => (hasError ? [] : api.getFacultyAssignments()), [api, hasError]);
  const students = useMemo(() => (hasError ? [] : api.getStudents()), [api, hasError]);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students],
  );

  const allSubmissions = useMemo(() => {
    if (hasError || assignments.length === 0) return [];
    return assignments.flatMap((assignment) =>
      api.getSubmissions(assignment.id).map((submission) => {
        const student = studentById.get(submission.studentId);
        return {
          ...submission,
          assignmentTitle: assignment.title,
          classId: assignment.classId,
          subjectId: assignment.subjectId,
          maxMarks: assignment.maxMarks,
          studentName: student?.name || submission.studentId,
          studentRollNo: student?.rollNo || '—',
        };
      }),
    );
  }, [api, hasError, assignments, studentById]);

  const [assignmentFilter, setAssignmentFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [evalError, setEvalError] = useState('');
  const [toast, setToast] = useState(null);

  const filteredSubmissions = useMemo(() => {
    return allSubmissions.filter((item) => {
      if (assignmentFilter !== 'all' && item.assignmentId !== assignmentFilter) return false;
      if (classFilter !== 'all' && item.classId !== classFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [allSubmissions, assignmentFilter, classFilter, statusFilter]);

  const pendingSubmissions = useMemo(
    () => filteredSubmissions.filter((s) => s.status !== 'graded'),
    [filteredSubmissions],
  );

  const evaluatedSubmissions = useMemo(
    () => filteredSubmissions.filter((s) => s.status === 'graded'),
    [filteredSubmissions],
  );

  const openEvaluationModal = (submission) => {
    setSelectedSubmission(submission);
    setGradeInput(
      submission.grade !== null && submission.grade !== undefined ? String(submission.grade) : '',
    );
    setFeedbackInput(submission.feedback || '');
    setEvalError('');
  };

  const handleEvaluateSubmit = (e) => {
    e.preventDefault();
    if (!selectedSubmission) return;
    setEvalError('');

    const rawGrade = gradeInput.trim();
    if (!rawGrade) {
      setEvalError('Marks are required.');
      return;
    }

    const numericGrade = Number(rawGrade);
    if (!Number.isFinite(numericGrade) || numericGrade < 0) {
      setEvalError('Marks must be 0 or greater.');
      return;
    }
    if (numericGrade > selectedSubmission.maxMarks) {
      setEvalError(`Marks cannot exceed maximum assignment marks (${selectedSubmission.maxMarks}).`);
      return;
    }

    const result = api.evaluateSubmission(selectedSubmission.id, {
      grade: numericGrade,
      feedback: feedbackInput.trim(),
    });

    if (!result.success) {
      setEvalError(result.error || 'Unable to save evaluation.');
      setToast({ message: result.error || 'Unable to save evaluation.', type: 'error' });
      return;
    }

    setSelectedSubmission(null);
    setToast({ message: 'Submission evaluated successfully.', type: 'success' });
  };

  const resetFilters = () => {
    setAssignmentFilter('all');
    setClassFilter('all');
    setStatusFilter('all');
  };

  const hasFilters =
    assignmentFilter !== 'all' || classFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Submissions & Evaluation</h1>
          <p className="faculty-page-subtitle">
            Review student submissions, open submitted links, and record marks and feedback.
          </p>
        </div>

        <div className="faculty-actions-row">
          <Badge variant="warning">Pending: {pendingSubmissions.length}</Badge>
          <Badge variant="success">Evaluated: {evaluatedSubmissions.length}</Badge>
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
            <strong>Integration Pending:</strong> Student submissions and faculty evaluations share
            the <code>uv_shared_cutover.assignments</code> gate pending Tanvi&apos;s Student
            Assignments cutover and Arnav&apos;s flag enablement. Evaluation writes will report the
            cutover gate error honestly without fabricating results.
          </div>
        </div>
      )}

      {/* Filters */}
      <section className="faculty-card">
        <div className="faculty-sub-filters">
          <div>
            <label htmlFor="sub-assignment-filter" className="sr-only">
              Filter by assignment
            </label>
            <select
              id="sub-assignment-filter"
              className="faculty-select"
              value={assignmentFilter}
              onChange={(e) => setAssignmentFilter(e.target.value)}
            >
              <option value="all">All Assignments ({assignments.length})</option>
              {assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sub-class-filter" className="sr-only">
              Filter by class
            </label>
            <select
              id="sub-class-filter"
              className="faculty-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {formatClassLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sub-status-filter" className="sr-only">
              Filter by submission status
            </label>
            <select
              id="sub-status-filter"
              className="faculty-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Pending Evaluation</option>
              <option value="graded">Evaluated</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="faculty-btn faculty-btn-secondary faculty-btn-sm"
              onClick={resetFilters}
            >
              <RotateCcw size={14} /> Reset Filters
            </button>
          </div>
        )}
      </section>

      {/* Pending Evaluation Section */}
      {statusFilter !== 'graded' && (
        <section className="faculty-card">
          <div className="faculty-card-header">
            <h2 className="faculty-card-title">
              <Clock size={18} color="#f59e0b" /> Pending Evaluation
            </h2>
            <Badge variant="warning">{pendingSubmissions.length}</Badge>
          </div>

          {pendingSubmissions.length === 0 ? (
            <div className="faculty-state-box">
              <Send size={32} className="faculty-state-icon" />
              <div className="faculty-state-title">No pending submissions</div>
              <p className="faculty-state-desc">
                {allSubmissions.length === 0
                  ? cutoverActive
                    ? 'Students have not submitted any assignment work yet.'
                    : 'No student submissions exist in shared storage while the assignments workflow awaits cutover.'
                  : 'No pending submissions match your current filters.'}
              </p>
            </div>
          ) : (
            <SubmissionTable rows={pendingSubmissions} onEvaluate={openEvaluationModal} />
          )}
        </section>
      )}

      {/* Evaluated Submissions Section */}
      {statusFilter !== 'submitted' && (
        <section className="faculty-card">
          <div className="faculty-card-header">
            <h2 className="faculty-card-title">
              <CheckCircle2 size={18} color="#10b981" /> Evaluated Submissions
            </h2>
            <Badge variant="success">{evaluatedSubmissions.length}</Badge>
          </div>

          {evaluatedSubmissions.length === 0 ? (
            <div className="faculty-state-box">
              <Award size={32} className="faculty-state-icon" />
              <div className="faculty-state-title">No evaluated submissions</div>
              <p className="faculty-state-desc">
                Evaluated student submissions will appear here after grading.
              </p>
            </div>
          ) : (
            <SubmissionTable rows={evaluatedSubmissions} onEvaluate={openEvaluationModal} />
          )}
        </section>
      )}

      {/* Evaluation Modal */}
      <Modal
        isOpen={Boolean(selectedSubmission)}
        onClose={() => setSelectedSubmission(null)}
        title="Evaluate Submission"
        size="md"
      >
        {selectedSubmission && (
          <form className="faculty-modal-form" onSubmit={handleEvaluateSubmit} noValidate>
            <div className="faculty-modal-box">
              <div className="faculty-modal-label">Student & Assignment</div>
              <div className="faculty-modal-value">
                {selectedSubmission.studentName} ({selectedSubmission.studentRollNo}) —{' '}
                {selectedSubmission.assignmentTitle}
              </div>
              <div className="faculty-modal-hint" style={{ marginTop: 6 }}>
                Max Marks: {selectedSubmission.maxMarks} • Submitted:{' '}
                {formatDateTime(selectedSubmission.submittedAt)}
              </div>
              {isValidHttpUrl(selectedSubmission.contentUrl) && (
                <div style={{ marginTop: 8 }}>
                  <a
                    href={selectedSubmission.contentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="faculty-sub-link"
                  >
                    View Submitted Work <ExternalLink size={13} />
                  </a>
                </div>
              )}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="eval-grade-input">
                Marks (0 – {selectedSubmission.maxMarks}) *
              </label>
              <input
                id="eval-grade-input"
                type="number"
                min="0"
                max={selectedSubmission.maxMarks}
                step="0.5"
                className="faculty-modal-input"
                value={gradeInput}
                onChange={(e) => {
                  setGradeInput(e.target.value);
                  setEvalError('');
                }}
                placeholder={`Enter marks out of ${selectedSubmission.maxMarks}`}
              />
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="eval-feedback-input">
                Feedback
              </label>
              <textarea
                id="eval-feedback-input"
                className="faculty-modal-textarea"
                value={feedbackInput}
                onChange={(e) => {
                  setFeedbackInput(e.target.value);
                  setEvalError('');
                }}
                placeholder="Constructive evaluation remarks for the student..."
              />
            </div>

            {evalError && (
              <div className="faculty-alert faculty-alert-error" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{evalError}</span>
              </div>
            )}

            <div className="faculty-modal-actions">
              <button
                type="button"
                className="faculty-btn faculty-modal-cancel"
                onClick={() => setSelectedSubmission(null)}
              >
                Cancel
              </button>
              <button type="submit" className="faculty-btn faculty-btn-primary">
                Save Evaluation
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

