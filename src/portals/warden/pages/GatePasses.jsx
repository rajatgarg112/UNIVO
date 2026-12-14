import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  DoorOpen,
  Eye,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenGatePassModal from '../components/WardenGatePassModal';
import '../warden.css';
import './GatePasses.css';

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

function getTimeMs(value) {
  const ms = Date.parse(value || '');
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Warden Gate Pass Management page.
 * Lists pending Alpha Hostel requests from api.getPendingGatePasses()
 * and executes approval/rejection decisions via api.updateGatePassStatus().
 */
export default function GatePasses() {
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
          title="Loading Gate Pass Requests"
          description="Fetching pending Alpha Hostel gate pass requests from shared storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load shared gate pass data"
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
    'getPendingGatePasses',
    'getResidents',
    'getRooms',
    'updateGatePassStatus',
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

  const blocks = typeof api.getHostelBlocks === 'function' ? api.getHostelBlocks() : [];
  const assignedBlock =
    (user?.id === 'WAR001'
      ? blocks.find((block) => block.id === 'alpha')
      : blocks[0]) || { id: 'alpha', name: 'Alpha Hostel' };

  const pendingPasses = api.getPendingGatePasses();
  const residents = api.getResidents();
  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);

  return (
    <GatePassesContent
      api={api}
      assignedBlock={assignedBlock}
      pendingPasses={pendingPasses}
      residents={residents}
      rooms={rooms}
      onRefresh={handleRetry}
    />
  );
}

function GatePassesContent({
  api,
  assignedBlock,
  pendingPasses,
  residents,
  rooms,
  onRefresh,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');

  const [selectedEntry, setSelectedEntry] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [modalError, setModalError] = useState('');
  const [verificationWarning, setVerificationWarning] = useState('');
  const [reconciliationNotice, setReconciliationNotice] = useState('');
  const [verifiedDecision, setVerifiedDecision] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [toast, setToast] = useState(null);

  const submissionLockRef = useRef(false);
  const submittedPassRef = useRef(null);
  const selectedPassId = selectedEntry?.pass?.id || null;

  useEffect(() => {
    submissionLockRef.current = false;
    submittedPassRef.current = null;
  }, [selectedPassId]);

  const residentMap = useMemo(
    () => new Map(residents.map((resident) => [resident.id, resident])),
    [residents],
  );
  const roomMap = useMemo(
    () => new Map(rooms.map((room) => [room.id, room])),
    [rooms],
  );

  const enrichedPasses = useMemo(() => {
    return pendingPasses.map((pass) => ({
      pass,
      resident: residentMap.get(pass.studentId) || null,
      room: roomMap.get(pass.roomId) || null,
    }));
  }, [pendingPasses, residentMap, roomMap]);

  const matchedResidentsCount = useMemo(
    () => enrichedPasses.filter((entry) => Boolean(entry.resident)).length,
    [enrichedPasses],
  );

  const roomOptions = useMemo(() => {
    const map = new Map();
    rooms.forEach((room) => {
      map.set(room.id, room.roomNumber ? `Room ${room.roomNumber}` : room.id);
    });
    pendingPasses.forEach((pass) => {
      if (pass.roomId && !map.has(pass.roomId)) {
        map.set(pass.roomId, pass.roomId);
      }
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [rooms, pendingPasses]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = enrichedPasses.filter(({ pass, resident, room }) => {
      if (roomFilter !== 'All' && pass.roomId !== roomFilter) {
        return false;
      }

      if (!query) return true;

      const fields = [
        resident?.name,
        resident?.rollNo,
        pass.studentId,
        pass.destination,
        pass.reason,
        pass.title,
        room?.roomNumber,
        pass.roomId,
      ];
      return fields.some((field) => String(field || '').toLowerCase().includes(query));
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'departure-asc') {
        return getTimeMs(a.pass.departureAt) - getTimeMs(b.pass.departureAt);
      }
      return (
        getTimeMs(b.pass.createdAt || b.pass.updatedAt) -
        getTimeMs(a.pass.createdAt || a.pass.updatedAt)
      );
    });
  }, [enrichedPasses, searchQuery, roomFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || roomFilter !== 'All' || sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setRoomFilter('All');
    setSortBy('newest');
  };

  const handleOpenReview = (entry) => {
    submissionLockRef.current = false;
    submittedPassRef.current = null;
    setSelectedEntry(entry);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setVerifiedDecision(null);
    setIsReconciling(false);
  };

  const handleCloseModal = () => {
    if (submissionLockRef.current || isSubmitting || isReconciling) return;
    submissionLockRef.current = false;
    submittedPassRef.current = null;
    setSelectedEntry(null);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setVerifiedDecision(null);
  };

  const handleReconcileQueue = () => {
    if (!selectedEntry?.pass?.id || isReconciling || submissionLockRef.current) return;

    setIsReconciling(true);
    setModalError('');
    setReconciliationNotice('');

    try {
      onRefresh();

      if (api.error) {
        throw new Error(api.error);
      }

      const currentPending = api.getPendingGatePasses();
      const stillPending = currentPending.some((item) => item.id === selectedEntry.pass.id);

      if (stillPending) {
        const stillPendingMsg =
          `Queue refreshed, and gate pass request ${selectedEntry.pass.id} is still present in the pending queue. ` +
          'No automatic retry was attempted.';
        setVerificationWarning(stillPendingMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Request Still Pending',
          message: stillPendingMsg,
        });
        setToast({ message: stillPendingMsg, type: 'warning' });
        return;
      }

      const hasVerifiedDecisionStatus =
        verifiedDecision?.passId === selectedEntry.pass.id &&
        (verifiedDecision?.status === 'approved' || verifiedDecision?.status === 'rejected');

      const reconciledMsg = hasVerifiedDecisionStatus
        ? `Queue reconciled: Request ${selectedEntry.pass.id} is no longer in the pending queue (verified API status: ${verifiedDecision.status}).`
        : `Queue reconciled: Request ${selectedEntry.pass.id} is no longer in the pending queue. Its final decision status could not be verified from the earlier response.`;

      setVerificationWarning('');
      setReconciliationNotice(reconciledMsg);
      setStatusBanner({
        type: 'success',
        title: 'Queue Reconciled',
        message: reconciledMsg,
      });
      setToast({ message: reconciledMsg, type: 'success' });
    } catch (err) {
      const errorMsg = err?.message || 'Failed to refresh the pending gate pass queue.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Queue Refresh Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      setIsReconciling(false);
    }
  };

  const handleDecision = (pass, status, remarks) => {
    if (
      submissionLockRef.current ||
      submittedPassRef.current === pass.id ||
      isSubmitting ||
      isReconciling ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }

    submissionLockRef.current = true;
    setIsSubmitting(true);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setVerifiedDecision(null);

    try {
      const result = api.updateGatePassStatus(pass.id, status, remarks);

      if (!result?.success) {
        const errorMsg = result?.error || 'Failed to update gate pass status.';
        setModalError(errorMsg);
        setStatusBanner({
          type: 'error',
          title: 'Gate Pass Update Failed',
          message: errorMsg,
        });
        setToast({ message: errorMsg, type: 'error' });
        return;
      }

      submittedPassRef.current = pass.id;

      // Trigger provider refresh using the existing storage event mechanism
      onRefresh();

      // Verify returned pass ID, returned status, and absence from refreshed pending queue
      const responseIdMatches = result.data?.id === pass.id;
      const responseStatusMatches = result.data?.status === status;
      const currentPending = api.getPendingGatePasses();
      const stillPending = currentPending.some((item) => item.id === pass.id);
      const statusVerified = responseIdMatches && responseStatusMatches && !stillPending;

      if (responseIdMatches && responseStatusMatches) {
        setVerifiedDecision({ passId: pass.id, status });
      }

      if (!statusVerified) {
        const mismatchReasons = [];
        if (!responseIdMatches) {
          mismatchReasons.push('the returned pass ID did not match the selected request');
        }
        if (!responseStatusMatches) {
          mismatchReasons.push(`the returned status did not match "${status}"`);
        }
        if (stillPending) {
          mismatchReasons.push('the request was still found in the pending queue');
        }

        const warningMsg =
          `The gate pass decision API returned success, but verification could not be completed because ${mismatchReasons.join(', ')}. ` +
          'Refresh the queue to reconcile without retrying the submission.';
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      const actionLabel = status === 'approved' ? 'approved' : 'rejected';
      const studentLabel = selectedEntry?.resident?.name || pass.studentId;
      const successMsg = `Gate pass for ${studentLabel} has been ${actionLabel} with remarks: "${remarks}".`;

      setSelectedEntry(null);
      setVerifiedDecision(null);
      setStatusBanner({
        type: 'success',
        title: `Gate Pass ${status === 'approved' ? 'Approved' : 'Rejected'}`,
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const errorMsg = err?.message || 'Unexpected error while updating gate pass status.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Gate Pass Update Failed',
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
      handleOpenReview(entry);
    }
  };

  return (
    <div className="warden-page">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <Ticket size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Gate Pass Management</h1>
            <p className="warden-page-subtitle">
              Review, approve, or reject pending outing requests for {assignedBlock.name}.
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

      <section className="warden-gp-stats-grid" aria-label="Gate pass queue summary">
        <WardenStatCard
          title="Pending Requests"
          value={pendingPasses.length}
          description="Returned by api.getPendingGatePasses()"
          icon={Ticket}
          tone={pendingPasses.length > 0 ? 'warning' : 'default'}
        />
        <WardenStatCard
          title="Matched Residents"
          value={matchedResidentsCount}
          description={`${residents.length} Alpha resident${residents.length === 1 ? '' : 's'} resolved`}
          icon={Users}
          tone={matchedResidentsCount > 0 ? 'success' : 'default'}
        />
        <WardenStatCard
          title="Alpha Hostel Rooms"
          value={rooms.length}
          description={`Rooms registered in ${assignedBlock.name}`}
          icon={DoorOpen}
          tone="info"
        />
      </section>

      <div className="warden-gp-info-note" role="note">
        <Info size={16} />
        <span>
          This queue displays pending {assignedBlock.name} gate passes exposed by{' '}
          <code>api.getPendingGatePasses()</code>. Approved or rejected passes leave the pending
          queue once decided (a shared Warden gate-pass history API is not yet available).
        </span>
      </div>

      {statusBanner && (
        <div
          className={`warden-gp-banner tone-${statusBanner.type}`}
          role={statusBanner.type === 'error' || statusBanner.type === 'warning' ? 'alert' : 'status'}
        >
          <div className="warden-gp-banner-body">
            {statusBanner.type === 'error' ? (
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : statusBanner.type === 'warning' ? (
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <h2 className="warden-gp-banner-title">{statusBanner.title}</h2>
              <p className="warden-gp-banner-desc">{statusBanner.message}</p>
            </div>
          </div>
          <button
            type="button"
            className="warden-search-clear"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="warden-card" aria-labelledby="warden-gp-queue-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="warden-gp-queue-heading" className="warden-card-title">
              <Ticket size={18} />
              Pending Gate Pass Queue ({filteredAndSorted.length}
              {filteredAndSorted.length !== pendingPasses.length
                ? ` of ${pendingPasses.length}`
                : ''})
            </h2>
            <p className="warden-card-subtitle">
              Select any pending request to inspect full travel details and record your decision.
            </p>
          </div>
        </div>

        <div className="warden-gp-toolbar">
          <div className="warden-gp-controls">
            <div className="warden-gp-search">
              <span className="warden-search-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="text"
                className="warden-input"
                placeholder="Search student, ID, room, destination, or reason..."
                aria-label="Search pending gate pass requests"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear gate pass search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {roomOptions.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter gate passes by room"
                value={roomFilter}
                onChange={(event) => setRoomFilter(event.target.value)}
              >
                <option value="All">All Rooms</option>
                {roomOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            <div className="warden-gp-sort-wrap">
              <label htmlFor="warden-gp-sort" className="warden-gp-sort-label">
                <ArrowUpDown size={14} />
                Sort:
              </label>
              <select
                id="warden-gp-sort"
                className="warden-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="newest">Newest Requests</option>
                <option value="departure-asc">Earliest Departure</option>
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

        {pendingPasses.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No pending gate pass requests"
            description={`api.getPendingGatePasses() returned 0 pending requests for ${assignedBlock.name}. New requests submitted by Alpha Hostel students through the shared API will appear here automatically.`}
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
            title="No pending requests match your filters"
            description="Try clearing the search query or resetting the room filter."
            action={(
              <button type="button" className="warden-btn" onClick={resetFilters}>
                <RotateCcw size={14} />
                Reset Filters
              </button>
            )}
          />
        ) : (
          <div className="warden-residents-table-wrap">
            <table className="warden-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Room</th>
                  <th>Reason</th>
                  <th>Destination</th>
                  <th>Departure</th>
                  <th>Expected Return</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((entry) => {
                  const { pass, resident, room } = entry;
                  return (
                    <tr
                      key={pass.id}
                      className="warden-table-row-clickable"
                      tabIndex={0}
                      onClick={() => handleOpenReview(entry)}
                      onKeyDown={(event) => handleRowKeyDown(event, entry)}
                    >
                      <td>
                        <strong>{resident?.name || pass.studentId}</strong>
                        {resident?.name && (
                          <span className="warden-gp-sub">
                            {[pass.studentId, resident.rollNo].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </td>
                      <td>
                        <Badge variant="info" size="sm">
                          {room?.roomNumber ? `Room ${room.roomNumber}` : pass.roomId || 'Unavailable'}
                        </Badge>
                      </td>
                      <td className="warden-gp-reason-cell">
                        {pass.reason || pass.title || pass.description || 'Not provided'}
                      </td>
                      <td>{pass.destination || 'Not specified'}</td>
                      <td>{formatDateTime(pass.departureAt)}</td>
                      <td>{formatDateTime(pass.returnAt)}</td>
                      <td>{formatDateTime(pass.createdAt)}</td>
                      <td>
                        <Badge variant="warning" size="sm" dot>
                          {pass.status || 'pending'}
                        </Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="warden-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleOpenReview(entry);
                          }}
                        >
                          <Eye size={14} />
                          Review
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

      <WardenGatePassModal
        isOpen={Boolean(selectedEntry)}
        onClose={handleCloseModal}
        passEntry={selectedEntry}
        onDecision={handleDecision}
        onRefreshData={handleReconcileQueue}
        isSubmitting={isSubmitting}
        isReconciling={isReconciling}
        submitError={modalError}
        verificationWarning={verificationWarning}
        reconciliationNotice={reconciliationNotice}
      />
    </div>
  );
}
