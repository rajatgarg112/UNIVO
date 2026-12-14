import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Edit3,
  ExternalLink,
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
  formatDateTime,
  isValidHttpUrl,
  isWorkflowCutoverEnabled,
} from './facultyUtils';
import './FacultyShared.css';
import './FacultyNotes.css';

export default function FacultyNotes() {
  const api = useUniversityData();
  const hasError = Boolean(api.error);
  const cutoverActive = isWorkflowCutoverEnabled('notes');

  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);
  const subjects = useMemo(() => (hasError ? [] : api.getFacultySubjects()), [api, hasError]);
  const notes = useMemo(() => (hasError ? [] : api.getNotes()), [api, hasError]);

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    classId: '',
    subjectId: '',
    contentUrl: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (subjectFilter !== 'all' && note.subjectId !== subjectFilter) return false;
      if (classFilter !== 'all' && note.classId !== classFilter) return false;
      if (!query) return true;
      return (
        String(note.title || '').toLowerCase().includes(query) ||
        String(note.description || '').toLowerCase().includes(query) ||
        String(note.subjectId || '').toLowerCase().includes(query)
      );
    });
  }, [notes, searchQuery, subjectFilter, classFilter]);

  const openCreateModal = () => {
    setEditingNote(null);
    setFormData({
      title: '',
      description: '',
      classId: classes[0] || '',
      subjectId: subjects[0]?.code || '',
      contentUrl: '',
    });
    setFormErrors({});
    setSubmitError('');
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setEditingNote(note);
    setFormData({
      title: note.title || '',
      description: note.description || '',
      classId: note.classId || classes[0] || '',
      subjectId: note.subjectId || subjects[0]?.code || '',
      contentUrl: note.contentUrl || '',
    });
    setFormErrors({});
    setSubmitError('');
    setModalOpen(true);
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    setSubmitError('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    const errors = {};
    const title = formData.title.trim();
    const description = formData.description.trim();
    const contentUrl = formData.contentUrl.trim();

    if (!title) errors.title = 'Note title is required.';
    if (!description) errors.description = 'Note content / description is required.';
    if (!formData.classId) errors.classId = 'Please select an assigned class.';
    if (!formData.subjectId) errors.subjectId = 'Please select an assigned subject.';
    if (contentUrl && !isValidHttpUrl(contentUrl)) {
      errors.contentUrl = 'Resource URL must start with http:// or https://.';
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
      contentUrl,
    };

    const result = editingNote
      ? api.updateNote(editingNote.id, payload)
      : api.createNote(payload);

    if (!result.success) {
      setSubmitError(result.error || 'Unable to save note.');
      setToast({ message: result.error || 'Unable to save note.', type: 'error' });
      return;
    }

    setModalOpen(false);
    setToast({
      message: editingNote ? 'Note updated.' : 'Note published.',
      type: 'success',
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const result = api.deleteNote(deleteTarget.id);
    if (!result.success) {
      setToast({ message: result.error || 'Unable to delete note.', type: 'error' });
      setDeleteTarget(null);
      return;
    }
    setDeleteTarget(null);
    setToast({ message: 'Note deleted.', type: 'success' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSubjectFilter('all');
    setClassFilter('all');
  };

  const hasFilters = Boolean(searchQuery.trim()) || subjectFilter !== 'all' || classFilter !== 'all';

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Notes</h1>
          <p className="faculty-page-subtitle">
            Share lecture notes and reference material for your assigned classes and subjects.
          </p>
        </div>

        <button type="button" className="faculty-btn faculty-btn-primary" onClick={openCreateModal}>
          <Plus size={16} /> Add Note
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
            <strong>Integration Pending:</strong> Shared notes mutations are gated by{' '}
            <code>uv_shared_cutover.notes</code> until Tanvi replaces legacy{' '}
            <code>uv_notes_hub_v2</code> readers/writers and Arnav enables cutover. Creating,
            editing, or deleting will report the cutover gate error honestly.
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section className="faculty-card">
        <div className="faculty-notes-filters">
          <div className="faculty-search-box">
            <Search size={16} className="faculty-search-icon" />
            <label htmlFor="notes-search-input" className="sr-only">
              Search notes
            </label>
            <input
              id="notes-search-input"
              type="text"
              className="faculty-input faculty-input-with-icon"
              placeholder="Search notes by title, content, or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="notes-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="notes-subject-filter"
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
            <label htmlFor="notes-class-filter" className="sr-only">
              Filter by class
            </label>
            <select
              id="notes-class-filter"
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

      {/* Notes Grid / Empty State */}
      {!hasError && filteredNotes.length === 0 ? (
        <section className="faculty-card">
          <div className="faculty-state-box">
            <BookOpen size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">
              {notes.length === 0 ? 'No shared notes yet' : 'No matching notes'}
            </div>
            <p className="faculty-state-desc">
              {notes.length === 0
                ? cutoverActive
                  ? 'Use Add Note above to share study materials with your classes.'
                  : 'No notes exist in shared storage yet while the notes cutover is pending.'
                : 'Adjust your search term or subject/class filters to see notes.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                onClick={resetFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="faculty-grid-2" aria-label="Faculty notes">
          {filteredNotes.map((note) => (
            <article key={note.id} className="faculty-card faculty-note-card">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="faculty-card-header" style={{ marginBottom: 0 }}>
                  <h2 className="faculty-card-title">{note.title}</h2>
                  <Badge variant="purple">{note.subjectId}</Badge>
                </div>

                <p className="faculty-note-desc">{note.description}</p>

                <div className="faculty-item-sub">
                  <span>{formatClassLabel(note.classId)}</span>
                  <span>• Updated {formatDateTime(note.updatedAt)}</span>
                </div>

                {isValidHttpUrl(note.contentUrl) && (
                  <div>
                    <a
                      href={note.contentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="faculty-note-link"
                    >
                      Open Attachment Link <ExternalLink size={13} />
                    </a>
                  </div>
                )}
              </div>

              <div className="faculty-note-footer">
                <span style={{ fontSize: 12, color: '#94a3b8' }}>
                  Created {formatDateTime(note.createdAt)}
                </span>

                <div className="faculty-actions-row">
                  <button
                    type="button"
                    className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                    onClick={() => openEditModal(note)}
                  >
                    <Edit3 size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="faculty-btn faculty-btn-danger faculty-btn-sm"
                    onClick={() => setDeleteTarget(note)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'Add Note'}
        size="lg"
      >
        <form className="faculty-modal-form" onSubmit={handleSave} noValidate>
          <div className="faculty-modal-form-grid">
            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="note-form-title">
                Title *
              </label>
              <input
                id="note-form-title"
                name="title"
                type="text"
                className="faculty-modal-input"
                value={formData.title}
                onChange={handleFieldChange}
                placeholder="e.g., AVL Trees & Rotations Lecture Notes"
              />
              {formErrors.title && <span className="faculty-modal-error">{formErrors.title}</span>}
            </div>

            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="note-form-description">
                Content / Description *
              </label>
              <textarea
                id="note-form-description"
                name="description"
                className="faculty-modal-textarea"
                value={formData.description}
                onChange={handleFieldChange}
                placeholder="Key concepts, lecture summary, or study instructions..."
              />
              {formErrors.description && (
                <span className="faculty-modal-error">{formErrors.description}</span>
              )}
            </div>

            <div className="faculty-modal-field">
              <label className="faculty-modal-field-label" htmlFor="note-form-class">
                Class & Section *
              </label>
              <select
                id="note-form-class"
                name="classId"
                className="faculty-modal-select"
                value={formData.classId}
                onChange={handleFieldChange}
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
              <label className="faculty-modal-field-label" htmlFor="note-form-subject">
                Subject *
              </label>
              <select
                id="note-form-subject"
                name="subjectId"
                className="faculty-modal-select"
                value={formData.subjectId}
                onChange={handleFieldChange}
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

            <div className="faculty-modal-field faculty-modal-field-full">
              <label className="faculty-modal-field-label" htmlFor="note-form-url">
                Resource URL (Optional)
              </label>
              <input
                id="note-form-url"
                name="contentUrl"
                type="url"
                className="faculty-modal-input"
                value={formData.contentUrl}
                onChange={handleFieldChange}
                placeholder="https://example.com/lecture-notes.pdf"
              />
              {formErrors.contentUrl && (
                <span className="faculty-modal-error">{formErrors.contentUrl}</span>
              )}
            </div>
          </div>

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
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="faculty-btn faculty-btn-primary">
              {editingNote ? 'Save Changes' : 'Publish Note'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Note"
        size="sm"
      >
        {deleteTarget && (
          <div className="faculty-modal-form">
            <p style={{ margin: 0, lineHeight: 1.55 }}>
              Are you sure you want to delete <strong>{deleteTarget.title}</strong>?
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
                Delete Note
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

