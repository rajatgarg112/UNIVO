import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenComplaintModal from '../components/WardenComplaintModal';
import '../warden.css';
import './Complaints.css';

const ALLOWED_NEXT_STATUS = {
  open: 'in_progress',
  in_progress: 'resolved',
  resolved: 'closed',
};

const WORKFLOW_ORDER = {
  open: 0,
  in_progress: 1,
  resolved: 2,
  closed: 3,
};

function getTimeMs(value) {
  const ms = Date.parse(value || '');
  return Number.isNaN(ms) ? 0 : ms;
}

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
 * Warden Complaints Management page.
 * Reads Alpha Hostel complaints via api.getHostelComplaints() and applies
 * strict single-step workflow updates via api.updateComplaintStatus().
 */
export default function Complaints() {
  const { user } = useAuth();
  const api = useUniversityData();

  const handleRetry = () => {
    window.dispatchEvent(new Event('storage'));
  };

  if (!api) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="loading"
          title="Loading Hostel Complaints"
          description="Fetching Alpha Hostel complaint records from shared university storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load shared complaint data"
          description={api.error}
          action={(
            <button type="button" className="warden-btn warden-btn-primary" onClick={handleRetry}>
              <RefreshCw size={14} />
              Retry
            </button>
          )}
        />
      </div>
    );
  }

  const requiredMethods = [
    'getHostelComplaints',
    'updateComplaintStatus',
    'getResidents',
    'getRooms',
    'getHostelBlocks',
  ];
  const missingApis = requiredMethods.filter((method) => typeof api[method] !== 'function');
  if (missingApis.length > 0) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Required shared APIs are unavailable"
          description={`Missing UniversityDataContext method(s): ${missingApis.join(', ')}.`}
          action={(
            <button type="button" className="warden-btn warden-btn-primary" onClick={handleRetry}>
              <RefreshCw size={14} />
              Retry
            </button>
          )}
        />
      </div>
    );
  }

  if (user?.role !== 'warden' || user?.id !== 'WAR001') {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="empty"
          title="No hostel jurisdiction assigned"
          description="Complaints management is restricted to the Alpha Hostel Warden account (WAR001)."
        />
      </div>
    );
  }

  const blocks = api.getHostelBlocks();
  const assignedBlock =
    blocks.find((block) => block.id === 'alpha') || { id: 'alpha', name: 'Alpha Hostel' };

  const rawComplaints = api.getHostelComplaints();
  const scopedComplaints = rawComplaints.filter(
    (complaint) => complaint.hostelId === assignedBlock.id,
  );
  const residents = api.getResidents();
  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);

  return (
    <ComplaintsContent
      api={api}
      assignedBlock={assignedBlock}
      complaints={scopedComplaints}
      residents={residents}
      rooms={rooms}
      onRefresh={handleRetry}
    />
  );
}

function ComplaintsContent({
  api,
  assignedBlock,
  complaints,
  residents,
  rooms,
  onRefresh,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');

  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [modalError, setModalError] = useState('');
  const [verificationWarning, setVerificationWarning] = useState('');
  const [reconciliationNotice, setReconciliationNotice] = useState('');
  const [pendingVerification, setPendingVerification] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [toast, setToast] = useState(null);

  const submissionLockRef = useRef(false);
  const reconcileLockRef = useRef(false);
  const submittedTransitionRef = useRef(null);

  useEffect(() => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    submittedTransitionRef.current = null;
  }, [selectedComplaintId]);

  const residentMap = useMemo(
    () => new Map(residents.map((resident) => [resident.id, resident])),
    [residents],
  );
  const roomMap = useMemo(
    () => new Map(rooms.map((room) => [room.id, room])),
    [rooms],
  );

  const enrichedComplaints = useMemo(() => {
    return complaints.map((complaint) => ({
      complaint,
      resident: residentMap.get(complaint.studentId) || null,
      room: roomMap.get(complaint.roomId) || null,
    }));
  }, [complaints, residentMap, roomMap]);

  const stats = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let resolvedOrClosed = 0;

    complaints.forEach((complaint) => {
      const normalized = String(complaint.status || '').toLowerCase();
      if (normalized === 'open') {
        open += 1;
      } else if (normalized === 'in_progress') {
        inProgress += 1;
      } else if (normalized === 'resolved' || normalized === 'closed') {
        resolvedOrClosed += 1;
      }
    });

    return {
      total: complaints.length,
      open,
      inProgress,
      resolvedOrClosed,
    };
  }, [complaints]);

  const categoryOptions = useMemo(() => {
    const categories = new Set();
    complaints.forEach((complaint) => {
      const category = String(complaint.category || '').trim();
      if (category) {
        categories.add(category);
      }
    });
    return [...categories].sort((a, b) => a.localeCompare(b));
  }, [complaints]);

  useEffect(() => {
    if (categoryFilter !== 'All' && !categoryOptions.includes(categoryFilter)) {
      setCategoryFilter('All');
    }
  }, [categoryFilter, categoryOptions]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = enrichedComplaints.filter(({ complaint, resident, room }) => {
      const normalizedStatus = String(complaint.status || '').toLowerCase();
      if (statusFilter !== 'All' && normalizedStatus !== statusFilter) {
        return false;
      }

      if (categoryFilter !== 'All') {
        const category = String(complaint.category || '').trim();
        if (category !== categoryFilter) {
          return false;
        }
      }

      if (!query) return true;

      const fields = [
        complaint.title,
        complaint.description,
        complaint.category,
        complaint.id,
        resident?.name,
        resident?.rollNo,
        complaint.studentId,
        room?.roomNumber,
        complaint.roomId,
      ];
      return fields.some((field) => String(field || '').toLowerCase().includes(query));
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return (
          getTimeMs(a.complaint.createdAt || a.complaint.updatedAt) -
          getTimeMs(b.complaint.createdAt || b.complaint.updatedAt)
        );
      }
      if (sortBy === 'status') {
        const orderA = WORKFLOW_ORDER[String(a.complaint.status || '').toLowerCase()] ?? 99;
        const orderB = WORKFLOW_ORDER[String(b.complaint.status || '').toLowerCase()] ?? 99;
        if (orderA !== orderB) {
          return orderA - orderB;
        }
      }
      return (
        getTimeMs(b.complaint.updatedAt || b.complaint.createdAt) -
        getTimeMs(a.complaint.updatedAt || a.complaint.createdAt)
      );
    });
  }, [enrichedComplaints, searchQuery, statusFilter, categoryFilter, sortBy]);

  const activeModalEntry = useMemo(() => {
    if (!selectedComplaintId) return null;
    return (
      enrichedComplaints.find((entry) => entry.complaint.id === selectedComplaintId) ||
      selectedSnapshot
    );
  }, [selectedComplaintId, enrichedComplaints, selectedSnapshot]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'All' ||
    categoryFilter !== 'All' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setCategoryFilter('All');
    setSortBy('newest');
  };

  const handleOpenModal = (entry) => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    submittedTransitionRef.current = null;
    setSelectedComplaintId(entry.complaint.id);
    setSelectedSnapshot(entry);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingVerification(null);
    setIsReconciling(false);
  };

  const handleCloseModal = () => {
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      isSubmitting ||
      isReconciling
    ) {
      return;
    }
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    submittedTransitionRef.current = null;
    setSelectedComplaintId(null);
    setSelectedSnapshot(null);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingVerification(null);
  };

  const handleReconcileStatus = () => {
    if (
      reconcileLockRef.current ||
      submissionLockRef.current ||
      isReconciling ||
      isSubmitting ||
      !pendingVerification
    ) {
      return;
    }

    reconcileLockRef.current = true;
    setIsReconciling(true);
    setModalError('');
    setReconciliationNotice('');

    try {
      onRefresh();

      if (api.error) {
        throw new Error(api.error);
      }

      const refreshedComplaints = api.getHostelComplaints();
      const refreshedRecord = refreshedComplaints.find(
        (item) => item.id === pendingVerification.complaintId && item.hostelId === assignedBlock.id,
      );

      if (refreshedRecord && refreshedRecord.status === pendingVerification.expectedStatus) {
        setSelectedSnapshot({
          complaint: refreshedRecord,
          resident: residentMap.get(refreshedRecord.studentId) || null,
          room: roomMap.get(refreshedRecord.roomId) || null,
        });

        const reconciledMsg =
          `Reconciliation confirmed: Complaint ${refreshedRecord.id} is now in ` +
          `"${formatStatusLabel(refreshedRecord.status)}" status.`;
        setVerificationWarning('');
        setPendingVerification(null);
        setReconciliationNotice(reconciledMsg);
        setStatusBanner({
          type: 'success',
          title: 'Complaint Status Reconciled',
          message: reconciledMsg,
        });
        setToast({ message: reconciledMsg, type: 'success' });
        return;
      }

      const currentStatusText = refreshedRecord
        ? `"${formatStatusLabel(refreshedRecord.status)}"`
        : 'not found in Alpha Hostel complaints';
      const retainWarningMsg =
        `Queue refreshed, and complaint ${pendingVerification.complaintId} is currently ${currentStatusText} ` +
        `(expected "${formatStatusLabel(pendingVerification.expectedStatus)}"). No automatic retry was attempted.`;

      setVerificationWarning(retainWarningMsg);
      setStatusBanner({
        type: 'warning',
        title: 'Status Verification Incomplete',
        message: retainWarningMsg,
      });
      setToast({ message: retainWarningMsg, type: 'warning' });
    } catch (err) {
      const errorMsg = err?.message || 'Unable to refresh Alpha Hostel complaints.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Complaint Reconciliation Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      reconcileLockRef.current = false;
      setIsReconciling(false);
    }
  };

  const handleStatusTransition = (complaint, nextStatus, remarks) => {
    const transitionKey = `${complaint.id}:${nextStatus}`;
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      submittedTransitionRef.current === transitionKey ||
      isSubmitting ||
      isReconciling ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }

    const expectedNext = ALLOWED_NEXT_STATUS[String(complaint.status || '').toLowerCase()];
    if (expectedNext !== nextStatus) {
      const invalidMsg = `Invalid complaint transition from "${complaint.status || 'unknown'}" to "${nextStatus}".`;
      setModalError(invalidMsg);
      setToast({ message: invalidMsg, type: 'error' });
      return;
    }

    submissionLockRef.current = true;
    setIsSubmitting(true);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingVerification(null);

    try {
      const result = api.updateComplaintStatus(complaint.id, nextStatus, remarks);

      if (!result?.success) {
        const errorMsg = result?.error || 'Failed to update complaint status.';
        setModalError(errorMsg);
        setStatusBanner({
          type: 'error',
          title: 'Complaint Update Failed',
          message: errorMsg,
        });
        setToast({ message: errorMsg, type: 'error' });
        return;
      }

      submittedTransitionRef.current = transitionKey;

      // Refresh provider data and re-verify updated state from shared storage
      onRefresh();

      const responseIdMatches = result.data?.id === complaint.id;
      const responseStatusMatches = result.data?.status === nextStatus;
      const refreshedComplaints = api.getHostelComplaints();
      const refreshedRecord = refreshedComplaints.find(
        (item) => item.id === complaint.id && item.hostelId === assignedBlock.id,
      );
      const refreshedStatusMatches = refreshedRecord?.status === nextStatus;

      const fullyVerified =
        responseIdMatches && responseStatusMatches && refreshedStatusMatches;

      if (!fullyVerified) {
        const reasons = [];
        if (!responseIdMatches) {
          reasons.push('the returned complaint ID did not match the selected record');
        }
        if (!responseStatusMatches) {
          reasons.push(`the returned status did not match "${formatStatusLabel(nextStatus)}"`);
        }
        if (!refreshedStatusMatches) {
          reasons.push('the refreshed Alpha Hostel complaints list did not reflect the new status');
        }

        const warningMsg =
          `The complaint update API returned success, but verification could not be completed because ${reasons.join(', ')}. ` +
          'Use Refresh / Reconcile to verify the stored state without retrying the mutation.';

        setPendingVerification({
          complaintId: complaint.id,
          expectedStatus: nextStatus,
          previousStatus: complaint.status,
        });
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      const successMsg =
        `Complaint "${complaint.title || complaint.id}" moved to ` +
        `${formatStatusLabel(nextStatus)} with remarks: "${remarks}".`;

      setSelectedComplaintId(null);
      setSelectedSnapshot(null);
      setPendingVerification(null);
      setStatusBanner({
        type: 'success',
        title: `Complaint Marked ${formatStatusLabel(nextStatus)}`,
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const errorMsg = err?.message || 'Unexpected error while updating complaint status.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Complaint Update Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      submissionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRowKeyDown = (event, entry) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleOpenModal(entry);
    }
  };

  return (
    <div className="warden-page">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <MessageSquare size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Complaints Management</h1>
            <p className="warden-page-subtitle">
              Track, progress, and resolve hostel maintenance complaints for {assignedBlock.name}.
            </p>
          </div>
        </div>
        <div className="warden-header-meta">
          <Badge variant="purple" dot>
            <Building2 size={12} style={{ marginRight: 6 }} />
            {assignedBlock.name} ({assignedBlock.id})
          </Badge>
          <button type="button" className="warden-btn" onClick={onRefresh}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </header>

      <section className="warden-stats-grid" aria-label="Hostel complaints summary">
        <WardenStatCard
          title="Total Complaints"
          value={stats.total}
          description={`Returned by api.getHostelComplaints() for ${assignedBlock.name}`}
          icon={MessageSquare}
          tone="info"
        />
        <WardenStatCard
          title="Open"
          value={stats.open}
          description="Awaiting initial inspection & progress"
          icon={AlertCircle}
          tone={stats.open > 0 ? 'default' : 'success'}
        />
        <WardenStatCard
          title="In Progress"
          value={stats.inProgress}
          description="Currently being addressed"
          icon={Wrench}
          tone={stats.inProgress > 0 ? 'warning' : 'default'}
        />
        <WardenStatCard
          title="Resolved & Closed"
          value={stats.resolvedOrClosed}
          description="Completed or archived complaints"
          icon={CheckCircle2}
          tone="success"
        />
      </section>

      <div className="warden-cmp-info-note" role="note">
        <Info size={16} />
        <span>
          Status workflow strictly follows <strong>Open → In Progress → Resolved → Closed</strong> via{' '}
          <code>api.updateComplaintStatus()</code>. If Student Portal shared-data migration/cutover
          for complaints is still pending, read review remains available while status updates wait on
          coordinated Student cutover.
        </span>
      </div>

      {statusBanner && (
        <div
          className={`warden-cmp-banner tone-${statusBanner.type}`}
          role={statusBanner.type === 'error' || statusBanner.type === 'warning' ? 'alert' : 'status'}
        >
          <div className="warden-cmp-banner-body">
            {statusBanner.type === 'error' ? (
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : statusBanner.type === 'warning' ? (
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <h2 className="warden-cmp-banner-title">{statusBanner.title}</h2>
              <p className="warden-cmp-banner-desc">{statusBanner.message}</p>
            </div>
          </div>
          <button
            type="button"
            className="warden-cmp-banner-dismiss"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="warden-card" aria-labelledby="warden-cmp-list-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="warden-cmp-list-heading" className="warden-card-title">
              <MessageSquare size={18} />
              Alpha Hostel Complaints ({filteredAndSorted.length}
              {filteredAndSorted.length !== complaints.length ? ` of ${complaints.length}` : ''})
            </h2>
            <p className="warden-card-subtitle">
              Click any complaint record to inspect full details or advance its workflow status.
            </p>
          </div>
        </div>

        <div className="warden-cmp-toolbar">
          <div className="warden-cmp-controls">
            <div className="warden-cmp-search">
              <span className="warden-search-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="text"
                className="warden-input"
                placeholder="Search title, category, ID, student, or room..."
                aria-label="Search Alpha Hostel complaints"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear complaints search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              className="warden-select"
              aria-label="Filter complaints by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>

            {categoryOptions.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter complaints by category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="All">All Categories</option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            )}

            <div className="warden-cmp-sort-wrap">
              <label htmlFor="warden-cmp-sort" className="warden-cmp-sort-label">
                <ArrowUpDown size={14} />
                Sort:
              </label>
              <select
                id="warden-cmp-sort"
                className="warden-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="status">Status Workflow Order</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="warden-btn" onClick={resetFilters}>
              <RotateCcw size={14} />
              Reset
            </button>
          )}
        </div>

        {complaints.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No shared Alpha Hostel complaints available"
            description={`api.getHostelComplaints() returned 0 records for ${assignedBlock.name}. No complaints have been recorded in shared storage yet, or Student Portal complaint migration and coordinated cutover (uv_shared_cutover.complaints) may still be pending.`}
            action={(
              <button type="button" className="warden-btn" onClick={onRefresh}>
                <RefreshCw size={14} />
                Refresh Queue
              </button>
            )}
          />
        ) : filteredAndSorted.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No complaints match your filters"
            description="Try adjusting your search query, status filter, or category filter."
            action={(
              <button type="button" className="warden-btn" onClick={resetFilters}>
                <RotateCcw size={14} />
                Reset Filters
              </button>
            )}
          />
        ) : (
          <div className="warden-cmp-table-wrap">
            <table className="warden-table">
              <thead>
                <tr>
                  <th>Complaint</th>
                  <th>Category</th>
                  <th>Student</th>
                  <th>Room</th>
                  <th>Status</th>
                  <th>Created / Updated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((entry) => {
                  const { complaint, resident, room } = entry;
                  const isClosed = String(complaint.status || '').toLowerCase() === 'closed';
                  return (
                    <tr
                      key={complaint.id}
                      className="warden-table-row-clickable"
                      tabIndex={0}
                      onClick={() => handleOpenModal(entry)}
                      onKeyDown={(event) => handleRowKeyDown(event, entry)}
                    >
                      <td className="warden-cmp-title-cell">
                        <span className="warden-cmp-title-text">
                          {complaint.title || 'Hostel Complaint'}
                        </span>
                        {complaint.description && (
                          <span className="warden-cmp-desc-preview">{complaint.description}</span>
                        )}
                        <div className="warden-cmp-badges-inline">
                          <span className="warden-cmp-sub" style={{ marginTop: 0 }}>
                            {complaint.id}
                          </span>
                          {complaint.priority && (
                            <Badge variant="default" size="sm">
                              {complaint.priority}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td>{complaint.category || 'Uncategorized'}</td>
                      <td>
                        <strong>{resident?.name || complaint.studentId || 'Unavailable'}</strong>
                        {resident?.name && (
                          <span className="warden-cmp-sub">
                            {[complaint.studentId, resident.rollNo].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </td>
                      <td>
                        <Badge variant="info" size="sm">
                          {room?.roomNumber
                            ? `Room ${room.roomNumber}`
                            : complaint.roomId || 'Unavailable'}
                        </Badge>
                      </td>
                      <td>
                        <Badge variant={getStatusVariant(complaint.status)} size="sm" dot>
                          {formatStatusLabel(complaint.status)}
                        </Badge>
                      </td>
                      <td>
                        <span className="warden-cmp-title-text" style={{ fontSize: 12.5 }}>
                          {formatDateTime(complaint.createdAt)}
                        </span>
                        <span className="warden-cmp-sub">
                          <Clock
                            size={11}
                            style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }}
                          />
                          Updated: {formatDateTime(complaint.updatedAt || complaint.createdAt)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="warden-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleOpenModal(entry);
                          }}
                        >
                          <Eye size={14} />
                          {isClosed ? 'View' : 'Manage'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WardenComplaintModal
        isOpen={Boolean(activeModalEntry)}
        onClose={handleCloseModal}
        complaintEntry={activeModalEntry}
        onStatusTransition={handleStatusTransition}
        onRefreshData={handleReconcileStatus}
        isSubmitting={isSubmitting}
        isReconciling={isReconciling}
        submitError={modalError}
        verificationWarning={verificationWarning}
        reconciliationNotice={reconciliationNotice}
      />
    </div>
  );
}
