import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenAnnouncementModal from '../components/WardenAnnouncementModal';
import '../warden.css';
import './Announcements.css';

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

function isWardenVisibleAudience(audience) {
  return audience === 'all' || audience === 'warden';
}

function readValidatedAnnouncements(api, user) {
  if (!api || api.error) {
    throw new Error(api?.error || 'Shared university service is unavailable.');
  }
  if (typeof api.getAnnouncements !== 'function') {
    throw new Error('api.getAnnouncements() is unavailable.');
  }
  if (user?.role !== 'warden' || user?.id !== 'WAR001') {
    throw new Error('Warden WAR001 authorization is required to verify announcements.');
  }
  // universityService.list() catches storage/auth errors and returns [] as fallback.
  // Probe getHostelBlocks() when present so corrupt storage is never mistaken for an empty array.
  if (typeof api.getHostelBlocks === 'function') {
    const blocks = api.getHostelBlocks();
    if (!Array.isArray(blocks) || !blocks.some((block) => block.id === 'alpha')) {
      throw new Error('Shared storage verification failed (Alpha Hostel block metadata unavailable).');
    }
  }
  const items = api.getAnnouncements();
  if (!Array.isArray(items)) {
    throw new Error('api.getAnnouncements() returned an invalid response.');
  }
  return items;
}

/**
 * Warden Announcements Management page.
 * Consumes api.getAnnouncements(), api.publishAnnouncement(),
 * api.updateAnnouncement(), and api.deleteAnnouncement() strictly.
 */
export default function Announcements() {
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
          title="Loading Announcements"
          description="Fetching announcements visible to your Warden account from shared storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load announcements"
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
    'getAnnouncements',
    'publishAnnouncement',
    'updateAnnouncement',
    'deleteAnnouncement',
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
          title="No Warden authorization assigned"
          description="Warden announcements management is restricted to the Alpha Hostel Warden account (WAR001)."
        />
      </div>
    );
  }

  const blocks = typeof api.getHostelBlocks === 'function' ? api.getHostelBlocks() : [];
  const assignedBlock =
    blocks.find((block) => block.id === 'alpha') || { id: 'alpha', name: 'Alpha Hostel' };

  const visibleAnnouncements = api.getAnnouncements();

  return (
    <AnnouncementsContent
      api={api}
      user={user}
      assignedBlock={assignedBlock}
      announcements={visibleAnnouncements}
      onRefresh={handleRetry}
    />
  );
}

function AnnouncementsContent({
  api,
  user,
  assignedBlock,
  announcements,
  onRefresh,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('All');
  const [ownershipFilter, setOwnershipFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');

  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'view',
    announcement: null,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [modalError, setModalError] = useState('');
  const [verificationWarning, setVerificationWarning] = useState('');
  const [reconciliationNotice, setReconciliationNotice] = useState('');
  const [pendingReconciliation, setPendingReconciliation] = useState(null);
  const [pendingDeleteVerification, setPendingDeleteVerification] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [toast, setToast] = useState(null);

  const submissionLockRef = useRef(false);
  const reconcileLockRef = useRef(false);
  const reconcileStartApiRef = useRef(null);
  const deleteVerifyStartApiRef = useRef(null);
  const submittedOpRef = useRef(null);

  useEffect(() => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    reconcileStartApiRef.current = null;
    deleteVerifyStartApiRef.current = null;
    submittedOpRef.current = null;
    setPendingDeleteVerification(null);
  }, [modalState.isOpen, modalState.mode, modalState.announcement?.id]);

  const stats = useMemo(() => {
    let authoredByMe = 0;
    let campusWide = 0;
    let wardenOnly = 0;

    announcements.forEach((item) => {
      if (item.authorId === user.id) authoredByMe += 1;
      if (item.audience === 'all') campusWide += 1;
      if (item.audience === 'warden') wardenOnly += 1;
    });

    return {
      total: announcements.length,
      authoredByMe,
      campusWide,
      wardenOnly,
    };
  }, [announcements, user.id]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = announcements.filter((item) => {
      if (audienceFilter !== 'All' && item.audience !== audienceFilter) {
        return false;
      }

      if (ownershipFilter === 'mine' && item.authorId !== user.id) {
        return false;
      }
      if (ownershipFilter === 'others' && item.authorId === user.id) {
        return false;
      }

      if (!query) return true;

      const fields = [item.title, item.description, item.id, item.authorId];
      return fields.some((field) => String(field || '').toLowerCase().includes(query));
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return getTimeMs(a.createdAt || a.updatedAt) - getTimeMs(b.createdAt || b.updatedAt);
      }
      if (sortBy === 'title') {
        return String(a.title || '').localeCompare(String(b.title || ''));
      }
      return getTimeMs(b.updatedAt || b.createdAt) - getTimeMs(a.updatedAt || a.createdAt);
    });
  }, [announcements, searchQuery, audienceFilter, ownershipFilter, sortBy, user.id]);

  const activeModalAnnouncement = useMemo(() => {
    if (!modalState.isOpen) return null;
    if (modalState.mode === 'create') return null;
    if (!modalState.announcement?.id) return null;
    return (
      announcements.find((item) => item.id === modalState.announcement.id) ||
      modalState.announcement
    );
  }, [modalState, announcements]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    audienceFilter !== 'All' ||
    ownershipFilter !== 'All' ||
    sortBy !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setAudienceFilter('All');
    setOwnershipFilter('All');
    setSortBy('newest');
  };

  const resetModalFeedback = () => {
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingReconciliation(null);
    setIsReconciling(false);
  };

  const openModal = (mode, announcement = null) => {
    submissionLockRef.current = false;
    reconcileLockRef.current = false;
    reconcileStartApiRef.current = null;
    submittedOpRef.current = null;
    resetModalFeedback();
    setModalState({ isOpen: true, mode, announcement });
  };

  const closeModal = () => {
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
    reconcileStartApiRef.current = null;
    submittedOpRef.current = null;
    resetModalFeedback();
    setModalState({ isOpen: false, mode: 'view', announcement: null });
  };

  const handleSwitchMode = (nextMode) => {
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      isSubmitting ||
      isReconciling ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }
    resetModalFeedback();
    setModalState((prev) => ({ ...prev, mode: nextMode }));
  };

  useEffect(() => {
    if (
      !isReconciling ||
      !pendingReconciliation ||
      api === reconcileStartApiRef.current
    ) {
      return;
    }

    try {
      const refreshed = readValidatedAnnouncements(api, user);
      const match = refreshed.find((item) => item.id === pendingReconciliation.id);

      let confirmed = false;
      let confirmedMsg = '';
      let retainMsg = '';

      if (pendingReconciliation.op === 'delete') {
        if (refreshed.length === 0) {
          retainMsg =
            `Queue refreshed, and api.getAnnouncements() returned an empty list ([]). ` +
            `Because the shared API cannot distinguish a valid empty list from a silent read fallback, ` +
            `deletion of announcement ${pendingReconciliation.id} remains unconfirmed. No automatic retry was attempted.`;
        } else if (!match) {
          confirmed = true;
          confirmedMsg =
            `Reconciliation confirmed: Announcement ${pendingReconciliation.id} is absent ` +
            'from a non-empty, validated refreshed announcements response.';
        } else {
          retainMsg =
            `Queue refreshed, and announcement ${pendingReconciliation.id} is still present in ` +
            'the announcements list. Deletion is not yet confirmed, and no automatic retry was attempted.';
        }
      } else if (
        (pendingReconciliation.op === 'create' || pendingReconciliation.op === 'update') &&
        isWardenVisibleAudience(pendingReconciliation.audience)
      ) {
        const fieldsMatch =
          Boolean(match) &&
          match.title === pendingReconciliation.title &&
          match.audience === pendingReconciliation.audience &&
          (match.description || '') === (pendingReconciliation.description || '');

        if (fieldsMatch) {
          confirmed = true;
          setModalState((prev) => ({ ...prev, announcement: match }));
          confirmedMsg =
            `Reconciliation confirmed: Announcement "${match.title}" (${match.id}) ` +
            `is verified in your visible announcements list (${formatAudienceLabel(match.audience)}).`;
        } else {
          retainMsg =
            `Queue refreshed, and announcement ${pendingReconciliation.id} could not yet be ` +
            'verified with the expected fields in api.getAnnouncements(). No automatic retry was attempted.';
        }
      } else {
        retainMsg =
          `WAR001 cannot verify or reconcile "${pendingReconciliation.audience}" announcements ` +
          'through api.getAnnouncements() because recipient-only announcements are excluded from WAR001 visibility.';
      }

      if (confirmed) {
        setVerificationWarning('');
        setPendingReconciliation(null);
        setReconciliationNotice(confirmedMsg);
        setStatusBanner({
          type: 'success',
          title: 'Announcements Reconciled',
          message: confirmedMsg,
        });
        setToast({ message: confirmedMsg, type: 'success' });
        return;
      }

      setVerificationWarning(retainMsg);
      setStatusBanner({
        type: 'warning',
        title: 'Verification Incomplete',
        message: retainMsg,
      });
      setToast({ message: retainMsg, type: 'warning' });
    } catch (err) {
      const errorMsg = err?.message || 'Unable to verify refreshed announcements response.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Reconciliation Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      reconcileLockRef.current = false;
      reconcileStartApiRef.current = null;
      setIsReconciling(false);
    }
  }, [api, isReconciling, pendingReconciliation, user]);

  const handleReconcile = () => {
    if (
      reconcileLockRef.current ||
      submissionLockRef.current ||
      isReconciling ||
      isSubmitting ||
      !pendingReconciliation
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

  const handlePublish = (payload) => {
    const opKey = `create:${payload.title}:${payload.audience}`;
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      submittedOpRef.current === opKey ||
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
    setPendingReconciliation(null);

    try {
      const result = api.publishAnnouncement(payload);

      if (!result?.success) {
        const errorMsg = result?.error || 'Failed to publish announcement.';
        setModalError(errorMsg);
        setStatusBanner({
          type: 'error',
          title: 'Publish Announcement Failed',
          message: errorMsg,
        });
        setToast({ message: errorMsg, type: 'error' });
        return;
      }

      submittedOpRef.current = opKey;
      onRefresh();

      const created = result.data;
      const responseValid =
        Boolean(created?.id) &&
        created.title === payload.title &&
        (created.description || '') === payload.description &&
        created.audience === payload.audience &&
        created.authorId === user.id;

      const expectVisible = isWardenVisibleAudience(payload.audience);

      if (!expectVisible) {
        if (!responseValid) {
          const warningMsg =
            'The publish API returned success, but the response fields did not match your submission. ' +
            `Because api.getAnnouncements() excludes "${payload.audience}" announcements for WAR001, ` +
            'persistence and recipient delivery cannot be verified or reconciled from this portal.';
          if (created?.id) {
            setModalState((prev) => ({ ...prev, announcement: created }));
          }
          setPendingReconciliation(null);
          setVerificationWarning(warningMsg);
          setStatusBanner({
            type: 'warning',
            title: 'Publish Verification Unavailable',
            message: warningMsg,
          });
          setToast({ message: warningMsg, type: 'warning' });
          return;
        }

        const submittedMsg =
          `Announcement publish request accepted for "${created.title}" (${formatAudienceLabel(created.audience)}). ` +
          `Note: WAR001's api.getAnnouncements() only returns "all" and "warden" items, so shared-list persistence ` +
          `and delivery to ${created.audience} recipients are not verified from this portal.`;

        setModalState({ isOpen: false, mode: 'view', announcement: null });
        setPendingReconciliation(null);
        setStatusBanner({
          type: 'success',
          title: 'Announcement Request Accepted',
          message: submittedMsg,
        });
        setToast({ message: submittedMsg, type: 'success' });
        return;
      }

      let visibleVerified = false;
      try {
        const refreshed = readValidatedAnnouncements(api, user);
        const visibleMatch = refreshed.find((item) => item.id === created?.id);
        visibleVerified = Boolean(
          visibleMatch &&
            visibleMatch.title === payload.title &&
            (visibleMatch.description || '') === payload.description &&
            visibleMatch.audience === payload.audience,
        );
      } catch {
        visibleVerified = false;
      }

      if (!responseValid || !visibleVerified) {
        const warningMsg =
          'The publish API returned success, but post-publish verification could not confirm all ' +
          'expected record/visibility fields. Use Refresh / Reconcile without retrying.';
        if (created?.id) {
          setPendingReconciliation({
            op: 'create',
            id: created.id,
            title: payload.title,
            description: payload.description,
            audience: payload.audience,
          });
          setModalState((prev) => ({ ...prev, announcement: created }));
        }
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Publish Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      const successMsg = `Announcement "${created.title}" published for ${formatAudienceLabel(created.audience)}.`;

      setModalState({ isOpen: false, mode: 'view', announcement: null });
      setPendingReconciliation(null);
      setStatusBanner({
        type: 'success',
        title: 'Announcement Published',
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const errorMsg = err?.message || 'Unexpected error while publishing announcement.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Publish Announcement Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      submissionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleUpdate = (announcement, payload) => {
    const opKey = `update:${announcement.id}:${payload.title}:${payload.audience}:${payload.description}`;
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      submittedOpRef.current === opKey ||
      isSubmitting ||
      isReconciling ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }

    if (announcement.authorId !== user.id) {
      const ownerMsg = 'Only announcements authored by your Warden account can be edited.';
      setModalError(ownerMsg);
      setToast({ message: ownerMsg, type: 'error' });
      return;
    }

    submissionLockRef.current = true;
    setIsSubmitting(true);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingReconciliation(null);

    try {
      const result = api.updateAnnouncement(announcement.id, payload);

      if (!result?.success) {
        const errorMsg = result?.error || 'Failed to update announcement.';
        setModalError(errorMsg);
        setStatusBanner({
          type: 'error',
          title: 'Update Announcement Failed',
          message: errorMsg,
        });
        setToast({ message: errorMsg, type: 'error' });
        return;
      }

      submittedOpRef.current = opKey;
      onRefresh();

      const updated = result.data;
      const responseValid =
        updated?.id === announcement.id &&
        updated?.title === payload.title &&
        (updated?.description || '') === payload.description &&
        updated?.audience === payload.audience &&
        updated?.authorId === user.id;

      const expectVisible = isWardenVisibleAudience(payload.audience);

      if (!expectVisible) {
        if (!responseValid) {
          const warningMsg =
            'The update API returned success, but response verification failed. ' +
            `Because api.getAnnouncements() excludes "${payload.audience}" notices for WAR001, ` +
            'delivery or updated persistence for those recipients cannot be verified or reconciled here.';
          setPendingReconciliation(null);
          setVerificationWarning(warningMsg);
          setStatusBanner({
            type: 'warning',
            title: 'Update Verification Unavailable',
            message: warningMsg,
          });
          setToast({ message: warningMsg, type: 'warning' });
          return;
        }

        const updatedHiddenMsg =
          `Announcement update request accepted for "${updated.title}" (${formatAudienceLabel(updated.audience)}). ` +
          `Note: WAR001's api.getAnnouncements() does not display "${updated.audience}" notices, so updated ` +
          `persistence and recipient delivery are not verified from this portal.`;

        setModalState({ isOpen: false, mode: 'view', announcement: null });
        setPendingReconciliation(null);
        setStatusBanner({
          type: 'success',
          title: 'Announcement Request Accepted',
          message: updatedHiddenMsg,
        });
        setToast({ message: updatedHiddenMsg, type: 'success' });
        return;
      }

      let visibleVerified = false;
      try {
        const refreshed = readValidatedAnnouncements(api, user);
        const visibleMatch = refreshed.find((item) => item.id === announcement.id);
        visibleVerified = Boolean(
          visibleMatch &&
            visibleMatch.title === payload.title &&
            (visibleMatch.description || '') === payload.description &&
            visibleMatch.audience === payload.audience,
        );
      } catch {
        visibleVerified = false;
      }

      if (!responseValid || !visibleVerified) {
        const warningMsg =
          'The update API returned success, but refreshed announcement verification was incomplete. ' +
          'Use Refresh / Reconcile to verify stored state without retrying.';
        setPendingReconciliation({
          op: 'update',
          id: announcement.id,
          title: payload.title,
          description: payload.description,
          audience: payload.audience,
        });
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Update Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      const successMsg = `Announcement "${updated.title}" updated successfully.`;

      setModalState({ isOpen: false, mode: 'view', announcement: null });
      setPendingReconciliation(null);
      setStatusBanner({
        type: 'success',
        title: 'Announcement Updated',
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const errorMsg = err?.message || 'Unexpected error while updating announcement.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Update Announcement Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      submissionLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (
      !pendingDeleteVerification ||
      api === deleteVerifyStartApiRef.current
    ) {
      return;
    }

    const { id, title } = pendingDeleteVerification;

    try {
      const refreshed = readValidatedAnnouncements(api, user);
      const stillPresent = refreshed.some((item) => item.id === id);

      if (refreshed.length === 0) {
        const emptyWarningMsg =
          `The delete API returned success for "${title}" (${id}), and the refreshed ` +
          'announcements list is empty ([]). Because the shared API cannot reliably distinguish ' +
          'a valid empty result from a silent read fallback, deletion remains in Verification Pending. ' +
          'Do not retry deletion automatically.';
        setPendingReconciliation({ op: 'delete', id });
        setVerificationWarning(emptyWarningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Delete Verification Pending',
          message: emptyWarningMsg,
        });
        setToast({ message: emptyWarningMsg, type: 'warning' });
        return;
      }

      if (stillPresent) {
        const presentWarningMsg =
          `The delete API returned success, but announcement ${id} is still present in the ` +
          'refreshed announcements list. Deletion is not yet confirmed; use Refresh / Reconcile without retrying.';
        setPendingReconciliation({ op: 'delete', id });
        setVerificationWarning(presentWarningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Delete Verification Pending',
          message: presentWarningMsg,
        });
        setToast({ message: presentWarningMsg, type: 'warning' });
        return;
      }

      const successMsg = `Announcement "${title}" (${id}) has been deleted.`;
      setModalState({ isOpen: false, mode: 'view', announcement: null });
      setPendingReconciliation(null);
      setStatusBanner({
        type: 'success',
        title: 'Announcement Deleted',
        message: successMsg,
      });
      setToast({ message: successMsg, type: 'success' });
    } catch (err) {
      const warningMsg =
        `${err?.message || 'Unable to validate refreshed announcements after delete.'} ` +
        'Deletion remains in Verification Pending; use Refresh / Reconcile without retrying deletion.';
      setPendingReconciliation({ op: 'delete', id });
      setVerificationWarning(warningMsg);
      setStatusBanner({
        type: 'warning',
        title: 'Delete Verification Pending',
        message: warningMsg,
      });
      setToast({ message: warningMsg, type: 'warning' });
    } finally {
      submissionLockRef.current = false;
      deleteVerifyStartApiRef.current = null;
      setPendingDeleteVerification(null);
      setIsSubmitting(false);
    }
  }, [api, pendingDeleteVerification, user]);

  const handleDelete = (announcement) => {
    const opKey = `delete:${announcement.id}`;
    if (
      submissionLockRef.current ||
      reconcileLockRef.current ||
      submittedOpRef.current === opKey ||
      isSubmitting ||
      isReconciling ||
      pendingDeleteVerification ||
      verificationWarning ||
      reconciliationNotice
    ) {
      return;
    }

    if (announcement.authorId !== user.id) {
      const ownerMsg = 'Only announcements authored by your Warden account can be deleted.';
      setModalError(ownerMsg);
      setToast({ message: ownerMsg, type: 'error' });
      return;
    }

    submissionLockRef.current = true;
    setIsSubmitting(true);
    setModalError('');
    setVerificationWarning('');
    setReconciliationNotice('');
    setPendingReconciliation(null);

    let awaitingPostRefreshVerification = false;

    try {
      const result = api.deleteAnnouncement(announcement.id);

      if (!result?.success) {
        const errorMsg = result?.error || 'Failed to delete announcement.';
        setModalError(errorMsg);
        setStatusBanner({
          type: 'error',
          title: 'Delete Announcement Failed',
          message: errorMsg,
        });
        setToast({ message: errorMsg, type: 'error' });
        return;
      }

      submittedOpRef.current = opKey;

      const deleted = result.data;
      const responseValid = deleted?.id === announcement.id;

      if (!responseValid) {
        onRefresh();
        const warningMsg =
          'The delete API returned success, but the returned record ID did not match the selected ' +
          'announcement. Use Refresh / Reconcile without retrying deletion.';
        setPendingReconciliation({
          op: 'delete',
          id: announcement.id,
        });
        setVerificationWarning(warningMsg);
        setStatusBanner({
          type: 'warning',
          title: 'Delete Verification Pending',
          message: warningMsg,
        });
        setToast({ message: warningMsg, type: 'warning' });
        return;
      }

      awaitingPostRefreshVerification = true;
      deleteVerifyStartApiRef.current = api;
      setPendingDeleteVerification({
        id: announcement.id,
        title: announcement.title,
      });
      onRefresh();
    } catch (err) {
      const errorMsg = err?.message || 'Unexpected error while deleting announcement.';
      setModalError(errorMsg);
      setStatusBanner({
        type: 'error',
        title: 'Delete Announcement Failed',
        message: errorMsg,
      });
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      if (!awaitingPostRefreshVerification) {
        submissionLockRef.current = false;
        setIsSubmitting(false);
      }
    }
  };

  const handleRowKeyDown = (event, item) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openModal('view', item);
    }
  };

  return (
    <div className="warden-page">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <Megaphone size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Announcements</h1>
            <p className="warden-page-subtitle">
              Publish campus-wide or Warden notices and manage announcements visible to {user.id}.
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
          <button
            type="button"
            className="warden-btn warden-btn-primary"
            onClick={() => openModal('create')}
          >
            <Plus size={15} />
            Publish Announcement
          </button>
        </div>
      </header>

      <section className="warden-stats-grid" aria-label="Visible announcements summary">
        <WardenStatCard
          title="Visible Announcements"
          value={stats.total}
          description={`Returned by api.getAnnouncements() for ${user.id}`}
          icon={Bell}
          tone="info"
        />
        <WardenStatCard
          title="Authored by You"
          value={stats.authoredByMe}
          description={`Editable/deletable by ${user.id}`}
          icon={UserCheck}
          tone="success"
        />
        <WardenStatCard
          title="Campus-Wide (All)"
          value={stats.campusWide}
          description="Audience set to all campus users"
          icon={Users}
          tone="default"
        />
        <WardenStatCard
          title="Warden Only"
          value={stats.wardenOnly}
          description="Audience restricted to WAR001"
          icon={Megaphone}
          tone="warning"
        />
      </section>

      <div className="warden-ann-info-note" role="note">
        <Info size={16} />
        <span>
          <code>api.getAnnouncements()</code> returns announcements whose target audience includes{' '}
          <strong>{user.id}</strong> (<code>all</code> and <code>warden</code>). Announcements
          published with audience <code>student</code> or <code>faculty</code> send notifications to
          those recipients without appearing in your Warden list, and edits/deletes are restricted to
          your own authored records (<code>authorId === {user.id}</code>).
        </span>
      </div>

      {statusBanner && (
        <div
          className={`warden-ann-banner tone-${statusBanner.type}`}
          role={statusBanner.type === 'error' || statusBanner.type === 'warning' ? 'alert' : 'status'}
        >
          <div className="warden-ann-banner-body">
            {statusBanner.type === 'error' ? (
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : statusBanner.type === 'warning' ? (
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <h2 className="warden-ann-banner-title">{statusBanner.title}</h2>
              <p className="warden-ann-banner-desc">{statusBanner.message}</p>
            </div>
          </div>
          <button
            type="button"
            className="warden-ann-banner-dismiss"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="warden-card" aria-labelledby="warden-ann-list-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="warden-ann-list-heading" className="warden-card-title">
              <Bell size={18} />
              Visible Announcements ({filteredAndSorted.length}
              {filteredAndSorted.length !== announcements.length
                ? ` of ${announcements.length}`
                : ''})
            </h2>
            <p className="warden-card-subtitle">
              Inspect details or edit and delete announcements authored by your Warden account.
            </p>
          </div>
        </div>

        <div className="warden-ann-toolbar">
          <div className="warden-ann-controls">
            <div className="warden-ann-search">
              <span className="warden-search-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="text"
                className="warden-input"
                placeholder="Search title, description, ID, or author..."
                aria-label="Search visible announcements"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear announcements search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              className="warden-select"
              aria-label="Filter announcements by audience"
              value={audienceFilter}
              onChange={(event) => setAudienceFilter(event.target.value)}
            >
              <option value="All">All Visible Audiences</option>
              <option value="all">All Campus (all)</option>
              <option value="warden">Warden Only (warden)</option>
            </select>

            <select
              className="warden-select"
              aria-label="Filter announcements by author"
              value={ownershipFilter}
              onChange={(event) => setOwnershipFilter(event.target.value)}
            >
              <option value="All">All Authors</option>
              <option value="mine">Authored by Me ({user.id})</option>
              <option value="others">From Other Staff</option>
            </select>

            <div className="warden-ann-sort-wrap">
              <label htmlFor="warden-ann-sort" className="warden-ann-sort-label">
                <ArrowUpDown size={14} />
                Sort:
              </label>
              <select
                id="warden-ann-sort"
                className="warden-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="title">Title (A–Z)</option>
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

        {announcements.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No visible announcements available"
            description={`api.getAnnouncements() returned 0 records visible to ${user.id}. No announcements for "all" or "warden" audiences have been recorded in shared storage yet, or coordinated cutover (uv_shared_cutover.announcements) and shared-data adoption may still be pending.`}
            action={(
              <>
                <button type="button" className="warden-btn" onClick={onRefresh}>
                  <RefreshCw size={14} />
                  Refresh List
                </button>
                <button
                  type="button"
                  className="warden-btn warden-btn-primary"
                  onClick={() => openModal('create')}
                >
                  <Plus size={14} />
                  Publish Announcement
                </button>
              </>
            )}
          />
        ) : filteredAndSorted.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No announcements match your filters"
            description="Try clearing the search query or resetting the audience and author filters."
            action={(
              <button type="button" className="warden-btn" onClick={resetFilters}>
                <RotateCcw size={14} />
                Reset Filters
              </button>
            )}
          />
        ) : (
          <div className="warden-ann-table-wrap">
            <table className="warden-table">
              <thead>
                <tr>
                  <th>Announcement</th>
                  <th>Audience</th>
                  <th>Author</th>
                  <th>Published / Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((item) => {
                  const isOwner = item.authorId === user.id;
                  return (
                    <tr
                      key={item.id}
                      className="warden-table-row-clickable"
                      tabIndex={0}
                      onClick={() => openModal('view', item)}
                      onKeyDown={(event) => handleRowKeyDown(event, item)}
                    >
                      <td className="warden-ann-title-cell">
                        <span className="warden-ann-title-text">
                          {item.title || 'Untitled Announcement'}
                        </span>
                        {item.description && (
                          <span className="warden-ann-desc-preview">{item.description}</span>
                        )}
                        <span className="warden-ann-sub">{item.id}</span>
                      </td>
                      <td>
                        <Badge variant={getAudienceVariant(item.audience)} size="sm" dot>
                          {formatAudienceLabel(item.audience)}
                        </Badge>
                      </td>
                      <td>
                        <strong>{item.authorId || 'Unknown'}</strong>
                        {isOwner && <span className="warden-ann-sub">You (Owner)</span>}
                      </td>
                      <td>
                        <span className="warden-ann-title-text" style={{ fontSize: 12.5 }}>
                          {formatDateTime(item.createdAt)}
                        </span>
                        <span className="warden-ann-sub">
                          <Clock
                            size={11}
                            style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }}
                          />
                          Updated: {formatDateTime(item.updatedAt || item.createdAt)}
                        </span>
                      </td>
                      <td>
                        <div className="warden-ann-row-actions">
                          <button
                            type="button"
                            className="warden-ann-icon-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              openModal('view', item);
                            }}
                          >
                            <Eye size={13} />
                            View
                          </button>
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                className="warden-ann-icon-btn"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openModal('edit', item);
                                }}
                              >
                                <Pencil size={13} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="warden-ann-icon-btn danger"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openModal('delete', item);
                                }}
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WardenAnnouncementModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        announcement={activeModalAnnouncement}
        currentUserId={user.id}
        onClose={closeModal}
        onSwitchMode={handleSwitchMode}
        onPublish={handlePublish}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        onRefreshData={pendingReconciliation ? handleReconcile : undefined}
        isSubmitting={isSubmitting}
        isReconciling={isReconciling}
        submitError={modalError}
        verificationWarning={verificationWarning}
        reconciliationNotice={reconciliationNotice}
      />
    </div>
  );
}
