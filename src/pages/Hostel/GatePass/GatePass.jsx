import React, { useState, useEffect, useMemo } from 'react';
import {
  Ticket,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Trash2,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import FormInput from '../../../components/forms/FormInput/FormInput';
import Toast from '../components/Toast';
import HostelStatCard from '../components/HostelStatCard';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import './GatePass.css';

// Initial empty state for the gate pass application form
const INITIAL_FORM_STATE = {
  passType: 'Day Out',
  dayOutDate: '',
  dayOutLeavingTime: '',
  dayOutReturnTime: '19:00',
  leavingTime: '',
  returnTime: '',
  reason: '',
};

// Shared lowercase statuses supported by UniversityDataContext
const VALID_STATUSES = ['pending', 'approved', 'rejected', 'returned', 'cancelled'];

// Converts any gate pass status string into one of the shared lowercase statuses
function normalizeStatus(status) {
  const lower = String(status || 'pending').trim().toLowerCase();
  return VALID_STATUSES.includes(lower) ? lower : 'pending';
}

// Determines whether a gate pass is Day Out or Night Out for badge display
function getPassTypeLabel(pass) {
  if (pass.passType) return pass.passType;
  if (pass.category === 'Day Out' || pass.category === 'Night Out') {
    return pass.category;
  }

  const departure = pass.departureAt || pass.leavingTime || '';
  const returnTime = pass.returnAt || pass.returnTime || '';
  if (departure && returnTime) {
    const depDate = String(departure).slice(0, 10);
    const retDate = String(returnTime).slice(0, 10);
    if (depDate && retDate && depDate !== retDate) {
      return 'Night Out';
    }
  }
  return 'Day Out';
}

// Maps a gate pass record from shared storage into the fields used by the page
function mapGatePassRecord(pass) {
  const departureAt = pass.departureAt || pass.leavingTime || '';
  const returnAt = pass.returnAt || pass.returnTime || '';

  return {
    id: pass.id,
    reason: pass.reason || pass.description || '',
    remarks: typeof pass.remarks === 'string' ? pass.remarks.trim() : '',
    destination: pass.destination || '',
    departureAt,
    returnAt,
    status: normalizeStatus(pass.status),
    passType: getPassTypeLabel(pass),
    createdAt: pass.createdAt || '',
  };
}

// Formats a date-time string into a clean readable format (e.g. 17 Oct 2026, 07:00 PM)
function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return 'N/A';
  try {
    const date = new Date(dateTimeStr);
    if (isNaN(date.getTime())) return dateTimeStr;
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateTimeStr;
  }
}

// Controlled modal form for creating student gate pass requests
function ApplyGatePassModal({ isOpen, onClose, onSubmit }) {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState({});

  // Reset form fields and clear validation errors whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData(INITIAL_FORM_STATE);
      setErrors({});
    }
  }, [isOpen]);

  // Updates pass type and resets timing errors without losing compatible date/time values
  function handlePassTypeChange(e) {
    const newPassType = e.target.value;

    setFormData((prev) => {
      if (newPassType === 'Day Out') {
        const hasLeaving = prev.leavingTime && prev.leavingTime.includes('T');
        const [datePart, timePart] = hasLeaving ? prev.leavingTime.split('T') : ['', ''];
        return {
          ...prev,
          passType: newPassType,
          dayOutDate: prev.dayOutDate || datePart,
          dayOutLeavingTime: prev.dayOutLeavingTime || (timePart ? timePart.slice(0, 5) : ''),
          dayOutReturnTime: prev.dayOutReturnTime || '19:00',
        };
      }

      const combinedLeaving =
        prev.dayOutDate && prev.dayOutLeavingTime
          ? `${prev.dayOutDate}T${prev.dayOutLeavingTime}`
          : prev.leavingTime;

      return {
        ...prev,
        passType: newPassType,
        leavingTime: combinedLeaving,
        returnTime: '',
      };
    });

    setErrors((prev) => {
      const nextErrors = { ...prev };
      delete nextErrors.passType;
      delete nextErrors.dayOutDate;
      delete nextErrors.dayOutLeavingTime;
      delete nextErrors.dayOutReturnTime;
      delete nextErrors.leavingTime;
      delete nextErrors.returnTime;
      return nextErrors;
    });
  }

  // Updates a controlled form field and clears its validation error
  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
      }));
    }
  }

  // Validates form fields based on the selected Pass Type rules and shared schema constraints
  function validate() {
    const newErrors = {};

    if (!formData.passType) {
      newErrors.passType = 'Please select a pass type.';
    }

    if (formData.passType === 'Day Out') {
      if (!formData.dayOutDate) {
        newErrors.dayOutDate = 'Outing date is required.';
      }
      if (!formData.dayOutLeavingTime) {
        newErrors.dayOutLeavingTime = 'Leaving time is required.';
      }
      if (!formData.dayOutReturnTime) {
        newErrors.dayOutReturnTime = 'Expected return time is required.';
      }

      if (formData.dayOutDate && formData.dayOutLeavingTime && formData.dayOutReturnTime) {
        const departureStr = `${formData.dayOutDate}T${formData.dayOutLeavingTime}`;
        const returnStr = `${formData.dayOutDate}T${formData.dayOutReturnTime}`;
        const departureMs = Date.parse(departureStr);
        const returnMs = Date.parse(returnStr);

        if (Number.isNaN(departureMs)) {
          newErrors.dayOutDate = 'Please enter a valid outing date and leaving time.';
        } else if (departureMs <= Date.now()) {
          newErrors.dayOutLeavingTime = 'Leaving date and time must be in the future.';
        }

        if (Number.isNaN(returnMs)) {
          newErrors.dayOutReturnTime = 'Please enter a valid return time.';
        } else if (!Number.isNaN(departureMs) && returnMs <= departureMs) {
          newErrors.dayOutReturnTime = 'Expected return time must be after leaving time.';
        }
      }
    } else {
      if (!formData.leavingTime) {
        newErrors.leavingTime = 'Leaving date and time is required.';
      } else {
        const leavingMs = Date.parse(formData.leavingTime);
        if (Number.isNaN(leavingMs)) {
          newErrors.leavingTime = 'Please enter a valid leaving date and time.';
        } else if (leavingMs <= Date.now()) {
          newErrors.leavingTime = 'Leaving date and time must be in the future.';
        }
      }

      if (!formData.returnTime) {
        newErrors.returnTime = 'Expected return date and time is required.';
      } else if (formData.leavingTime) {
        const leavingMs = Date.parse(formData.leavingTime);
        const returnMs = Date.parse(formData.returnTime);

        if (Number.isNaN(returnMs) || (!Number.isNaN(leavingMs) && returnMs <= leavingMs)) {
          newErrors.returnTime = 'Expected return date/time must be after leaving date/time.';
        }
      }
    }

    if (!formData.reason.trim()) {
      newErrors.reason = 'Reason / purpose is required.';
    } else if (formData.reason.trim().length < 5) {
      newErrors.reason = 'Reason must be at least 5 characters.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  // Validates inputs and passes departureAt and returnAt values to the parent submit handler
  function handleSubmit(e) {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const finalLeavingTime =
      formData.passType === 'Day Out'
        ? `${formData.dayOutDate}T${formData.dayOutLeavingTime}`
        : formData.leavingTime;

    const finalReturnTime =
      formData.passType === 'Day Out'
        ? `${formData.dayOutDate}T${formData.dayOutReturnTime}`
        : formData.returnTime;

    onSubmit({
      passType: formData.passType,
      leavingTime: finalLeavingTime,
      returnTime: finalReturnTime,
      reason: formData.reason.trim(),
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Apply for Gate Pass"
      size="md"
      className="gate-pass-modal-window"
    >
      <form onSubmit={handleSubmit} className="gate-pass-modal-form" noValidate>
        {/* Pass Type Selection */}
        <div className="form-group gate-pass-form-group">
          <label htmlFor="gatepass-type-select" className="form-label">
            Pass Type <span className="form-required">*</span>
          </label>
          <select
            id="gatepass-type-select"
            name="passType"
            value={formData.passType}
            onChange={handlePassTypeChange}
            className={`gate-pass-form-select ${errors.passType ? 'error' : ''}`}
          >
            <option value="Day Out">Day Out (Same-day outing)</option>
            <option value="Night Out">Night Out (Overnight / Weekend)</option>
          </select>
          {errors.passType && (
            <div className="form-error" role="alert">
              <AlertCircle size={12} />
              <span>{errors.passType}</span>
            </div>
          )}
        </div>

        {/* Conditional Information Box */}
        {formData.passType === 'Day Out' ? (
          <div className="gate-pass-info-box gate-pass-info-day">
            <div className="gate-pass-info-header">
              <Clock size={16} className="gate-pass-info-icon" />
              <span className="gate-pass-info-title">Day Out Pass</span>
            </div>
            <p className="gate-pass-info-text">
              Return time is on the same day (defaults to <strong>7:00 PM</strong>). Select your outing date, leaving time, and expected return time.
            </p>
          </div>
        ) : (
          <div className="gate-pass-info-box gate-pass-info-night">
            <div className="gate-pass-info-header">
              <Calendar size={16} className="gate-pass-info-icon" />
              <span className="gate-pass-info-title">Night Out Pass</span>
            </div>
            <p className="gate-pass-info-text">
              Night Out is for overnight or weekend stays. Please specify both your leaving and expected return date & time.
            </p>
          </div>
        )}

        {/* Timings Section */}
        {formData.passType === 'Day Out' ? (
          /* Day Out: Dedicated Date, Leaving Time, and Return Time */
          <>
            <div className="gate-pass-form-group">
              <FormInput
                id="gatepass-dayout-date"
                name="dayOutDate"
                type="date"
                label="Outing Date"
                value={formData.dayOutDate}
                onChange={handleChange}
                error={errors.dayOutDate}
                required
              />
            </div>

            <div className="gate-pass-form-row">
              <FormInput
                id="gatepass-dayout-leaving-time"
                name="dayOutLeavingTime"
                type="time"
                label="Leaving Time"
                value={formData.dayOutLeavingTime}
                onChange={handleChange}
                error={errors.dayOutLeavingTime}
                required
              />

              <FormInput
                id="gatepass-dayout-return-time"
                name="dayOutReturnTime"
                type="time"
                label="Expected Return Time"
                value={formData.dayOutReturnTime}
                onChange={handleChange}
                error={errors.dayOutReturnTime}
                required
              />
            </div>
          </>
        ) : (
          /* Night Out: Leaving and Expected Return in 2 columns */
          <div className="gate-pass-form-row">
            <FormInput
              id="gatepass-leaving-time"
              name="leavingTime"
              type="datetime-local"
              label="Leaving Date & Time"
              value={formData.leavingTime}
              onChange={handleChange}
              error={errors.leavingTime}
              required
            />

            <FormInput
              id="gatepass-return-time"
              name="returnTime"
              type="datetime-local"
              label="Expected Return Date & Time"
              value={formData.returnTime}
              onChange={handleChange}
              error={errors.returnTime}
              required
            />
          </div>
        )}

        {/* Reason / Purpose (Below Timings Section) */}
        <div className="form-group gate-pass-form-group">
          <label htmlFor="gatepass-reason" className="form-label">
            Reason / Purpose <span className="form-required">*</span>
          </label>
          <textarea
            id="gatepass-reason"
            name="reason"
            rows={3}
            value={formData.reason}
            onChange={handleChange}
            placeholder="Explain the purpose of your outing..."
            className={`gate-pass-form-textarea ${errors.reason ? 'error' : ''}`}
          />
          {errors.reason && (
            <div className="form-error" role="alert">
              <AlertCircle size={12} />
              <span>{errors.reason}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="gate-pass-modal-actions">
          <button
            type="button"
            className="gate-pass-btn-cancel"
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="gate-pass-btn-submit">
            Submit Request
          </button>
        </div>
      </form>
    </Modal>
  );
}

// Displays student gate pass history, summary stats, and the apply/cancel workflows using shared university data
function GatePass() {
  const { user } = useAuth();
  const api = useUniversityData();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Shows a storage recovery error in a toast if the shared data service failed to load
  useEffect(() => {
    if (api && api.error) {
      setToast({
        message: api.error,
        type: 'error',
      });
    }
  }, [api]);

  // Automatically dismisses the toast notification after 4 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Loads and normalizes the logged-in student's gate passes from shared university data
  const gatePasses = useMemo(() => {
    if (!user || !user.id || !api || typeof api.getStudentGatePasses !== 'function') {
      return [];
    }
    const rawPasses = api.getStudentGatePasses(user.id);
    const mapped = rawPasses.map(mapGatePassRecord);
    return mapped.reverse();
  }, [api, user]);

  // Calculates summary counts for the top statistics cards using lowercase shared statuses
  const stats = useMemo(() => {
    return {
      total: gatePasses.length,
      pending: gatePasses.filter((p) => p.status === 'pending').length,
      approved: gatePasses.filter((p) => p.status === 'approved').length,
      rejected: gatePasses.filter((p) => p.status === 'rejected').length,
    };
  }, [gatePasses]);

  // Opens the Apply Gate Pass modal
  function handleOpenModal() {
    setIsModalOpen(true);
  }

  // Closes the Apply Gate Pass modal
  function handleCloseModal() {
    setIsModalOpen(false);
  }

  // Dismisses the active toast notification
  function handleDismissToast() {
    setToast(null);
  }

  // Submits a new gate pass to shared data and shows success or error feedback
  function handleFormSubmit(formData) {
    if (!api || typeof api.createGatePass !== 'function') {
      setToast({
        message: (api && api.error) || 'Gate pass service is currently unavailable.',
        type: 'error',
      });
      return;
    }

    const result = api.createGatePass({
      reason: formData.reason,
      destination: '',
      departureAt: formData.leavingTime,
      returnAt: formData.returnTime,
      category: formData.passType,
    });

    if (result && result.success) {
      setIsModalOpen(false);
      setToast({
        message: `Your ${formData.passType} gate pass request has been submitted and is awaiting warden review.`,
        type: 'success',
      });
    } else {
      setToast({
        message: (result && result.error) || 'Failed to submit gate pass request.',
        type: 'error',
      });
    }
  }

  // Cancels a pending gate pass after confirmation and displays the mutation result
  function handleCancelPass(id) {
    const isConfirmed = window.confirm(
      'Are you sure you want to cancel this pending gate pass request?'
    );

    if (!isConfirmed) {
      return;
    }

    if (!api || typeof api.cancelGatePass !== 'function') {
      setToast({
        message: (api && api.error) || 'Gate pass service is currently unavailable.',
        type: 'error',
      });
      return;
    }

    const result = api.cancelGatePass(id);
    if (result && result.success) {
      setToast({
        message: 'Gate pass request cancelled successfully.',
        type: 'info',
      });
    } else {
      setToast({
        message: (result && result.error) || 'Failed to cancel gate pass request.',
        type: 'error',
      });
    }
  }

  // Returns badge label, CSS class, and icon for each shared lowercase gate pass status
  function getStatusBadge(status) {
    switch (status) {
      case 'approved':
        return {
          label: 'Approved',
          className: 'gate-pass-status-approved',
          icon: <CheckCircle2 size={13} />,
        };
      case 'rejected':
        return {
          label: 'Rejected',
          className: 'gate-pass-status-rejected',
          icon: <XCircle size={13} />,
        };
      case 'returned':
        return {
          label: 'Returned',
          className: 'gate-pass-status-returned',
          icon: <CheckCircle2 size={13} />,
        };
      case 'cancelled':
        return {
          label: 'Cancelled',
          className: 'gate-pass-status-cancelled',
          icon: <XCircle size={13} />,
        };
      case 'pending':
      default:
        return {
          label: 'Pending',
          className: 'gate-pass-status-pending',
          icon: <AlertCircle size={13} />,
        };
    }
  }

  return (
    <div className="gate-pass-page">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleDismissToast}
        />
      )}

      {/* Apply Gate Pass Modal */}
      <ApplyGatePassModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleFormSubmit}
      />

      {/* ── Page Header ── */}
      <div className="gate-pass-header">
        <div className="gate-pass-header-left">
          <div className="gate-pass-header-icon-box">
            <Ticket size={28} className="gate-pass-header-icon" />
          </div>
          <div className="gate-pass-header-text">
            <h1 className="gate-pass-title">Gate Pass Management</h1>
            <p className="gate-pass-subtitle">
              Apply for an outing and track your gate pass requests.
            </p>
          </div>
        </div>

        {/* Apply Gate Pass Button */}
        <button
          type="button"
          className="gate-pass-apply-btn"
          onClick={handleOpenModal}
        >
          <Plus size={18} />
          Apply Gate Pass
        </button>
      </div>

      {/* ── Dynamic Statistics Cards Grid ── */}
      <div className="gate-pass-stats-grid">
        <HostelStatCard
          title="Total Passes"
          value={stats.total}
          description="Logged outing requests"
        />
        <HostelStatCard
          title="Pending"
          value={stats.pending}
          description="Awaiting warden review"
        />
        <HostelStatCard
          title="Approved"
          value={stats.approved}
          description="Approved gate passes"
        />
        <HostelStatCard
          title="Rejected"
          value={stats.rejected}
          description="Declined applications"
        />
      </div>

      {/* ── Gate Pass History Section ── */}
      <div className="gate-pass-section">
        <div className="gate-pass-section-header">
          <div>
            <h2 className="gate-pass-section-title">Gate Pass History</h2>
            <p className="gate-pass-section-subtitle">
              Recent outing applications and warden approval statuses.
            </p>
          </div>
          <span className="gate-pass-badge-count">
            Showing {gatePasses.length} Outing Requests
          </span>
        </div>

        {/* Gate Pass Cards List or Empty State */}
        {gatePasses.length > 0 ? (
          <div className="gate-pass-list">
            {gatePasses.map((pass) => {
              const statusInfo = getStatusBadge(pass.status);
              const isNightOut = pass.passType === 'Night Out';

              return (
                <div key={pass.id} className="gate-pass-card">
                  {/* Card Header: Type Pill & Status Badge */}
                  <div className="gate-pass-card-header">
                    <span className={`gate-pass-type-pill ${isNightOut ? 'night-out' : 'day-out'}`}>
                      {pass.passType}
                    </span>

                    <span className={`gate-pass-status-badge ${statusInfo.className}`}>
                      {statusInfo.icon}
                      {statusInfo.label}
                    </span>
                  </div>

                  {/* Card Body: Reason / Purpose (Destination completely removed) */}
                  <div className="gate-pass-card-body">
                    <div className="gate-pass-reason-wrapper">
                      <span className="gate-pass-reason-label">Purpose / Reason</span>
                      <p className="gate-pass-reason">{pass.reason}</p>
                    </div>
                    {pass.remarks && (
                      <div className="gate-pass-reason-wrapper">
                        <span className="gate-pass-reason-label">Warden Remarks</span>
                        <p className="gate-pass-reason">{pass.remarks}</p>
                      </div>
                    )}
                  </div>

                  {/* Timing Details Grid */}
                  <div className="gate-pass-timings">
                    <div className="gate-pass-time-col">
                      <span className="gate-pass-time-label">
                        <Clock size={12} /> Leaving
                      </span>
                      <span className="gate-pass-time-value">{formatDateTime(pass.departureAt)}</span>
                    </div>

                    <div className="gate-pass-time-col">
                      <span className="gate-pass-time-label">
                        <Calendar size={12} /> Expected Return
                      </span>
                      <span className="gate-pass-time-value">{formatDateTime(pass.returnAt)}</span>
                    </div>
                  </div>

                  {/* Cancel Action: Visible ONLY for pending requests */}
                  {pass.status === 'pending' && (
                    <div className="gate-pass-card-footer">
                      <button
                        type="button"
                        className="gate-pass-cancel-btn"
                        onClick={() => handleCancelPass(pass.id)}
                        title="Cancel this pending gate pass request"
                      >
                        <Trash2 size={13} />
                        Cancel Request
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gate-pass-empty-state">
            <Ticket size={40} className="gate-pass-empty-icon" />
            <h3 className="gate-pass-empty-title">No Gate Passes Found</h3>
            <p className="gate-pass-empty-text">
              You have not submitted any gate pass requests yet. Click below to apply for an outing.
            </p>
            <button
              type="button"
              className="gate-pass-apply-btn"
              onClick={handleOpenModal}
            >
              <Plus size={16} />
              Apply Gate Pass
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default GatePass;
