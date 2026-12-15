import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket,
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

const ALLOWED_TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['returned'],
};

function getTimeMs(value) {
  const ms = Date.parse(value || '');
  return Number.isNaN(ms) ? 0 : ms;
}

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

function readValidatedGatePasses(api, user, hostelId) {
  if (!api || api.error) {
    throw new Error(api?.error || 'Shared university service is unavailable.');
  }
  if (
    typeof api.getPendingGatePasses !== 'function' ||
    typeof api.getHostelGatePasses !== 'function'
  ) {
    throw new Error('Required gate pass selectors are unavailable.');
  }
  if (user?.role !== 'warden' || user?.id !== 'WAR001') {
    throw new Error('Warden WAR001 authorization is required.');
  }
  if (typeof api.getHostelBlocks === 'function') {
    const blocks = api.getHostelBlocks();
    if (!Array.isArray(blocks) || !blocks.some((block) => block.id === hostelId)) {
      throw new Error('Shared storage verification failed (Alpha Hostel metadata unavailable).');
    }
  }
  const pending = api.getPendingGatePasses();
  const history = api.getHostelGatePasses();
  if (!Array.isArray(pending) || !Array.isArray(history)) {
    throw new Error('Gate pass selectors returned invalid data.');
  }
  return {
    pending: pending.filter((pass) => pass.hostelId === hostelId),
    history: history.filter((pass) => pass.hostelId === hostelId),
  };
}

/**
 * Warden Gate Pass Management page.
 * Keeps pending queue and approve/reject decisions sourced from api.getPendingGatePasses(),
 * displays full hostel history (pending, approved, rejected, cancelled, returned) from
 * api.getHostelGatePasses(), and supports approved -> returned via api.updateGatePassStatus().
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
          description="Fetching Alpha Hostel gate passes and history from shared storage..."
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
    'getHostelGatePasses',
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

  if (user?.role !== 'warden' || user?.id !== 'WAR001') {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="empty"
          title="No hostel jurisdiction assigned"
          description="Gate pass management is restricted to the Alpha Hostel Warden account (WAR001)."
        />
      </div>
    );
  }

  const blocks = typeof api.getHostelBlocks === 'function' ? api.getHostelBlocks() : [];
  const assignedBlock =
    blocks.find((block) => block.id === 'alpha') || { id: 'alpha', name: 'Alpha Hostel' };

  const pendingPasses = api
    .getPendingGatePasses()
    .filter((pass) => pass.hostelId === assignedBlock.id);
  const hostelPasses = api
    .getHostelGatePasses()
    .filter((pass) => pass.hostelId === assignedBlock.id);
  const residents = api.getResidents();
  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);

  return (
    <GatePassesContent
      api={api}
      user={user}
      assignedBlock={assignedBlock}
      pendingPasses={pendingPasses}
      hostelPasses={hostelPasses}
      residents={residents}
      rooms={rooms}
      onRefresh={handleRetry}
    />
  );
}

function GatePassesContent({
  api,
  user,
  assignedBlock,
  pendingPasses,
  hostelPasses,
  residents,
  rooms,
  onRefresh,
}) {
  // Pending queue filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');

  // History view filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('All');
  const [historyRoomFilter, setHistoryRoomFilter] = useState('All');
  const [historySortBy, setHistorySortBy] = useState('newest');

  // Modal, verification & reconciliation state
  const [selectedPassId, setSelectedPassId] = useState(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [modalError, setModalError] = useState('');
  const [verificationWarning, setVerificationWarning] = useState('');
  const [reconciliationNotice, setReconciliationNotice] = useState('');
  const [pendingVerification, setPendingVerification] = useState(null);
  const [pendingDecisionVerify, setPendingDecisionVerify] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [toast, setToast] = useState(null);

  const submissionLockRef = useRef(false);
  const reconcileLockRef = useRef(false);
  const verifyStartApiRef = useRef(null);
  const reconcileStartApiRef = useRef(null);
  const submittedTransitionRef = useRef(null);

  useEffect(() => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    verifyStartApiRef.current = null;
    reconcileStartApiRef.current = null;
    submittedTransitionRef.current = null;
    setPendingDecisionVerify(null);
  }, [selectedPassId]);

  const residentMap = useMemo(
    () => new Map(residents.map((resident) => [resident.id, resident])),
    [residents],
  );
  const roomMap = useMemo(
    () => new Map(rooms.map((room) => [room.id, room])),
    [rooms],
  );

  const enrichPasses = useMemo(() => {
    return (items) =>
      items.map((pass) => ({
        pass,
        resident: residentMap.get(pass.studentId) || null,
        room: roomMap.get(pass.roomId) || null,
      }));
  }, [residentMap, roomMap]);

  const enrichedPending = useMemo(() => enrichPasses(pendingPasses), [enrichPasses, pendingPasses]);
  const enrichedHistory = useMemo(() => enrichPasses(hostelPasses), [enrichPasses, hostelPasses]);

  const historyCounts = useMemo(() => {
    const counts = {
      total: hostelPasses.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      returned: 0,
      cancelled: 0,
    };
    hostelPasses.forEach((pass) => {
      const status = String(pass.status || '').toLowerCase();
      if (Object.hasOwn(counts, status)) {
        counts[status] += 1;
      }
    });
    return counts;
  }, [hostelPasses]);

  const roomOptions = useMemo(() => {
    const map = new Map();
    rooms.forEach((room) => {
      map.set(room.id, room.roomNumber ? `Room ${room.roomNumber}` : room.id);
    });
    [...pendingPasses, ...hostelPasses].forEach((pass) => {
      if (pass.roomId && !map.has(pass.roomId)) {
        map.set(pass.roomId, pass.roomId);
      }
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [rooms, pendingPasses, hostelPasses]);

  const filterAndSortPasses = (entries, { query, status, roomId, sort }) => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = entries.filter(({ pass, resident, room }) => {
      if (status && status !== 'All' && String(pass.status || '').toLowerCase() !== status) {
        return false;
      }
      if (roomId !== 'All' && pass.roomId !== roomId) {
        return false;
      }
      if (!normalizedQuery) return true;

      const fields = [
        pass.id,
        resident?.name,
        resident?.rollNo,
        pass.studentId,
        pass.destination,
        pass.reason,
        pass.title,
        pass.remarks,
        pass.reviewedBy,
        room?.roomNumber,
        pass.roomId,
      ];
      return fields.some((field) => String(field || '').toLowerCase().includes(normalizedQuery));
    });

    return [...filtered].sort((a, b) => {
      if (sort === 'departure-asc') {
        return getTimeMs(a.pass.departureAt) - getTimeMs(b.pass.departureAt);
      }
      return (
        getTimeMs(b.pass.updatedAt || b.pass.createdAt) -
        getTimeMs(a.pass.updatedAt || a.pass.createdAt)
      );
    });
  };

  const filteredPending = useMemo(
    () =>
      filterAndSortPasses(enrichedPending, {
        query: searchQuery,
        status: 'All',
        roomId: roomFilter,
        sort: sortBy,
      }),
    [enrichedPending, searchQuery, roomFilter, sortBy],
  );

  const filteredHistory = useMemo(
    () =>
      filterAndSortPasses(enrichedHistory, {
        query: historySearch,
        status: historyStatusFilter,
        roomId: historyRoomFilter,
        sort: historySortBy,
      }),
    [enrichedHistory, historySearch, historyStatusFilter, historyRoomFilter, historySortBy],
  );

  const activeModalEntry = useMemo(() => {
    if (!selectedPassId) return null;
    return (
      enrichedHistory.find((entry) => entry.pass.id === selectedPassId) ||
      enrichedPending.find((entry) => entry.pass.id === selectedPassId) ||
      selectedSnapshot
    );
  }, [selectedPassId, enrichedHistory, enrichedPending, selectedSnapshot]);

  const hasActivePendingFilters =
    searchQuery.trim() !== '' || roomFilter !== 'All' || sortBy !== 'newest';

  const hasActiveHistoryFilters =
    historySearch.trim() !== '' ||
    historyStatusFilter !== 'All' ||
    historyRoomFilter !== 'All' ||
    historySortBy !== 'newest';

  const resetPendingFilters = () => {
    setSearchQuery('');
    setRoomFilter('All');
    setSortBy('newest');
  };

  const resetHistoryFilters = () => {
    setHistorySearch('');
    setHistoryStatusFilter('All');
    setHistoryRoomFilter('All');
    setHistorySortBy('newest');
  };

  const handleOpenReview = (entry) => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    verifyStartApiRef.current = null;
    reconcileStartApiRef.current = null;
    submittedTransitionRef.current = null;
    setSelectedPassId(entry.pass.id);
    setSelectedSnapshot(entry);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingVerification(null);
    setPendingDecisionVerify(null);
    setIsReconciling(false);
  };

  const handleCloseModal = () => {
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      isSubmitting ||
      isReconciling ||
      pendingDecisionVerify
    ) {
      return;
    }
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    verifyStartApiRef.current = null;
    reconcileStartApiRef.current = null;
    submittedTransitionRef.current = null;
    setSelectedPassId(null);
    setSelectedSnapshot(null);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingVerification(null);
    setPendingDecisionVerify(null);
  };

  // Post-decision verification against genuinely refreshed getPendingGatePasses() & getHostelGatePasses()
  useEffect(() => {
    if (!pendingDecisionVerify || api === verifyStartApiRef.current) {
      return;
    }

    const { passId, targetStatus, remarks, studentLabel } = pendingDecisionVerify;

    try {
      const { pending, history } = readValidatedGatePasses(api, user, assignedBlock.id);
      const stillPending = pending.some((item) => item.id === passId);
      const historyRecord = history.find((item) => item.id === passId);
      const historyVerified =
        Boolean(historyRecord) &&
        historyRecord.id === passId &&
        historyRecord.status === targetStatus;

      if (stillPending || !historyVerified) {
        const reasons = [];
        if (stillPending) {
          reasons.push('the request was still found in api.getPendingGatePasses()');
        }
        if (!historyRecord) {
          reasons.push('the updated record could not be located in api.getHostelGatePasses()');
        } else if (historyRecord.status !== targetStatus) {
          reasons.push(
            `api.getHostelGatePasses() reported status "${historyRecord.status}" instead of "${targetStatus}"`,
          );
        }

        const warningMsg =
          `The gate pass update API returned success, but verification is incomplete because ${reasons.join(' and ')}. ` +
          'Use Refresh / Reconcile to re-check both selectors without retrying the mutation.';
        setPendingVerification({ passId, targetStatus });
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      const actionLabel =
        targetStatus === 'returned'
          ? 'marked returned'
          : targetStatus === 'approved'
            ? 'approved'
            : 'rejected';
      const successMsg = `Gate pass for ${studentLabel} (${passId}) has been ${actionLabel} with remarks: "${remarks}".`;

      setSelectedPassId(null);
      setSelectedSnapshot(null);
      setPendingVerification(null);
      setStatusBanner({
        type: 'success',
        title: `Gate Pass ${formatStatusLabel(targetStatus)}`,
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const warningMsg =
        `${err?.message || 'Unable to verify updated gate pass selectors.'} ` +
        'Use Refresh / Reconcile to re-check without repeating the decision.';
      setPendingVerification({ passId, targetStatus });
      setVerificationWarning(warningMsg);
      setStatusBanner({
        type: 'warning',
        title: 'Verification Pending',
        message: warningMsg,
      });
      setToast({ message: warningMsg, type: 'warning' });
    } finally {
      submissionLockRef.current = false;
      verifyStartApiRef.current = null;
      setPendingDecisionVerify(null);
      setIsSubmitting(false);
    }
  }, [api, assignedBlock.id, pendingDecisionVerify, user]);

  // Post-refresh reconciliation against both selectors without repeating updateGatePassStatus()
  useEffect(() => {
    if (!isReconciling || !pendingVerification || api === reconcileStartApiRef.current) {
      return;
    }

    const { passId, targetStatus } = pendingVerification;

    try {
      const { pending, history } = readValidatedGatePasses(api, user, assignedBlock.id);
      const stillPending = pending.some((item) => item.id === passId);
      const historyRecord = history.find((item) => item.id === passId);
      const historyVerified =
        Boolean(historyRecord) &&
        historyRecord.id === passId &&
        historyRecord.status === targetStatus;

      if (!stillPending && historyVerified) {
        setSelectedSnapshot({
          pass: historyRecord,
          resident: residentMap.get(historyRecord.studentId) || null,
          room: roomMap.get(historyRecord.roomId) || null,
        });
        const reconciledMsg =
          `Reconciliation confirmed: Gate pass ${passId} is verified as ` +
          `"${formatStatusLabel(historyRecord.status)}" in Alpha Hostel history and absent from the pending queue.`;
        setVerificationWarning('');
        setPendingVerification(null);
        setReconciliationNotice(reconciledMsg);
        setStatusBanner({
          type: 'success',
          title: 'Gate Pass Reconciled',
          message: reconciledMsg,
        });
        setToast({ message: reconciledMsg, type: 'success' });
        return;
      }

      const currentHistoryStatus = historyRecord
        ? `"${formatStatusLabel(historyRecord.status)}"`
        : 'not found in hostel history';
      const retainMsg =
        `Refreshed both gate pass selectors: request ${passId} currently shows ${currentHistoryStatus}` +
        `${stillPending ? ' (and remains in the pending queue)' : ''}, while expected status is ` +
        `"${formatStatusLabel(targetStatus)}". No automatic retry was attempted.`;

      setVerificationWarning(retainMsg);
      setStatusBanner({
        type: 'warning',
        title: 'Verification Incomplete',
        message: retainMsg,
      });
      setToast({ message: retainMsg, type: 'warning' });
    } catch (err) {
      const errorMsg = err?.message || 'Failed to refresh gate pass selectors.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Gate Pass Refresh Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      reconcileLockRef.current = false;
      reconcileStartApiRef.current = null;
      setIsReconciling(false);
    }
  }, [api, assignedBlock.id, isReconciling, pendingVerification, residentMap, roomMap, user]);

  const handleReconcileQueue = () => {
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
    reconcileStartApiRef.current = api;
    setIsReconciling(true);
    setModalError('');
    setReconciliationNotice('');
    onRefresh();
  };

  const handleDecision = (pass, targetStatus, remarks) => {
    const currentStatus = String(pass.status || '').toLowerCase();
    const transitionKey = `${pass.id}:${targetStatus}`;

    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      submittedTransitionRef.current === transitionKey ||
      isSubmitting ||
      isReconciling ||
      pendingDecisionVerify ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }

    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes(targetStatus)) {
      const invalidMsg = `Illegal gate pass status transition from "${currentStatus}" to "${targetStatus}".`;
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

    let awaitingPostRefresh = false;

    try {
      const result = api.updateGatePassStatus(pass.id, targetStatus, remarks);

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

      submittedTransitionRef.current = transitionKey;

      const responseValid =
        result.data?.id === pass.id && result.data?.status === targetStatus;

      if (!responseValid) {
        onRefresh();
        const warningMsg =
          `The gate pass update API returned success, but the returned record ` +
          `(${result.data?.id || 'unknown ID'} / ${result.data?.status || 'unknown status'}) ` +
          `did not match ${pass.id} / "${targetStatus}". Refresh / Reconcile to inspect stored state.`;
        setPendingVerification({ passId: pass.id, targetStatus });
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      awaitingPostRefresh = true;
      verifyStartApiRef.current = api;
      setPendingDecisionVerify({
        passId: pass.id,
        targetStatus,
        remarks,
        studentLabel: activeModalEntry?.resident?.name || pass.studentId,
      });
      onRefresh();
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
      if (!awaitingPostRefresh) {
        submissionLockRef.current = false;
        setIsSubmitting(false);
      }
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
              Review pending requests, inspect hostel history, and mark approved passes returned for{' '}
              {assignedBlock.name}.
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

      <section className="warden-gp-stats-grid" aria-label="Gate pass summary">
        <WardenStatCard
          title="Pending Requests"
          value={pendingPasses.length}
          description="Returned by api.getPendingGatePasses()"
          icon={Ticket}
          tone={pendingPasses.length > 0 ? 'warning' : 'default'}
        />
        <WardenStatCard
          title="Approved Passes"
          value={historyCounts.approved}
          description="Eligible for Mark Returned transition"
          icon={CheckCircle2}
          tone={historyCounts.approved > 0 ? 'success' : 'default'}
        />
        <WardenStatCard
          title="Returned Passes"
          value={historyCounts.returned}
          description="Completed hostel resident returns"
          icon={RotateCcw}
          tone="info"
        />
        <WardenStatCard
          title="Total Hostel History"
          value={historyCounts.total}
          description={`${historyCounts.rejected} rejected • ${historyCounts.cancelled} cancelled`}
          icon={History}
          tone="default"
        />
      </section>

      <div className="warden-gp-info-note" role="note">
        <Info size={16} />
        <span>
          Pending decisions read from <code>api.getPendingGatePasses()</code>, while complete{' '}
          {assignedBlock.name} history (pending, approved, rejected, cancelled, and returned) is
          sourced from <code>api.getHostelGatePasses()</code>. Only approved passes can be marked{' '}
          <code>returned</code> via <code>api.updateGatePassStatus()</code>.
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
            className="warden-gp-banner-dismiss"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* 1. Pending Gate Pass Queue */}
      <section className="warden-card" aria-labelledby="warden-gp-queue-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="warden-gp-queue-heading" className="warden-card-title">
              <Ticket size={18} />
              Pending Gate Pass Queue ({filteredPending.length}
              {filteredPending.length !== pendingPasses.length
                ? ` of ${pendingPasses.length}`
                : ''})
            </h2>
            <p className="warden-card-subtitle">
              Pending requests from <code>api.getPendingGatePasses()</code> awaiting approval or
              rejection.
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
                placeholder="Search pending student, ID, room, destination, or reason..."
                aria-label="Search pending gate pass requests"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear pending gate pass search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {roomOptions.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter pending gate passes by room"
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

          {hasActivePendingFilters && (
            <button type="button" className="warden-btn" onClick={resetPendingFilters}>
              <RotateCcw size={14} />
              Reset
            </button>
          )}
        </div>

        {pendingPasses.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No pending gate pass requests"
            description={`api.getPendingGatePasses() returned 0 pending requests for ${assignedBlock.name}. New pending requests will appear here automatically.`}
            action={(
              <button type="button" className="warden-btn" onClick={onRefresh}>
                <RefreshCw size={14} />
                Refresh Queue
              </button>
            )}
          />
        ) : filteredPending.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No pending requests match your filters"
            description="Try clearing the search query or resetting the room filter."
            action={(
              <button type="button" className="warden-btn" onClick={resetPendingFilters}>
                <RotateCcw size={14} />
                Reset Filters
              </button>
            )}
          />
        ) : (
          <div className="warden-gp-table-wrap">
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
                {filteredPending.map((entry) => {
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
                        <Badge variant={getStatusVariant(pass.status)} size="sm" dot>
                          {formatStatusLabel(pass.status)}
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

      {/* 2. Separate Alpha Hostel Gate Pass History */}
      <section className="warden-card" aria-labelledby="warden-gp-history-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="warden-gp-history-heading" className="warden-card-title">
              <History size={18} />
              Alpha Hostel Gate Pass History ({filteredHistory.length}
              {filteredHistory.length !== hostelPasses.length
                ? ` of ${hostelPasses.length}`
                : ''})
            </h2>
            <p className="warden-card-subtitle">
              All {assignedBlock.name} gate passes across Pending, Approved, Rejected, Cancelled, and
              Returned states via <code>api.getHostelGatePasses()</code>.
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
                placeholder="Search history by student, ID, room, remarks, or destination..."
                aria-label="Search hostel gate pass history"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
              />
              {historySearch && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setHistorySearch('')}
                  aria-label="Clear gate pass history search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              className="warden-select"
              aria-label="Filter gate pass history by status"
              value={historyStatusFilter}
              onChange={(event) => setHistoryStatusFilter(event.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="returned">Returned</option>
              <option value="cancelled">Cancelled</option>
            </select>

            {roomOptions.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter gate pass history by room"
                value={historyRoomFilter}
                onChange={(event) => setHistoryRoomFilter(event.target.value)}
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
              <label htmlFor="warden-gp-history-sort" className="warden-gp-sort-label">
                <ArrowUpDown size={14} />
                Sort:
              </label>
              <select
                id="warden-gp-history-sort"
                className="warden-select"
                value={historySortBy}
                onChange={(event) => setHistorySortBy(event.target.value)}
              >
                <option value="newest">Newest Activity</option>
                <option value="departure-asc">Earliest Departure</option>
              </select>
            </div>
          </div>

          {hasActiveHistoryFilters && (
            <button type="button" className="warden-btn" onClick={resetHistoryFilters}>
              <RotateCcw size={14} />
              Reset
            </button>
          )}
        </div>

        {hostelPasses.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No Alpha Hostel gate pass history recorded"
            description={`api.getHostelGatePasses() returned 0 records for ${assignedBlock.name}. Requests submitted and processed through shared storage will appear here automatically.`}
            action={(
              <button type="button" className="warden-btn" onClick={onRefresh}>
                <RefreshCw size={14} />
                Refresh History
              </button>
            )}
          />
        ) : filteredHistory.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No gate pass history matches your filters"
            description="Try adjusting the status filter, room filter, or search query."
            action={(
              <button type="button" className="warden-btn" onClick={resetHistoryFilters}>
                <RotateCcw size={14} />
                Reset History Filters
              </button>
            )}
          />
        ) : (
          <div className="warden-gp-table-wrap">
            <table className="warden-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Room</th>
                  <th>Reason & Destination</th>
                  <th>Travel Schedule</th>
                  <th>Status</th>
                  <th>Latest Review / Remarks</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((entry) => {
                  const { pass, resident, room } = entry;
                  const normalizedStatus = String(pass.status || 'pending').toLowerCase();
                  const actionLabel =
                    normalizedStatus === 'approved'
                      ? 'Mark Returned'
                      : normalizedStatus === 'pending'
                        ? 'Review'
                        : 'View';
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
                        <span>{pass.reason || pass.title || pass.description || 'Not provided'}</span>
                        {pass.destination && (
                          <span className="warden-gp-sub">To: {pass.destination}</span>
                        )}
                      </td>
                      <td>
                        <span style={{ fontSize: 12.5 }}>
                          Out: {formatDateTime(pass.departureAt)}
                        </span>
                        <span className="warden-gp-sub">
                          <Clock
                            size={11}
                            style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }}
                          />
                          Ret: {formatDateTime(pass.returnAt)}
                        </span>
                      </td>
                      <td>
                        <Badge variant={getStatusVariant(normalizedStatus)} size="sm" dot>
                          {formatStatusLabel(normalizedStatus)}
                        </Badge>
                      </td>
                      <td className="warden-gp-reason-cell">
                        <span>{pass.remarks || 'No decision remarks'}</span>
                        {(pass.reviewedBy || pass.reviewedAt) && (
                          <span className="warden-gp-sub">
                            {[pass.reviewedBy, pass.reviewedAt ? formatDateTime(pass.reviewedAt) : null]
                              .filter(Boolean)
                              .join(' • ')}
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`warden-btn${normalizedStatus === 'approved' ? ' warden-gp-btn-return' : ''}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleOpenReview(entry);
                          }}
                        >
                          {normalizedStatus === 'approved' ? (
                            <RotateCcw size={14} />
                          ) : (
                            <Eye size={14} />
                          )}
                          {actionLabel}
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
        isOpen={Boolean(activeModalEntry)}
        onClose={handleCloseModal}
        passEntry={activeModalEntry}
        onDecision={handleDecision}
        onRefreshData={pendingVerification ? handleReconcileQueue : undefined}
        isSubmitting={isSubmitting}
        isReconciling={isReconciling}
        submitError={modalError}
        verificationWarning={verificationWarning}
        reconciliationNotice={reconciliationNotice}
      />
    </div>
  );
}
