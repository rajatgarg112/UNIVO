import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All Campus (Students, Faculty & Warden)' },
  { value: 'warden', label: 'Warden Only (WAR001)' },
  { value: 'student', label: 'Students Only (Not visible in Warden list)' },
  { value: 'faculty', label: 'Faculty Only (Not visible in Warden list)' },
];

function formatDateTime(value) {
  if (!value) return 'Not available';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAudienceLabel(audience) {
  if (audience === 'all') return 'All Campus';
  if (audience === 'warden') return 'Warden Only';
  if (audience === 'student') return 'Students Only';
  if (audience === 'faculty') return 'Faculty Only';
  return audience || 'Unknown';
}

function getAudienceVariant(audience) {
  if (audience === 'all') return 'purple';
  if (audience === 'warden') return 'info';
  if (audience === 'student') return 'success';
  if (audience === 'faculty') return 'warning';
  return 'default';
}

/**
 * Unified modal for viewing, publishing, editing, and deleting announcements
 * strictly within supported universityService fields (title, description, audience).
 */
export default function WardenAnnouncementModal({
  isOpen,
  mode,
  announcement,
  currentUserId,
  onClose,
  onSwitchMode,
  onPublish,
  onUpdate,
  onDelete,
  onRefreshData,
  isSubmitting,
  isReconciling,
  submitError,
  verificationWarning,
  reconciliationNotice,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState('all');
  const [titleTouched, setTitleTouched] = useState(false);

  const announcementId = announcement?.id || null;

  useEffect(() => {
    if (!isOpen) return;
    setTitleTouched(false);
    if (mode === 'edit' && announcement) {
      setTitle(announcement.title || '');
      setDescription(announcement.description || '');
      setAudience(announcement.audience || 'all');
    } else if (mode === 'create') {
      setTitle('');
      setDescription('');
      setAudience('all');
    }
  }, [isOpen, mode, announcementId, announcement]);

  if (!isOpen) return null;

  const isOwner = Boolean(announcement && announcement.authorId === currentUserId);
  const isBusy = isSubmitting || isReconciling;
  const isFlowLocked =
    isBusy || Boolean(verificationWarning) || Boolean(reconciliationNotice);

  const trimmedTitle = title.trim();
  const titleError =
    titleTouched && !trimmedTitle ? 'Announcement title is required.' : '';
  const isValidAudience = ['all', 'student', 'faculty', 'warden'].includes(audience);
  const canSubmitForm = !isFlowLocked && Boolean(trimmedTitle) && isValidAudience;

  const modalTitle =
    mode === 'create'
      ? 'Publish Announcement'
      : mode === 'edit'
        ? 'Edit Announcement'
        : mode === 'delete'
          ? 'Confirm Announcement Deletion'
          : 'Announcement Details';

  const handleFormSubmit = (event) => {
    event.preventDefault();
    setTitleTouched(true);
    if (!canSubmitForm) return;

    const payload = {
      title: trimmedTitle,
      description: description.trim(),
      audience,
    };

    if (mode === 'create') {
      onPublish(payload);
    } else if (mode === 'edit' && announcement && isOwner) {
      onUpdate(announcement, payload);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => {} : onClose}
      title={modalTitle}
      size="md"
    >
      <div className="warden-modal-body">
        {(mode === 'view' || mode === 'delete') && announcement && (
          <>
            <div className="warden-modal-hero">
              <div>
                <h3 className="warden-modal-room-title">
                  <Bell
                    size={18}
                    style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8, color: '#E8333A' }}
                  />
                  {announcement.title || 'Untitled Announcement'}
                </h3>
                <p className="warden-modal-room-sub">
                  {[announcement.id, `Author: ${announcement.authorId || 'Unknown'}`]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
              <Badge variant={getAudienceVariant(announcement.audience)} dot>
                {formatAudienceLabel(announcement.audience)}
              </Badge>
            </div>

            <dl className="warden-modal-specs">
              <div className="warden-detail-item">
                <dt className="warden-detail-label">
                  <Users size={12} />
                  Audience
                </dt>
                <dd className="warden-detail-value">
                  {formatAudienceLabel(announcement.audience)}
                </dd>
              </div>

              <div className="warden-detail-item">
                <dt className="warden-detail-label">
                  <User size={12} />
                  Author ID
                </dt>
                <dd className="warden-detail-value">
                  {announcement.authorId || 'Unavailable'}
                  {isOwner ? ' (You)' : ''}
                </dd>
              </div>

              <div className="warden-detail-item">
                <dt className="warden-detail-label">
                  <ShieldCheck size={12} />
                  Faculty / Staff Field
                </dt>
                <dd className="warden-detail-value">
                  {announcement.facultyId || 'Unavailable'}
                </dd>
              </div>

              <div className="warden-detail-item">
                <dt className="warden-detail-label">
                  <Calendar size={12} />
                  Published At
                </dt>
                <dd className="warden-detail-value">{formatDateTime(announcement.createdAt)}</dd>
              </div>

              <div className="warden-detail-item">
                <dt className="warden-detail-label">
                  <Clock size={12} />
                  Last Updated
                </dt>
                <dd className="warden-detail-value">{formatDateTime(announcement.updatedAt)}</dd>
              </div>
            </dl>

            <div className="warden-ann-modal-section">
              <span className="warden-detail-label">Description</span>
              <p className="warden-ann-modal-text">
                {announcement.description || 'No description provided.'}
              </p>
            </div>

            {mode === 'delete' && (
              <div className="warden-ann-banner tone-error" role="alert">
                <div className="warden-ann-banner-body">
                  <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="warden-ann-banner-title">Permanent Deletion</h4>
                    <p className="warden-ann-banner-desc">
                      Deleting &ldquo;{announcement.title}&rdquo; will permanently remove it from
                      shared announcements (<code>api.deleteAnnouncement</code>). Existing recipient
                      notifications already pushed cannot be recalled by this endpoint.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {(mode === 'create' || mode === 'edit') && (
          <form id="warden-ann-form" className="warden-modal-body" onSubmit={handleFormSubmit}>
            <div className="warden-ann-form-field">
              <label htmlFor="warden-ann-title" className="warden-ann-field-label">
                Title<span className="warden-ann-required">*</span>
              </label>
              <input
                id="warden-ann-title"
                type="text"
                className={`warden-ann-text-input${titleError ? ' has-error' : ''}`}
                placeholder="e.g., Scheduled Water Maintenance Notice"
                value={title}
                disabled={isFlowLocked}
                onBlur={() => setTitleTouched(true)}
                onChange={(event) => setTitle(event.target.value)}
              />
              {titleError ? (
                <span className="warden-ann-field-error" role="alert">
                  <AlertCircle size={13} />
                  {titleError}
                </span>
              ) : (
                !isFlowLocked && !trimmedTitle && (
                  <span className="warden-ann-field-hint">
                    Title is required before publishing or updating.
                  </span>
                )
              )}
            </div>

            <div className="warden-ann-form-field">
              <label htmlFor="warden-ann-audience" className="warden-ann-field-label">
                Target Audience<span className="warden-ann-required">*</span>
              </label>
              <select
                id="warden-ann-audience"
                className="warden-select"
                value={audience}
                disabled={isFlowLocked}
                onChange={(event) => setAudience(event.target.value)}
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="warden-ann-field-hint">
                Shared API supports campus-wide audiences (<code>all</code>, <code>student</code>,{' '}
                <code>faculty</code>, <code>warden</code>). Hostel-only filtering is not supported.
              </span>
            </div>

            {(audience === 'student' || audience === 'faculty') && (
              <div className="warden-ann-visibility-warn" role="note">
                <Info size={16} color="#06b6d4" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <code>api.getAnnouncements()</code> filters strictly by recipient visibility.
                  Announcements targeting <strong>{audience}</strong> do <strong>not</strong>{' '}
                  appear in your Warden (<code>WAR001</code>) list, so <code>WAR001</code> cannot
                  read them back or verify delivery from this portal.
                </span>
              </div>
            )}

            <div className="warden-ann-form-field">
              <label htmlFor="warden-ann-description" className="warden-ann-field-label">
                Description
              </label>
              <textarea
                id="warden-ann-description"
                className="warden-ann-textarea"
                placeholder="Provide clear notice details, timings, or instructions..."
                value={description}
                disabled={isFlowLocked}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </form>
        )}

        {submitError && (
          <div className="warden-ann-banner tone-error" role="alert">
            <div className="warden-ann-banner-body">
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-ann-banner-title">Announcement Request Failed</h4>
                <p className="warden-ann-banner-desc">{submitError}</p>
              </div>
            </div>
          </div>
        )}

        {verificationWarning && (
          <div className="warden-ann-banner tone-warning" role="alert">
            <div className="warden-ann-banner-body">
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-ann-banner-title">Verification Pending</h4>
                <p className="warden-ann-banner-desc">{verificationWarning}</p>
                {typeof onRefreshData === 'function' && (
                  <div className="warden-state-actions">
                    <button
                      type="button"
                      className="warden-btn"
                      onClick={onRefreshData}
                      disabled={isBusy}
                    >
                      <RefreshCw size={14} className={isReconciling ? 'warden-spin' : ''} />
                      {isReconciling ? 'Reconciling...' : 'Refresh / Reconcile'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {reconciliationNotice && (
          <div className="warden-ann-banner tone-success" role="status">
            <div className="warden-ann-banner-body">
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-ann-banner-title">Announcements Reconciled</h4>
                <p className="warden-ann-banner-desc">{reconciliationNotice}</p>
              </div>
            </div>
          </div>
        )}

        <div className="warden-ann-modal-actions">
          <button
            type="button"
            className="warden-btn"
            onClick={onClose}
            disabled={isBusy}
          >
            {mode === 'view' || verificationWarning || reconciliationNotice ? 'Close' : 'Cancel'}
          </button>

          {mode === 'view' && isOwner && !isFlowLocked && (
            <>
              <button
                type="button"
                className="warden-btn"
                onClick={() => onSwitchMode('edit')}
              >
                <Pencil size={14} />
                Edit
              </button>
              <button
                type="button"
                className="warden-btn warden-ann-btn-danger"
                onClick={() => onSwitchMode('delete')}
              >
                <Trash2 size={14} />
                Delete
              </button>
            </>
          )}

          {(mode === 'create' || mode === 'edit') && (
            <button
              type="submit"
              form="warden-ann-form"
              className="warden-btn warden-btn-primary"
              disabled={!canSubmitForm}
            >
              <Send size={14} />
              {isSubmitting
                ? mode === 'create'
                  ? 'Publishing...'
                  : 'Saving...'
                : mode === 'create'
                  ? 'Publish Announcement'
                  : 'Save Changes'}
            </button>
          )}

          {mode === 'delete' && isOwner && (
            <button
              type="button"
              className="warden-btn warden-ann-btn-danger"
              disabled={isFlowLocked}
              onClick={() => onDelete(announcement)}
            >
              <Trash2 size={14} />
              {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
