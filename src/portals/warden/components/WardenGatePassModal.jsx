import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  MapPin,
  RefreshCw,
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

/**
 * Review & decision modal for a pending Alpha Hostel gate pass request.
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

  useEffect(() => {
    if (isOpen) {
      setRemarks('');
      setRemarksError('');
    }
  }, [isOpen, passEntry?.pass?.id]);

  if (!passEntry) return null;

  const { pass, resident, room } = passEntry;
  const studentDisplay = resident?.name
    ? `${resident.name} (${resident.id})`
    : pass.studentId;
  const roomDisplay = room?.roomNumber
    ? `Room ${room.roomNumber}`
    : pass.roomId || 'Unavailable';

  const isDecisionLocked =
    isSubmitting || isReconciling || Boolean(verificationWarning) || Boolean(reconciliationNotice);
  const isBusy = isSubmitting || isReconciling;

  const handleAction = (status) => {
    if (isDecisionLocked) return;
    if (!remarks.trim()) {
      setRemarksError('Decision remarks are required before approving or rejecting.');
      return;
    }
    setRemarksError('');
    onDecision(pass, status, remarks.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => {} : onClose}
      title="Review Gate Pass Request"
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
              {[studentDisplay, roomDisplay].filter(Boolean).join(' • ')}
            </p>
          </div>
          <Badge variant="warning" dot>
            {pass.status || 'pending'}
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
        </dl>

        {pass.description && pass.description !== pass.reason && (
          <div className="warden-detail-item">
            <span className="warden-detail-label">Additional Description</span>
            <span className="warden-detail-value">{pass.description}</span>
          </div>
        )}

        <div className="warden-gp-remarks-field">
          <label htmlFor="warden-gp-remarks" className="warden-gp-remarks-label">
            Decision Remarks<span className="warden-gp-required">*</span>
          </label>
          <textarea
            id="warden-gp-remarks"
            className={`warden-gp-textarea${remarksError ? ' has-error' : ''}`}
            placeholder="Enter approval note or rejection reason..."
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
                      <RefreshCw size={14} />
                      {isReconciling ? 'Refreshing...' : 'Refresh Queue'}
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
                <h4 className="warden-gp-banner-title">Queue Reconciled</h4>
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
            {verificationWarning || reconciliationNotice ? 'Close' : 'Cancel'}
          </button>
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
        </div>
      </div>
    </Modal>
  );
}
