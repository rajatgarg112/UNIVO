import React, { useState, useEffect, useMemo } from 'react';
import { Award, CheckCircle, Clock, ExternalLink, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUniversityData } from '../../context/UniversityDataContext';
import Toast from '../../components/ui/Toast/Toast';
import { getStudentAssignmentRecords } from './assignmentData';
import './Assignments.css';

// Checks whether a submitted string is a valid link starting with http:// or https://.
function isHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\/.+/.test(url.trim());
}

// Renders a single assignment card with status, marks, feedback preview, and actions.
function AssignmentCard({ assignment, onViewDetails, onOpenSubmit }) {
  const {
    title,
    subject,
    subjectId,
    faculty,
    dueDate,
    status,
    marks,
    totalMarks,
    description,
    feedback,
  } = assignment;

  const hasMarks = marks !== null && marks !== undefined;

  return (
    <div className="assignment-item">
      {/* Subject and Status badges */}
      <div className="assignment-header-row">
        <span className="subject-badge">
          {subject}
          {subjectId && subjectId !== subject && (
            <span className="subject-badge-code"> ({subjectId})</span>
          )}
        </span>

        <span className={`status-badge ${status}`}>
          {status.toUpperCase()}
        </span>
      </div>

      {/* Assignment Title */}
      <h4 className="assignment-title">{title}</h4>

      {/* Assignment Description */}
      <p
        className="assignment-desc"
        style={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {description}
      </p>

      {/* Faculty Feedback Preview when graded */}
      {status === 'graded' && feedback && (
        <div className="assignment-feedback-preview">
          <span className="assignment-feedback-lbl">Feedback:</span> {feedback}
        </div>
      )}

      {/* Footer details and action buttons */}
      <div className="assignment-footer-row">
        <div className="assignment-meta-left">
          <span>
            Faculty: <strong className="meta-strong-text">{faculty || 'Faculty'}</strong>
          </span>
          <span>•</span>
          <span>
            Due: <strong className="meta-due-text">{dueDate || '—'}</strong>
          </span>

          {hasMarks ? (
            <>
              <span>•</span>
              <span>
                Score: <strong className="meta-marks-text">{marks} / {totalMarks}</strong>
              </span>
            </>
          ) : (
            <>
              <span>•</span>
              <span>
                Max Marks: <strong className="meta-strong-text">{totalMarks}</strong>
              </span>
            </>
          )}
        </div>

        <div className="card-actions-group">
          <button
            type="button"
            className="btn-view-details"
            onClick={() => onViewDetails(assignment)}
          >
            View Details
          </button>

          {status === 'pending' && (
            <button
              type="button"
              onClick={() => onOpenSubmit(assignment)}
              className="btn-toggle-status pending-btn"
            >
              <CheckCircle size={14} /> Submit Work
            </button>
          )}

          {status === 'submitted' && (
            <button
              type="button"
              disabled
              className="btn-toggle-status submitted-btn"
            >
              <CheckCircle size={14} /> Submitted
            </button>
          )}

          {status === 'graded' && (
            <button
              type="button"
              disabled
              className="btn-toggle-status graded-btn"
            >
              <Award size={14} /> Graded ({marks ?? 0} / {totalMarks})
            </button>
          )}

          {status === 'closed' && (
            <button
              type="button"
              disabled
              className="btn-toggle-status closed-btn"
            >
              <Clock size={14} /> Closed
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Renders the modal showing full assignment details, submission link, marks, and feedback.
function AssignmentDetailsModal({ assignment, onClose }) {
  if (!assignment) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <span className="subject-badge modal-subject-tag">
              {assignment.subject}
              {assignment.subjectId && assignment.subjectId !== assignment.subject && (
                <span className="modal-subject-code"> ({assignment.subjectId})</span>
              )}
            </span>
            <h3 className="modal-title">{assignment.title}</h3>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          <div className="modal-section">
            <span className="modal-label">Description</span>
            <p className="modal-text">{assignment.description || 'No description provided.'}</p>
          </div>

          <div className="modal-grid-2">
            <div className="modal-meta-item">
              <span className="modal-label">Faculty</span>
              <span className="modal-value">{assignment.faculty || 'Faculty'}</span>
            </div>
            <div className="modal-meta-item">
              <span className="modal-label">Due Date</span>
              <span className="modal-value modal-meta-due">{assignment.dueDate || '—'}</span>
            </div>
            <div className="modal-meta-item">
              <span className="modal-label">Total Marks</span>
              <span className="modal-value">{assignment.totalMarks}</span>
            </div>
            <div className="modal-meta-item">
              <span className="modal-label">Status</span>
              <span className={`status-badge ${assignment.status}`}>
                {assignment.status.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Submission Info */}
          {(assignment.status === 'submitted' || assignment.status === 'graded') && (
            <div className="modal-section modal-section-bordered">
              <span className="modal-label">Your Submission</span>
              <div className="modal-grid-2 modal-sub-grid">
                {assignment.submittedDate && (
                  <div className="modal-meta-item">
                    <span className="modal-label">Submitted On</span>
                    <span className="modal-value">{assignment.submittedDate}</span>
                  </div>
                )}
                {assignment.contentUrl && (
                  <div className="modal-meta-item">
                    <span className="modal-label">Submitted Link</span>
                    {isHttpUrl(assignment.contentUrl) ? (
                      <a
                        href={assignment.contentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="modal-sub-link"
                      >
                        {assignment.contentUrl} <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="modal-value">{assignment.contentUrl}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Grading & Feedback */}
          {assignment.status === 'graded' && (
            <div className="modal-grading-box">
              <h4 className="modal-grading-title">Result & Feedback</h4>
              <div className="modal-meta-item">
                <span className="modal-label">Score</span>
                <span className="modal-score-val">
                  {assignment.marks} / {assignment.totalMarks}
                </span>
              </div>
              {assignment.feedback && (
                <div className="modal-feedback-box">
                  <span className="modal-label">Faculty Feedback</span>
                  <p className="modal-feedback-text">"{assignment.feedback}"</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button type="button" className="btn-modal-close" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// Renders the Student Assignments page backed by the shared UniversityDataContext.
export default function Assignments() {
  const { user } = useAuth();
  const api = useUniversityData();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [submitTarget, setSubmitTarget] = useState(null);
  const [contentUrl, setContentUrl] = useState('');
  const [toast, setToast] = useState(null);

  const assignments = useMemo(
    () => getStudentAssignmentRecords(api, user?.id),
    [api, user?.id]
  );

  // Shows a toast notification if the shared data service reports a storage error.
  useEffect(() => {
    if (api?.error) {
      setToast({ message: api.error, type: 'error' });
    }
  }, [api?.error]);

  const subjectsList = useMemo(
    () => Array.from(new Set(assignments.map((item) => item.subject))).filter(Boolean),
    [assignments]
  );

  // Resets the subject filter to "all" if the selected subject is no longer present.
  useEffect(() => {
    if (selectedSubject !== 'all' && !subjectsList.includes(selectedSubject)) {
      setSelectedSubject('all');
    }
  }, [selectedSubject, subjectsList]);

  const totalAssignments = assignments.length;
  const pendingAssignments = assignments.filter((item) => item.status === 'pending').length;
  const submittedAssignments = assignments.filter((item) => item.status === 'submitted').length;
  const gradedAssignments = assignments.filter((item) => item.status === 'graded').length;

  const filteredAssignments = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();

    return assignments.filter((assignment) => {
      const matchesStatus = selectedStatus === 'all' || assignment.status === selectedStatus;
      const matchesSubject = selectedSubject === 'all' || assignment.subject === selectedSubject;
      const matchesSearch =
        !query ||
        assignment.title.toLowerCase().includes(query) ||
        assignment.subject.toLowerCase().includes(query) ||
        assignment.description.toLowerCase().includes(query);

      return matchesStatus && matchesSubject && matchesSearch;
    });
  }, [assignments, selectedStatus, selectedSubject, searchTerm]);

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId]
  );

  // Opens the assignment details modal for the chosen assignment.
  function handleViewDetails(assignment) {
    setSelectedAssignmentId(assignment.id);
  }

  // Closes the assignment details modal.
  function handleCloseDetails() {
    setSelectedAssignmentId(null);
  }

  // Opens the submission modal for an assignment that is still pending.
  function handleOpenSubmit(assignment) {
    if (!assignment || assignment.status !== 'pending') {
      return;
    }
    setSubmitTarget(assignment);
    setContentUrl('');
  }

  // Closes the submission modal and clears the URL input.
  function handleCloseSubmit() {
    setSubmitTarget(null);
    setContentUrl('');
  }

  // Validates the submission link and calls api.submitAssignment on the shared service.
  function handleConfirmSubmit(e) {
    e.preventDefault();
    if (!submitTarget) {
      return;
    }

    const trimmedUrl = contentUrl.trim();
    if (!isHttpUrl(trimmedUrl)) {
      setToast({
        message: 'Please enter a valid link starting with http:// or https://',
        type: 'error',
      });
      return;
    }

    if (!api || typeof api.submitAssignment !== 'function') {
      setToast({
        message: 'Assignment submission service is currently unavailable.',
        type: 'error',
      });
      return;
    }

    const result = api.submitAssignment({
      assignmentId: submitTarget.id,
      contentUrl: trimmedUrl,
    });

    if (!result || !result.success) {
      setToast({
        message: result?.error || 'Could not submit assignment.',
        type: 'error',
      });
      return;
    }

    setSubmitTarget(null);
    setContentUrl('');
    setToast({
      message: 'Assignment submitted successfully.',
      type: 'success',
    });
  }

  return (
    <div className="assignments-page">
      {/* Header */}
      <div className="assignments-page-header">
        <h2 className="assignments-page-title">Assignments Hub</h2>
        <p className="assignments-page-subtitle">
          View your coursework, submit solutions, and review grades & feedback.
        </p>
      </div>

      {/* Summary Statistics Cards */}
      <div className="assignments-stats-grid">
        <div className="assignments-stat-card">
          <span className="stat-card-lbl">Total Assignments</span>
          <div className="stat-card-val stat-val-total">{totalAssignments}</div>
        </div>

        <div className="assignments-stat-card">
          <span className="stat-card-lbl">Pending</span>
          <div className="stat-card-val stat-val-pending">{pendingAssignments}</div>
        </div>

        <div className="assignments-stat-card">
          <span className="stat-card-lbl">Submitted</span>
          <div className="stat-card-val stat-val-submitted">{submittedAssignments}</div>
        </div>

        <div className="assignments-stat-card">
          <span className="stat-card-lbl">Graded</span>
          <div className="stat-card-val stat-val-graded">{gradedAssignments}</div>
        </div>
      </div>

      {/* Toolbar: Search, Subject Dropdown & Status Pills */}
      <div className="assignments-toolbar">
        {/* Search Input */}
        <div className="search-box-wrapper">
          <Search size={16} className="search-box-icon" />
          <input
            type="text"
            className="search-input-field"
            placeholder="Search by title, subject or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Subject Filter Dropdown */}
        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="filter-select-field"
        >
          <option value="all">All Subjects</option>
          {subjectsList.map((subjectName) => (
            <option key={subjectName} value={subjectName}>{subjectName}</option>
          ))}
        </select>

        {/* Status Filter Pills */}
        <div className="status-pill-group">
          {['all', 'pending', 'submitted', 'graded', 'closed'].map((statusOption) => (
            <button
              type="button"
              key={statusOption}
              onClick={() => setSelectedStatus(statusOption)}
              className="filter-pill-btn"
              style={{
                background: selectedStatus === statusOption ? '#D71920' : 'transparent',
                color: selectedStatus === statusOption ? '#ffffff' : '#94a3b8',
              }}
            >
              {statusOption}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments Cards List */}
      <div className="assignments-list-container">
        {assignments.length === 0 ? (
          <div className="assignments-empty-box">
            No assignments have been published for your class yet
          </div>
        ) : filteredAssignments.length === 0 ? (
          <div className="assignments-empty-box">
            No assignments match your filters.
          </div>
        ) : (
          filteredAssignments.map((assignmentItem) => (
            <AssignmentCard
              key={assignmentItem.id}
              assignment={assignmentItem}
              onViewDetails={handleViewDetails}
              onOpenSubmit={handleOpenSubmit}
            />
          ))
        )}
      </div>

      {/* View Details Modal */}
      <AssignmentDetailsModal
        assignment={selectedAssignment}
        onClose={handleCloseDetails}
      />

      {/* Submit Solution Modal */}
      {submitTarget && (
        <div className="modal-overlay submit-modal-overlay">
          <div className="modal-card submit-modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Submit Assignment Solution</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseSubmit}
                aria-label="Close submission modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmSubmit}>
              <div className="modal-body">
                <div className="form-field-group">
                  <span className="modal-label">Assignment</span>
                  <div className="submit-readonly-title">
                    {submitTarget.title}
                  </div>
                </div>

                <div className="form-field-group-last">
                  <label htmlFor="submit-url-input" className="modal-label modal-field-lbl">
                    Submission Link (http:// or https://) *
                  </label>
                  <input
                    id="submit-url-input"
                    type="url"
                    required
                    placeholder="https://github.com/username/my-solution"
                    value={contentUrl}
                    onChange={(e) => setContentUrl(e.target.value)}
                    className="submit-input-field"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={handleCloseSubmit}
                  className="btn-submit-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-submit-confirm"
                >
                  Confirm Submission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
