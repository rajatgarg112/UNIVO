import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Modal from '../../../components/ui/Modal/Modal';
import Toast from '../../../components/ui/Toast/Toast';
import { formatDateTime, isWorkflowCutoverEnabled, toLocalDateKey } from './facultyUtils';
import './FacultyShared.css';
import './FacultyAnnouncements.css';

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All Campus' },
  { value: 'student', label: 'Students' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'warden', label: 'Wardens' },
];

function audienceVariant(audience) {
  if (audience === 'all') return 'purple';
  if (audience === 'student') return 'info';
  if (audience === 'faculty') return 'success';
  if (audience === 'warden') return 'warning';
  return 'default';
}

export default function FacultyAnnouncements() {
  const { user } = useAuth();
  const api = useUniversityData();
  const hasError = Boolean(api.error);
  const cutoverActive = isWorkflowCutoverEnabled('announcements');

  const announcements = useMemo(() => {
    if (hasError) return [];
    return [...api.getAnnouncements()].sort((a, b) =>
      String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)),
    );
  }, [api, hasError]);

  const [searchQuery, setSearchQuery] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all_audiences');
  const [dateFilter, setDateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    audience: 'all',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const filteredAnnouncements = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return announcements.filter((item) => {
      if (audienceFilter !== 'all_audiences' && item.audience !== audienceFilter) return false;
      if (dateFilter) {
        const itemDate = toLocalDateKey(item.updatedAt || item.createdAt);
        if (itemDate !== dateFilter) return false;
      }
      if (!query) return true;
      return (
        String(item.title || '').toLowerCase().includes(query) ||
        String(item.description || '').toLowerCase().includes(query)
      );
    });
  }, [announcements, searchQuery, audienceFilter, dateFilter]);

  const openCreateModal = () => {
    setEditingAnnouncement(null);
    setFormData({
      title: '',
      description: '',
      audience: 'all',
    });
    setFormErrors({});
    setSubmitError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingAnnouncement(item);
    setFormData({
      title: item.title || '',
      description: item.description || '',
      audience: item.audience || 'all',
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

    if (!title) errors.title = 'Announcement title is required.';
    if (!description) errors.description = 'Announcement message is required.';
    if (!['all', 'student', 'faculty', 'warden'].includes(formData.audience)) {
      errors.audience = 'Select a valid audience.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      title,
      description,
      audience: formData.audience,
    };

    const result = editingAnnouncement
      ? api.updateAnnouncement(editingAnnouncement.id, payload)
      : api.publishAnnouncement(payload);

    if (!result.success) {
      setSubmitError(result.error || 'Unable to save announcement.');
      setToast({ message: result.error || 'Unable to save announcement.', type: 'error' });
      return;
    }

    setModalOpen(false);
    setToast({
      message: editingAnnouncement ? 'Announcement updated.' : 'Announcement published.',
      type: 'success',
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const result = api.deleteAnnouncement(deleteTarget.id);
    if (!result.success) {
      setToast({ message: result.error || 'Unable to delete announcement.', type: 'error' });
      setDeleteTarget(null);
      return;
    }
    setDeleteTarget(null);
    setToast({ message: 'Announcement deleted.', type: 'success' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setAudienceFilter('all_audiences');
    setDateFilter('');
  };

  const hasFilters =
    Boolean(searchQuery.trim()) || audienceFilter !== 'all_audiences' || Boolean(dateFilter);

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Announcements</h1>
          <p className="faculty-page-subtitle">
            Publish and manage official announcements across supported UNIVO audiences.
          </p>
        </div>

        <button type="button" className="faculty-btn faculty-btn-primary" onClick={openCreateModal}>
          <Plus size={16} /> New Announcement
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
            <strong>Integration Pending:</strong> Announcement writes are gated by{' '}
            <code>uv_shared_cutover.announcements</code> until workflow activation is completed by
            Arnav. Publishing, editing, or deleting will report the gate error without bypassing
            shared storage.
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section className="faculty-card">
        <div className="faculty-ann-filters">
          <div className="faculty-search-box">
            <Search size={16} className="faculty-search-icon" />
            <label htmlFor="ann-search-input" className="sr-only">
              Search announcements
            </label>
            <input
              id="ann-search-input"
              type="text"
              className="faculty-input faculty-input-with-icon"
              placeholder="Search announcements by title or message..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="ann-audience-filter" className="sr-only">
              Filter by audience
            </label>
            <select
              id="ann-audience-filter"
              className="faculty-select"
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
            >
              <option value="all_audiences">All Visible Audiences</option>
              {AUDIENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ann-date-filter" className="sr-only">
              Filter by published date
            </label>
            <input
              id="ann-date-filter"
              type="date"
              className="faculty-input"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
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

      {/* Announcements List */}
      {!hasError && filteredAnnouncements.length === 0 ? (
        <section className="faculty-card">
          <div className="faculty-state-box">
            <Bell size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">
              {announcements.length === 0
                ? 'No shared announcements yet'
                : 'No matching announcements'}
            </div>
            <p className="faculty-state-desc">
              {announcements.length === 0
                ? cutoverActive
                  ? 'Use New Announcement above to publish an update.'
                  : 'No announcements exist in shared storage yet while announcements cutover is pending.'
                : 'Adjust your search, audience, or date filter.'}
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
        <section className="faculty-grid-2" aria-label="Announcements list">
          {filteredAnnouncements.map((item) => {
            const isOwner = item.authorId === user?.id;
            return (
              <article key={item.id} className="faculty-card faculty-ann-card">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="faculty-card-header" style={{ marginBottom: 0 }}>
                    <h2 className="faculty-card-title">{item.title}</h2>
                    <Badge variant={audienceVariant(item.audience)}>{item.audience}</Badge>
                  </div>

                  <p className="faculty-ann-desc">{item.description}</p>
                </div>

                <div className="faculty-ann-footer">
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      color: '#94a3b8',
                    }}
                  >
                    <Calendar size={13} /> {formatDateTime(item.updatedAt || item.createdAt)}
                  </span>

                  {isOwner && (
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
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAnnouncement ? 'Edit Announcement' : 'New Announcement'}
        size="md"
      >
        <form className="faculty-modal-form" onSubmit={handleSave} noValidate>
          <div className="faculty-modal-field">
            <label className="faculty-modal-field-label" htmlFor="ann-form-title">
              Title *
            </label>
            <input
              id="ann-form-title"
              name="title"
              type="text"
              className="faculty-modal-input"
              value={formData.title}
              onChange={handleFieldChange}
              placeholder="e.g., Mid-Semester Lab Evaluation Schedule"
            />
            {formErrors.title && <span className="faculty-modal-error">{formErrors.title}</span>}
          </div>

          <div className="faculty-modal-field">
            <label className="faculty-modal-field-label" htmlFor="ann-form-description">
              Message *
            </label>
            <textarea
              id="ann-form-description"
              name="description"
              className="faculty-modal-textarea"
              value={formData.description}
              onChange={handleFieldChange}
              placeholder="Announcement details..."
            />
            {formErrors.description && (
              <span className="faculty-modal-error">{formErrors.description}</span>
            )}
          </div>

          <div className="faculty-modal-field">
            <label className="faculty-modal-field-label" htmlFor="ann-form-audience">
              Audience *
            </label>
            <select
              id="ann-form-audience"
              name="audience"
              className="faculty-modal-select"
              value={formData.audience}
              onChange={handleFieldChange}
            >
              {AUDIENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.value})
                </option>
              ))}
            </select>
            {formErrors.audience ? (
              <span className="faculty-modal-error">{formErrors.audience}</span>
            ) : (
              <span className="faculty-modal-hint">
                You can always see your own authored announcements regardless of audience. The
                selected audience (<code>all</code>, <code>student</code>, <code>faculty</code>, or{' '}
                <code>warden</code>) controls who else can view and receive notifications for this
                announcement.
              </span>
            )}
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
              {editingAnnouncement ? 'Save Changes' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Announcement"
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
                Delete Announcement
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

