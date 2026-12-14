import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Edit3,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Modal from '../../../components/ui/Modal/Modal';
import Toast from '../../../components/ui/Toast/Toast';
import {
  formatClassLabel,
  formatShortDate,
  getTodayLocalDate,
  isWorkflowCutoverEnabled,
  toDueDateEndOfDayIso,
  toLocalDateInputValue,
} from './facultyUtils';
import './FacultyShared.css';
import './FacultyAssignments.css';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'closed', label: 'Closed' },
];

function assignmentStatusVariant(status) {
  if (status === 'published') return 'success';
  if (status === 'draft') return 'warning';
  if (status === 'closed') return 'default';
  return 'info';
}

export default function FacultyAssignments() {
  const api = useUniversityData();
  const hasError = Boolean(api.error);
  const cutoverActive = isWorkflowCutoverEnabled('assignments');

  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);
  const subjects = useMemo(() => (hasError ? [] : api.getFacultySubjects()), [api, hasError]);
  const assignments = useMemo(() => (hasError ? [] : api.getFacultyAssignments()), [api, hasError]);

  const submissionCounts = useMemo(() => {
    if (hasError) return new Map();
    const map = new Map();
    for (const item of assignments) {
      map.set(item.id, api.getSubmissions(item.id).length);
    }
    return map;
  }, [api, hasError, assignments]);

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    classId: '',
    subjectId: '',
    dueAt: '',
    maxMarks: '100',
    status: 'published',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const filteredAssignments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return assignments.filter((item) => {
      if (classFilter !== 'all' && item.classId !== classFilter) return false;
      if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!query) return true;
      return (
        String(item.title || '').toLowerCase().includes(query) ||
        String(item.description || '').toLowerCase().includes(query) ||
        String(item.subjectId || '').toLowerCase().includes(query)
      );
    });
  }, [assignments, searchQuery, classFilter, subjectFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingAssignment(null);
    setFormData({
      title: '',
      description: '',
      classId: classes[0] || '',
      subjectId: subjects[0]?.code || '',
      dueAt: getTodayLocalDate(),
      maxMarks: '100',
      status: 'published',
    });
    setFormErrors({});
    setSubmitError('');
    setFormModalOpen(true);
  };

  const openEditModal = (assignment) => {
    setEditingAssignment(assignment);
    setFormData({
      title: assignment.title || '',
      description: assignment.description || '',
      classId: assignment.classId || classes[0] || '',
      subjectId: assignment.subjectId || subjects[0]?.code || '',
      dueAt: toLocalDateInputValue(assignment.dueAt),
      maxMarks: String(assignment.maxMarks ?? 100),
      status: assignment.status || 'published',
    });
    setFormErrors({});
    setSubmitError('');
    setFormModalOpen(true);
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    setSubmitError('');
  };

  const editingHasSubmissions = editingAssignment
    ? (submissionCounts.get(editingAssignment.id) || 0) > 0
    : false;

  const handleSave = (e) => {
    e.preventDefault();
    const errors = {};
    const title = formData.title.trim();
    const description = formData.description.trim();
    const maxMarksNum = Number(formData.maxMarks);
    const dueAtIso = toDueDateEndOfDayIso(formData.dueAt);
    const todayLocal = getTodayLocalDate();

    if (!title) errors.title = 'Assignment title is required.';
    if (!description) errors.description = 'Description is required.';
    if (!formData.classId) errors.classId = 'Please select an assigned class.';
    if (!formData.subjectId) errors.subjectId = 'Please select an assigned subject.';
    if (!dueAtIso) {
      errors.dueAt = 'Please select a valid due date.';
    } else if (!editingAssignment && formData.dueAt < todayLocal) {
      errors.dueAt = 'Due date cannot be in the past.';
    }
    if (!Number.isFinite(maxMarksNum) || maxMarksNum <= 0) {
      errors.maxMarks = 'Maximum marks must be a positive number.';
    }
    if (!['draft', 'published', 'closed'].includes(formData.status)) {
      errors.status = 'Invalid assignment status.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      title,
      description,
      classId: formData.classId,
      subjectId: formData.subjectId,
      dueAt: dueAtIso,
      maxMarks: maxMarksNum,
      status: formData.status,
    };

    const result = editingAssignment
      ? api.updateAssignment(editingAssignment.id, payload)
      : api.createAssignment(payload);

    if (!result.success) {
      setSubmitError(result.error || 'Unable to save assignment.');
      setToast({ message: result.error || 'Unable to save assignment.', type: 'error' });
      return;
    }

    setFormModalOpen(false);
    setToast({
      message: editingAssignment ? 'Assignment updated.' : 'Assignment created.',
      type: 'success',
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const result = api.deleteAssignment(deleteTarget.id);
    if (!result.success) {
      setToast({ message: result.error || 'Unable to delete assignment.', type: 'error' });
      setDeleteTarget(null);
      return;
    }
    setDeleteTarget(null);
    setToast({ message: 'Assignment deleted.', type: 'success' });
  };

  const clearFilters = () => {
    setSearchQuery('');
    setClassFilter('all');
    setSubjectFilter('all');
    setStatusFilter('all');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    classFilter !== 'all' ||
    subjectFilter !== 'all' ||
    statusFilter !== 'all';

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Assignments</h1>
          <p className="faculty-page-subtitle">
            Create, edit, publish, and manage assignments for your assigned classes.
          </p>
        </div>

        <button type="button" className="faculty-btn faculty-btn-primary" onClick={openCreateModal}>
          <Plus size={16} /> Create Assignment
        </button>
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
            <strong>Integration Pending:</strong> Assignment mutations are gated by{' '}
            <code>uv_shared_cutover.assignments</code> until Tanvi migrates Student Assignments and
            Arnav enables cutover. Creating, editing, or deleting will report the cutover gate
            error without modifying separate storage.
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section className="faculty-card">
        <div className="faculty-asg-filters">
          <div className="faculty-search-box">
            <Search size={16} className="faculty-search-icon" />
            <label htmlFor="asg-search-input" className="sr-only">
              Search assignments
            </label>
            <input
              id="asg-search-input"
              type="text"
              className="faculty-input faculty-input-with-icon"
              placeholder="Search by title, description, or subject code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="asg-class-filter" className="sr-only">
              Filter by class
            </label>
            <select
              id="asg-class-filter"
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
            <label htmlFor="asg-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="asg-subject-filter"
              className="faculty-select"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="asg-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="asg-status-filter"
              className="faculty-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="faculty-btn faculty-btn-secondary faculty-btn-sm"
              onClick={clearFilters}
            >
              <RotateCcw size={14} /> Reset Filters
            </button>
          </div>
        )}
      </section>

      {/* Assignments List */}
      {!hasError && filteredAssignments.length === 0 ? (
        <section className="faculty-card">
          <div className="faculty-state-box">
            <FileText size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">
              {assignments.length === 0 ? 'No shared assignments yet' : 'No matching assignments'}
            </div>
            <p className="faculty-state-desc">
              {assignments.length === 0
                ? cutoverActive
                  ? 'Use Create Assignment above to publish coursework to your students.'
                  : 'No assignments exist in shared storage yet while the assignments cutover is pending.'
                : 'Adjust your search term or filters to see assignments.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="faculty-grid-2" aria-label="Faculty assignments">
          {filteredAssignments.map((item) => {
            const subCount = submissionCounts.get(item.id) || 0;
            return (
              <article key={item.id} className="faculty-card faculty-asg-card">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="faculty-card-header" style={{ marginBottom: 0 }}>
                    <h2 className="faculty-card-title">{item.title}</h2>
                    <Badge variant={assignmentStatusVariant(item.status)}>{item.status}</Badge>
                  </div>

                  <p className="faculty-asg-desc">
                    {item.description || 'No description provided.'}
                  </p>

                  <div className="faculty-asg-meta">
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Class</div>
                      <div className="faculty-info-value">{formatClassLabel(item.classId)}</div>
                    </div>
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Subject</div>
                      <div className="faculty-info-value">{item.subjectId}</div>
                    </div>
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">
                        <Calendar size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        Due Date
                      </div>
                      <div className="faculty-info-value">{formatShortDate(item.dueAt)}</div>
                    </div>
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Max Marks</div>
                      <div className="faculty-info-value">{item.maxMarks}</div>
                    </div>
                  </div>
                </div>

                <div className="faculty-asg-footer">
                  <Badge variant="info">
                    {subCount} {subCount === 1 ? 'Submission' : 'Submissions'}
                  </Badge>

                  <div className="faculty-actions-row">
                    <button
                      type="button"
                      className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                      onClick={() => openEditModal(item)}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      className="faculty-btn faculty-btn-danger faculty-btn-sm"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingAssignment ? 'Edit Assignment' : 'Create Assignment'}
        size="lg"
      >
        <form className="faculty-modal-form" onSubmit={handleSave} noValidate>
          <div className="faculty-modal-form-grid">
            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="asg-form-title">
                Title *
              </label>
              <input
                id="asg-form-title"
                name="title"
                type="text"
                className="faculty-modal-input"
                value={formData.title}
                onChange={handleFieldChange}
                placeholder="e.g., Binary Trees Implementation"
              />
              {formErrors.title && <span className="faculty-modal-error">{formErrors.title}</span>}
            </div>

            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="asg-form-description">
                Description *
              </label>
              <textarea
                id="asg-form-description"
                name="description"
                className="faculty-modal-textarea"
                value={formData.description}
                onChange={handleFieldChange}
                placeholder="Assignment instructions and deliverables..."
              />
              {formErrors.description && (
                <span className="faculty-modal-error">{formErrors.description}</span>
              )}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="asg-form-class">
                Class & Section *
              </label>
              <select
                id="asg-form-class"
                name="classId"
                className="faculty-modal-select"
                value={formData.classId}
                onChange={handleFieldChange}
                disabled={editingHasSubmissions}
              >
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {formatClassLabel(c)}
                  </option>
                ))}
              </select>
              {formErrors.classId && (
                <span className="faculty-modal-error">{formErrors.classId}</span>
              )}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="asg-form-subject">
                Subject *
              </label>
              <select
                id="asg-form-subject"
                name="subjectId"
                className="faculty-modal-select"
                value={formData.subjectId}
                onChange={handleFieldChange}
                disabled={editingHasSubmissions}
              >
                {subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              {formErrors.subjectId && (
                <span className="faculty-modal-error">{formErrors.subjectId}</span>
              )}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="asg-form-due">
                Due Date *
              </label>
              <input
                id="asg-form-due"
                name="dueAt"
                type="date"
                className="faculty-modal-input"
                value={formData.dueAt}
                min={editingAssignment ? undefined : getTodayLocalDate()}
                onChange={handleFieldChange}
              />
              {formErrors.dueAt && <span className="faculty-modal-error">{formErrors.dueAt}</span>}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="asg-form-marks">
                Maximum Marks *
              </label>
              <input
                id="asg-form-marks"
                name="maxMarks"
                type="number"
                min="1"
                step="1"
                className="faculty-modal-input"
                value={formData.maxMarks}
                onChange={handleFieldChange}
                disabled={editingHasSubmissions}
              />
              {formErrors.maxMarks && (
                <span className="faculty-modal-error">{formErrors.maxMarks}</span>
              )}
            </div>

            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="asg-form-status">
                Status *
              </label>
              <select
                id="asg-form-status"
                name="status"
                className="faculty-modal-select"
                value={formData.status}
                onChange={handleFieldChange}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {formErrors.status && (
                <span className="faculty-modal-error">{formErrors.status}</span>
              )}
            </div>
          </div>

          {editingHasSubmissions && (
            <div className="faculty-modal-hint">
              Class, subject, and maximum marks are locked because students have already submitted
              work for this assignment.
            </div>
          )}

          {submitError && (
            <div className="faculty-alert faculty-alert-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{submitError}</span>
            </div>
          )}

          <div className="faculty-modal-actions">
            <button
              type="button"
              className="faculty-btn faculty-modal-cancel"
              onClick={() => setFormModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="faculty-btn faculty-btn-primary">
              {editingAssignment ? 'Save Changes' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Assignment"
        size="sm"
      >
        {deleteTarget && (
          <div className="faculty-modal-form">
            <p style={{ margin: 0, lineHeight: 1.55 }}>
              Are you sure you want to delete <strong>{deleteTarget.title}</strong>? This action
              cannot be undone.
            </p>
            <div className="faculty-modal-actions">
              <button
                type="button"
                className="faculty-btn faculty-modal-cancel"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="faculty-btn faculty-btn-primary"
                onClick={handleConfirmDelete}
              >
                Delete Assignment
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

