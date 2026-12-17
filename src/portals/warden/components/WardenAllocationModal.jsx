import React, { useEffect, useState } from 'react';
import { getBedStats } from '../utils/wardenHelpers';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  DoorOpen,
  RefreshCw,
  User,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';

/**
 * Confirmation modal for transferring a resolved Alpha Hostel resident to an eligible target room.
 */
export default function WardenAllocationModal({
  isOpen,
  onClose,
  residentEntry,
  targetRoom,
  onConfirm,
  onReconcileRefresh,
  isSubmitting,
  submitError,
  verificationWarning,
}) {
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmed(false);
    }
  }, [isOpen, residentEntry?.resident?.id, targetRoom?.id]);

  if (!residentEntry || !targetRoom) return null;

  const { resident, room: currentRoom } = residentEntry;
  const {
    occupiedBeds: targetOccupied,
    capacity: targetCapacity,
    availableBeds: targetAvailable,
  } = getBedStats(targetRoom);

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title="Confirm Room Transfer"
      size="md"
    >
      <div className="warden-modal-body">
        <div className="warden-alloc-transfer-summary" aria-label="Room transfer summary">
          <span className="warden-alloc-route-room">
            Room {currentRoom.roomNumber}
          </span>
          <ArrowRight size={20} className="warden-alloc-arrow-icon" aria-hidden="true" />
          <span className="warden-alloc-route-room">
            Room {targetRoom.roomNumber}
          </span>
        </div>

        <div>
          <h4 className="warden-subheading">
            <User size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Resident Information
          </h4>
          <dl className="warden-modal-specs">
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Student Name</dt>
              <dd className="warden-detail-value">{resident.name || resident.id}</dd>
            </div>
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Student ID</dt>
              <dd className="warden-detail-value">{resident.id}</dd>
            </div>
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Current Room</dt>
              <dd className="warden-detail-value">Room {currentRoom.roomNumber}</dd>
            </div>
          </dl>
        </div>

        <div>
          <h4 className="warden-subheading">
            <DoorOpen size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Target Room Details
          </h4>
          <dl className="warden-modal-specs">
            <div className="warden-detail-item">
              <dt className="warden-detail-label">New Room Number</dt>
              <dd className="warden-detail-value">Room {targetRoom.roomNumber}</dd>
            </div>
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Available Beds</dt>
              <dd className="warden-detail-value">
                <Badge variant="success" size="sm" dot>
                  {targetAvailable} bed{targetAvailable === 1 ? '' : 's'} free
                </Badge>
              </dd>
            </div>
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Total Capacity</dt>
              <dd className="warden-detail-value">{targetCapacity} beds</dd>
            </div>
            <div className="warden-detail-item">
              <dt className="warden-detail-label">Current Occupancy</dt>
              <dd className="warden-detail-value">
                {targetOccupied} / {targetCapacity} beds
              </dd>
            </div>
          </dl>
        </div>

        <label className="warden-alloc-confirm-check">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={isSubmitting}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            I confirm transferring <strong>{resident.name || resident.id}</strong> from{' '}
            <strong>Room {currentRoom.roomNumber}</strong> to{' '}
            <strong>Room {targetRoom.roomNumber}</strong>.
          </span>
        </label>

        {submitError && (
          <div className="warden-alloc-banner tone-error" role="alert">
            <div className="warden-alloc-banner-content">
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-alloc-banner-title">Transfer Not Completed</h4>
                <p className="warden-alloc-banner-desc">{submitError}</p>
              </div>
            </div>
          </div>
        )}

        {verificationWarning && (
          <div className="warden-alloc-banner tone-warning" role="alert">
            <div className="warden-alloc-banner-content">
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 className="warden-alloc-banner-title">Verification Required</h4>
                <p className="warden-alloc-banner-desc">{verificationWarning}</p>
                {typeof onReconcileRefresh === 'function' && (
                  <div className="warden-state-actions">
                    <button
                      type="button"
                      className="warden-btn"
                      onClick={onReconcileRefresh}
                    >
                      <RefreshCw size={14} />
                      Refresh &amp; Reconcile Data
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="warden-alloc-modal-footer">
          <button
            type="button"
            className="warden-btn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            {verificationWarning ? 'Close' : 'Cancel'}
          </button>
          <button
            type="button"
            className="warden-btn warden-btn-primary"
            onClick={onConfirm}
            disabled={!confirmed || isSubmitting || Boolean(verificationWarning)}
          >
            <CheckCircle2 size={15} />
            {isSubmitting ? 'Processing Transfer...' : 'Confirm Transfer'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
