import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Ticket,
  User,
  XCircle,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';

function formatDateTime(value) {
  if (!value) return 'Not provided';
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
  if (!status) return 'Pending';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'pending') return 'warning';
  if (normalized === 'approved') return 'success';
  if (normalized === 'rejected') return 'danger';
  if (normalized === 'returned') return 'info';
  return 'default';
}

/**
 * Review & transition modal for Alpha Hostel gate pass requests.
 * - Pending -> Approve Pass ('approved') or Reject Pass ('rejected')
 * - Approved -> Mark Returned ('returned')
 * - Rejected / Returned / Cancelled -> Read-only inspection
 */
export default function WardenGatePassModal({
  isOpen,
  onClose,
  passEntry,
  onDecision,
  onRefreshData,
  isSubmitting,
  isReconciling,
  submitError,
  verificationWarning,
  reconciliationNotice,
}) {
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');

  const passId = passEntry?.pass?.id || null;
  const passStatus = String(passEntry?.pass?.status || '').toLowerCase();

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setRemarksError('');
    }
  }, [isOpen, passId, passStatus]);

  if (!passEntry) return null;

  const { pass, resident, room } = passEntry;
  const normalizedStatus = String(pass.status || 'pending').toLowerCase();
  const isPending = normalizedStatus === 'pending';
  const isApproved = normalizedStatus === 'approved';
  const canTransition = isPending || isApproved;

  const studentDisplay = resident?.name
    ? `${resident.name} (${resident.id})`
    : pass.studentId;
  const roomDisplay = room?.roomNumber
    ? `Room ${room.roomNumber}`
    : pass.roomId || 'Unavailable';

  const isBusy = isSubmitting || isReconciling;
  const isDecisionLocked =
    !canTransition || isBusy || Boolean(verificationWarning) || Boolean(reconciliationNotice);

  const handleAction = (targetStatus) => {
    if (isDecisionLocked) return;
    if (isPending && !['approved', 'rejected'].includes(targetStatus)) return;
    if (isApproved && targetStatus !== 'returned') return;

    const trimmed = remarks.trim();
    if (!trimmed) {
      setRemarksError('Decision remarks are required before updating gate pass status.');
      return;
    }
    setRemarksError('');
    onDecision(pass, targetStatus, trimmed);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => {} : onClose}
      title="Gate Pass Details & Decision"
      size="md"
    >
      <div className="warden-modal-body">
        <div className="warden-modal-hero">
          <div>
            <h3 className="warden-modal-room-title">
              <Ticket size={18} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8, color: '#E8333A' }} />
              {pass.reason || pass.title || 'Gate Pass Request'}
            </h3>
            <p className="warden-modal-room-sub">
              {[pass.id, studentDisplay, roomDisplay].filter(Boolean).join(' • ')}
            </p>
          </div>
          <Badge variant={getStatusVariant(normalizedStatus)} dot>
            {formatStatusLabel(normalizedStatus)}
          </Badge>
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
              <MapPin size={12} />
              Destination
            </dt>
            <dd className="warden-detail-value">{pass.destination || 'Not specified'}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Calendar size={12} />
              Requested On
            </dt>
            <dd className="warden-detail-value">{formatDateTime(pass.createdAt)}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Clock size={12} />
              Departure
            </dt>
            <dd className="warden-detail-value">{formatDateTime(pass.departureAt)}</dd>
          </div>

          <div className="warden-detail-item">
            <dt className="warden-detail-label">
              <Clock size={12} />
              Expected Return
            </dt>
            <dd className="warden-detail-value">{formatDateTime(pass.returnAt)}</dd>
          </div>

          {pass.reviewedBy && (
            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <ShieldCheck size={12} />
                Latest Reviewer
              </dt>
              <dd className="warden-detail-value">{pass.reviewedBy}</dd>
            </div>
          )}

          {pass.reviewedAt && (
            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <Clock size={12} />
                Latest Review Time
              </dt>
              <dd className="warden-detail-value">{formatDateTime(pass.reviewedAt)}</dd>
            </div>
          )}
        </dl>

        {pass.description && pass.description !== pass.reason && (
          <div className="warden-gp-review-meta">
            <span className="warden-detail-label">Additional Description</span>
            <p className="warden-gp-review-text">{pass.description}</p>
          </div>
        )}

        {pass.remarks && (
          <div className="warden-gp-review-meta">
            <span className="warden-detail-label">Latest Recorded Remarks</span>
            <p className="warden-gp-review-text">{pass.remarks}</p>
          </div>
        )}

        {canTransition ? (
          <div className="warden-gp-remarks-field">
            <label htmlFor="warden-gp-remarks" className="warden-gp-remarks-label">
              {isApproved ? 'Return Verification Remarks' : 'Decision Remarks'}
              <span className="warden-gp-required">*</span>
            </label>
            <textarea
              id="warden-gp-remarks"
              className={`warden-gp-textarea${remarksError ? ' has-error' : ''}`}
              placeholder={
                isApproved
                  ? 'Confirm resident return time or gate verification remarks...'
                  : 'Enter approval note or rejection reason...'
              }
              value={remarks}
              disabled={isDecisionLocked}
              onChange={(event) => {
                setRemarks(event.target.value);
                if (remarksError) setRemarksError('');
              }}
            />
            {remarksError && (
              <span className="warden-gp-field-error" role="alert">
                <AlertCircle size={13} />
                {remarksError}
              </span>
            )}
          </div>
        ) : (
          <div className="warden-gp-readonly-note" role="note">
            <Lock size={15} />
            <span>
              This gate pass is <strong>{formatStatusLabel(normalizedStatus)}</strong> and read-only.
              No further workflow transitions are permitted.
            </span>
          </div>
        )}

        {submitError && (
          <div className="warden-gp-banner tone-error" role="alert">
            <div className="warden-gp-banner-body">
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-gp-banner-title">Unable to Update Gate Pass</h4>
                <p className="warden-gp-banner-desc">{submitError}</p>
              </div>
            </div>
          </div>
        )}

        {verificationWarning && (
          <div className="warden-gp-banner tone-warning" role="alert">
            <div className="warden-gp-banner-body">
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-gp-banner-title">Verification Pending</h4>
                <p className="warden-gp-banner-desc">{verificationWarning}</p>
                {typeof onRefreshData === 'function' && (
                  <div className="warden-state-actions">
                    <button
                      type="button"
                      className="warden-btn"
                      onClick={onRefreshData}
                      disabled={isBusy}
                    >
                      <RefreshCw size={14} className={isReconciling ? 'warden-spin' : ''} />
                      {isReconciling ? 'Refreshing...' : 'Refresh / Reconcile'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {reconciliationNotice && (
          <div className="warden-gp-banner tone-success" role="status">
            <div className="warden-gp-banner-body">
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-gp-banner-title">Gate Pass Reconciled</h4>
                <p className="warden-gp-banner-desc">{reconciliationNotice}</p>
              </div>
            </div>
          </div>
        )}

        <div className="warden-gp-modal-actions">
          <button
            type="button"
            className="warden-btn"
            onClick={onClose}
            disabled={isBusy}
          >
            {!canTransition || verificationWarning || reconciliationNotice ? 'Close' : 'Cancel'}
          </button>
          {isPending && (
            <>
              <button
                type="button"
                className="warden-btn warden-gp-btn-reject"
                onClick={() => handleAction('rejected')}
                disabled={isDecisionLocked}
              >
                <XCircle size={15} />
                {isSubmitting ? 'Processing...' : 'Reject Pass'}
              </button>
              <button
                type="button"
                className="warden-btn warden-gp-btn-approve"
                onClick={() => handleAction('approved')}
                disabled={isDecisionLocked}
              >
                <CheckCircle2 size={15} />
                {isSubmitting ? 'Processing...' : 'Approve Pass'}
              </button>
            </>
          )}
          {isApproved && (
            <button
              type="button"
              className="warden-btn warden-gp-btn-return"
              onClick={() => handleAction('returned')}
              disabled={isDecisionLocked}
            >
              <RotateCcw size={15} />
              {isSubmitting ? 'Processing...' : 'Mark Returned'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
