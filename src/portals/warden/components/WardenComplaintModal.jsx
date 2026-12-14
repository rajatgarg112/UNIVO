import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  Lock,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Tag,
  User,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';

const NEXT_TRANSITION_MAP = {
  open: {
    nextStatus: 'in_progress',
    nextLabel: 'In Progress',
    buttonLabel: 'Start Progress',
    buttonClass: 'warden-cmp-btn-progress',
    Icon: PlayCircle,
    placeholder: 'Enter inspection or technician assignment remarks...',
  },
  in_progress: {
    nextStatus: 'resolved',
    nextLabel: 'Resolved',
    buttonLabel: 'Mark Resolved',
    buttonClass: 'warden-cmp-btn-resolve',
    Icon: CheckCircle2,
    placeholder: 'Enter resolution summary (recorded as complaint resolution)...',
  },
  resolved: {
    nextStatus: 'closed',
    nextLabel: 'Closed',
    buttonLabel: 'Close Complaint',
    buttonClass: 'warden-cmp-btn-close-cmp',
    Icon: Archive,
    placeholder: 'Enter final closure verification remarks...',
  },
};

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

function formatStatusLabel(status) {
  if (!status) return 'Unknown';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'open') return 'danger';
  if (normalized === 'in_progress') return 'warning';
  if (normalized === 'resolved') return 'success';
  if (normalized === 'closed') return 'info';
  return 'default';
}

/**
 * Complaint details and strict single-step workflow transition modal.
 */
export default function WardenComplaintModal({
  isOpen,
  onClose,
  complaintEntry,
  onStatusTransition,
  onRefreshData,
  isSubmitting,
  isReconciling,
  submitError,
  verificationWarning,
  reconciliationNotice,
}) {
  const [remarks, setRemarks] = useState('');
  const [remarksTouched, setRemarksTouched] = useState(false);

  const complaintId = complaintEntry?.complaint?.id || null;
  const currentStatus = complaintEntry?.complaint?.status || '';

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setRemarksTouched(false);
    }
  }, [isOpen, complaintId, currentStatus]);

  if (!complaintEntry) return null;

  const { complaint, resident, room } = complaintEntry;
  const normalizedStatus = String(complaint.status || '').toLowerCase();
  const transition = NEXT_TRANSITION_MAP[normalizedStatus] || null;
  const isClosed = normalizedStatus === 'closed';

  const studentDisplay = resident?.name
    ? `${resident.name} (${resident.id})`
    : complaint.studentId || 'Unavailable';
  const roomDisplay = room?.roomNumber
    ? `Room ${room.roomNumber}${complaint.roomId ? ` (${complaint.roomId})` : ''}`
    : complaint.roomId || 'Unavailable';

  const trimmedRemarks = remarks.trim();
  const isBusy = isSubmitting || isReconciling;
  const isActionLocked =
    !transition ||
    isBusy ||
    Boolean(verificationWarning) ||
    Boolean(reconciliationNotice);
  const canSubmit = !isActionLocked && Boolean(trimmedRemarks);
  const remarksError =
    remarksTouched && !trimmedRemarks
      ? 'Remarks are required before updating complaint status.'
      : '';

  const handleSubmit = () => {
    setRemarksTouched(true);
    if (isActionLocked || !trimmedRemarks) return;
    onStatusTransition(complaint, transition.nextStatus, trimmedRemarks);
  };

  const ActionIcon = transition?.Icon || CheckCircle2;

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => {} : onClose}
      title="Complaint Details & Resolution"
      size="md"
    >
      <div className="warden-modal-body">
        <div className="warden-modal-hero">
          <div>
            <h3 className="warden-modal-room-title">
              <MessageSquare
                size={18}
                style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8, color: '#E8333A' }}
              />
              {complaint.title || 'Hostel Complaint'}
            </h3>
            <p className="warden-modal-room-sub">
              {[complaint.id, studentDisplay, roomDisplay].filter(Boolean).join(' • ')}
            </p>
          </div>
          <div className="warden-cmp-badges-inline">
            {complaint.priority && (
              <Badge variant="default" size="sm">
                Priority: {complaint.priority}
              </Badge>
            )}
            <Badge variant={getStatusVariant(complaint.status)} dot>
              {formatStatusLabel(complaint.status)}
            </Badge>
          </div>
        </div>

        <dl className="warden-modal-specs">
          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <User size={12} />
              Student
            </dt>
            <dd className="warden-detail-value">{studentDisplay}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <DoorOpen size={12} />
              Room
            </dt>
            <dd className="warden-detail-value">{roomDisplay}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Tag size={12} />
              Category
            </dt>
            <dd className="warden-detail-value">{complaint.category || 'Uncategorized'}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <ShieldCheck size={12} />
              Reviewed By
            </dt>
            <dd className="warden-detail-value">{complaint.reviewedBy || 'Not yet reviewed'}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Calendar size={12} />
              Created At
            </dt>
            <dd className="warden-detail-value">{formatDateTime(complaint.createdAt)}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Clock size={12} />
              Last Updated
            </dt>
            <dd className="warden-detail-value">{formatDateTime(complaint.updatedAt)}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Clock size={12} />
              Resolved At
            </dt>
            <dd className="warden-detail-value">
              {complaint.resolvedAt ? formatDateTime(complaint.resolvedAt) : 'Not resolved yet'}
            </dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Clock size={12} />
              Reviewed At
            </dt>
            <dd className="warden-detail-value">
              {complaint.reviewedAt ? formatDateTime(complaint.reviewedAt) : 'Not reviewed yet'}
            </dd>
          </div>
        </dl>

        <div className="warden-cmp-modal-section">
          <span className="warden-detail-label">Description</span>
          <p className="warden-cmp-modal-text">
            {complaint.description || complaint.reason || 'No description provided.'}
          </p>
        </div>

        {(complaint.remarks || complaint.resolution) && (
          <div className="warden-cmp-modal-section">
            {complaint.remarks && (
              <>
                <span className="warden-detail-label">Previous Warden Remarks</span>
                <p className="warden-cmp-modal-text">{complaint.remarks}</p>
              </>
            )}
            {complaint.resolution && (
              <>
                <span className="warden-detail-label" style={{ marginTop: complaint.remarks ? 8 : 0 }}>
                  Recorded Resolution
                </span>
                <p className="warden-cmp-modal-text">{complaint.resolution}</p>
              </>
            )}
          </div>
        )}

        {transition ? (
          <>
            <div className="warden-cmp-workflow-step">
              <span className="warden-cmp-workflow-label">Allowed Next Workflow Transition</span>
              <div className="warden-cmp-badges-inline" style={{ marginTop: 0 }}>
                <Badge variant={getStatusVariant(complaint.status)} size="sm">
                  {formatStatusLabel(complaint.status)}
                </Badge>
                <ArrowRight size={14} color="#94a3b8" aria-hidden="true" />
                <Badge variant={getStatusVariant(transition.nextStatus)} size="sm">
                  {transition.nextLabel}
                </Badge>
              </div>
            </div>

            <div className="warden-cmp-remarks-field">
              <label htmlFor="warden-cmp-remarks" className="warden-cmp-remarks-label">
                Transition Remarks<span className="warden-cmp-required">*</span>
              </label>
              <textarea
                id="warden-cmp-remarks"
                className={`warden-cmp-textarea${remarksError ? ' has-error' : ''}`}
                placeholder={transition.placeholder}
                value={remarks}
                disabled={isActionLocked}
                onBlur={() => setRemarksTouched(true)}
                onChange={(event) => setRemarks(event.target.value)}
              />
              {remarksError ? (
                <span className="warden-cmp-field-error" role="alert">
                  <AlertCircle size={13} />
                  {remarksError}
                </span>
              ) : (
                !isActionLocked && !trimmedRemarks && (
                  <span className="warden-cmp-field-hint">
                    Enter non-empty remarks to enable &ldquo;{transition.buttonLabel}&rdquo;.
                  </span>
                )
              )}
            </div>
          </>
        ) : (
          <div className="warden-cmp-readonly-note" role="note">
            <Lock size={15} />
            <span>
              {isClosed
                ? 'This complaint is closed and read-only. No further workflow transitions are permitted.'
                : `No valid workflow transitions are available from status "${complaint.status || 'unknown'}".`}
            </span>
          </div>
        )}

        {submitError && (
          <div className="warden-cmp-banner tone-error" role="alert">
            <div className="warden-cmp-banner-body">
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-cmp-banner-title">Unable to Update Complaint</h4>
                <p className="warden-cmp-banner-desc">{submitError}</p>
              </div>
            </div>
          </div>
        )}

        {verificationWarning && (
          <div className="warden-cmp-banner tone-warning" role="alert">
            <div className="warden-cmp-banner-body">
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-cmp-banner-title">Verification Pending</h4>
                <p className="warden-cmp-banner-desc">{verificationWarning}</p>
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
          <div className="warden-cmp-banner tone-success" role="status">
            <div className="warden-cmp-banner-body">
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-cmp-banner-title">Status Reconciled</h4>
                <p className="warden-cmp-banner-desc">{reconciliationNotice}</p>
              </div>
            </div>
          </div>
        )}

        <div className="warden-cmp-modal-actions">
          <button
            type="button"
            className="warden-btn"
            onClick={onClose}
            disabled={isBusy}
          >
            {!transition || verificationWarning || reconciliationNotice ? 'Close' : 'Cancel'}
          </button>
          {transition && (
            <button
              type="button"
              className={`warden-btn ${transition.buttonClass}`}
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              <ActionIcon size={15} />
              {isSubmitting ? 'Updating...' : transition.buttonLabel}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
