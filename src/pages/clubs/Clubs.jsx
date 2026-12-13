import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Sparkles, CheckCircle2, Calendar, Search, Link2 } from 'lucide-react';
import initialClubs from '../../data/clubs.json';
import ClubCard from '../../components/clubs/ClubCard';
import ClubFilters from '../../components/clubs/ClubFilters';
import Toast from '../../components/ui/Toast/Toast';
import Modal from '../../components/ui/Modal/Modal';
import useClubMemberships from '../../hooks/useClubMemberships';
import useDebounce from '../../hooks/useDebounce';
import { useNotifications } from '../../context/NotificationContext';
import './Clubs.css';

const CATEGORIES = ['All', 'Technical', 'Cultural', 'Sports', 'Entrepreneurship', 'Social Service'];
const VALID_SORTS = ['name-asc', 'name-desc', 'members-desc', 'members-asc'];
const DEFAULT_CATEGORY = 'All';
const DEFAULT_SORT = 'name-asc';

// Validates the category query parameter from the URL and returns a safe default if invalid.
function getValidCategory(rawCategory) {
  if (!rawCategory) return DEFAULT_CATEGORY;
  const matched = CATEGORIES.find(
    (category) => category.toLowerCase() === rawCategory.toLowerCase()
  );
  return matched || DEFAULT_CATEGORY;
}

// Validates the sort query parameter from the URL so unrecognized values fall back safely.
function getValidSort(rawSort) {
  if (rawSort && VALID_SORTS.includes(rawSort)) {
    return rawSort;
  }
  return DEFAULT_SORT;
}

// Copies a URL string to the user's clipboard with a fallback for older browser contexts.
async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the temporary textarea fallback if Clipboard API is blocked.
    }
  }

  try {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.setAttribute('readonly', '');
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(tempInput);
    return copied;
  } catch {
    return false;
  }
}

// Renders the Clubs page title, description, copy-link button, and quick search button.
function ClubsHeader({ onFocusSearch, onCopyLink }) {
  return (
    <div className="clubs-header-card">
      <div className="clubs-header-content">
        <div className="clubs-header-badge">
          <Sparkles size={14} />
          <span>Campus Communities</span>
        </div>
        <h1 className="page-title">Clubs & Student Societies</h1>
        <p className="page-subtitle">
          Explore active student organizations, develop technical and creative leadership skills,
          and build lifelong connections across UNIVO.
        </p>
      </div>

      <div className="clubs-header-actions">
        <button
          type="button"
          className="clubs-copy-link-btn"
          onClick={onCopyLink}
          title="Copy shareable link with current filters"
        >
          <Link2 size={16} />
          <span>Copy link to this view</span>
        </button>

        {/* Quick Focus Button utilizing useRef */}
        <button
          type="button"
          className="clubs-quick-search-trigger"
          onClick={onFocusSearch}
          title="Jump to search bar"
        >
          <Search size={16} />
          <span>Find a Club</span>
        </button>
      </div>
    </div>
  );
}

// Renders the four summary stat cards at the top of the Clubs page.
function ClubsStatsGrid({ stats }) {
  return (
    <div className="clubs-stats-grid">
      <div className="clubs-stat-card">
        <div className="stat-card-icon clubs-icon-blue">
          <Users size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.totalClubs}</span>
          <span className="stat-card-label">Active Societies</span>
        </div>
      </div>

      <div className="clubs-stat-card">
        <div className="stat-card-icon clubs-icon-green">
          <CheckCircle2 size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.joinedCount}</span>
          <span className="stat-card-label">Your Memberships</span>
        </div>
      </div>

      <div className="clubs-stat-card">
        <div className="stat-card-icon clubs-icon-purple">
          <Sparkles size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.activeCategories}</span>
          <span className="stat-card-label">Domains & Interests</span>
        </div>
      </div>

      <div className="clubs-stat-card">
        <div className="stat-card-icon clubs-icon-red">
          <Calendar size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">Weekly</span>
          <span className="stat-card-label">Workshops & Meets</span>
        </div>
      </div>
    </div>
  );
}

// Main Clubs page (/clubs) that syncs search, category, and sort state with URL query params.
function Clubs() {
  // ── 1. URL Search Params & Debounced Search State ──
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearchQuery = searchParams.get('q') || '';
  const selectedCategory = getValidCategory(searchParams.get('category'));
  const sortBy = getValidSort(searchParams.get('sort'));

  // Local input keeps typing instant while debouncedSearchQuery updates the URL after 300ms.
  const [searchInput, setSearchInput] = useState(urlSearchQuery);
  const debouncedSearchQuery = useDebounce(searchInput, 300);
  const prevDebouncedQueryRef = useRef(debouncedSearchQuery);

  const [toast, setToast] = useState(null);

  // Modal confirmation for leaving a club
  const [clubToLeave, setClubToLeave] = useState(null);

  // ── 2. Custom Hook: LocalStorage Synced Memberships ──
  const { isMember, joinClub, leaveClub, totalJoined } = useClubMemberships();
  const { addNotification } = useNotifications();

  // ── 3. DOM Reference (useRef) ──
  // Dedicated ref to programmatically focus the search input
  const searchInputRef = useRef(null);

  // Scrolls to the top and sets the page title when the Clubs page first mounts.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Clubs & Societies | UNIVO';
  }, []);

  // Keeps the search box in sync when URL query params change from browser Back/Forward or Reset.
  useEffect(() => {
    setSearchInput(urlSearchQuery);
  }, [urlSearchQuery]);

  // Updates a single URL query parameter while preserving other active filters and removing defaults.
  const updateUrlParam = useCallback(
    (key, value, defaultValue) => {
      const nextParams = new URLSearchParams(searchParams);
      const cleanedValue = typeof value === 'string' ? value.trim() : value;

      if (!cleanedValue || cleanedValue === defaultValue) {
        nextParams.delete(key);
      } else {
        nextParams.set(key, cleanedValue);
      }

      setSearchParams(nextParams);
    },
    [searchParams, setSearchParams]
  );

  // Pushes the debounced search query to the URL once the user pauses typing.
  useEffect(() => {
    if (debouncedSearchQuery === prevDebouncedQueryRef.current) {
      return;
    }
    prevDebouncedQueryRef.current = debouncedSearchQuery;

    const trimmedDebounced = debouncedSearchQuery.trim();
    const trimmedUrlQuery = urlSearchQuery.trim();
    if (trimmedDebounced === trimmedUrlQuery) {
      return;
    }

    updateUrlParam('q', debouncedSearchQuery, '');
  }, [debouncedSearchQuery, urlSearchQuery, updateUrlParam]);

  // ── 4. Derived & Memoized Data (useMemo) ──
  // Filters and sorts the clubs list based on debounced search, category, and sort mode.
  const filteredAndSortedClubs = useMemo(() => {
    let result = [...initialClubs];

    // Filter by category
    if (selectedCategory !== DEFAULT_CATEGORY) {
      result = result.filter(
        (club) => club.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // Filter by debounced search query (case-insensitive search across name, tagline, category)
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase().trim();
      result = result.filter(
        (club) =>
          club.name.toLowerCase().includes(query) ||
          club.tagline.toLowerCase().includes(query) ||
          club.category.toLowerCase().includes(query)
      );
    }

    // Sort clubs
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'members-desc':
          return b.membersCount - a.membersCount;
        case 'members-asc':
          return a.membersCount - b.membersCount;
        default:
          return 0;
      }
    });

    return result;
  }, [debouncedSearchQuery, selectedCategory, sortBy]);

  // Calculates summary statistics for the top metric cards.
  const stats = useMemo(() => {
    const totalMembers = initialClubs.reduce((acc, club) => acc + club.membersCount, 0);
    return {
      totalClubs: initialClubs.length,
      totalMembers,
      joinedCount: totalJoined,
      activeCategories: CATEGORIES.length - 1,
    };
  }, [totalJoined]);

  // ── 5. Memoized Event Handlers (useCallback) ──
  // Updates the controlled search input immediately while debounce handles the URL update.
  const handleSearchChange = useCallback((query) => {
    setSearchInput(query);
  }, []);

  // Stores the selected category in the URL query string so it survives refresh and Back navigation.
  const handleCategoryChange = useCallback(
    (category) => {
      updateUrlParam('category', category, DEFAULT_CATEGORY);
    },
    [updateUrlParam]
  );

  // Stores the selected sort option in the URL query string.
  const handleSortChange = useCallback(
    (sort) => {
      updateUrlParam('sort', sort, DEFAULT_SORT);
    },
    [updateUrlParam]
  );

  // Clears all URL filters and search text, then returns focus to the search input.
  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setSearchParams({});
    searchInputRef.current?.focus();
  }, [setSearchParams]);

  // Moves keyboard focus to the search input when clicking the header quick-search button.
  const handleFocusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  // Copies the current browser URL (including active filters) and displays Toast feedback.
  const handleCopyViewLink = useCallback(async () => {
    const copied = await copyTextToClipboard(window.location.href);
    if (copied) {
      setToast({ message: 'Link to this view copied to clipboard!', type: 'success' });
    } else {
      setToast({ message: 'Could not copy the link automatically.', type: 'error' });
    }
  }, []);

  // Joins a club immediately or opens the confirmation modal before leaving an already-joined club.
  const handleToggleMembership = useCallback(
    (club) => {
      if (isMember(club.id)) {
        setClubToLeave(club);
      } else {
        const res = joinClub(club.id, club.name);
        if (res.success) {
          setToast({ message: res.message, type: 'success' });
          try {
            addNotification({
              title: `Joined ${club.name}`,
              message: `You are now a registered member of ${club.name}. Check your email for orientation schedules.`,
              type: 'club',
            });
          } catch {
            // Notification context optional safety
          }
        }
      }
    },
    [isMember, joinClub, addNotification]
  );

  // Completes leaving a club after the user confirms in the modal and shows feedback.
  const confirmLeaveClub = useCallback(() => {
    if (!clubToLeave) return;
    const res = leaveClub(clubToLeave.id, clubToLeave.name);
    setToast({ message: res.message, type: 'info' });
    setClubToLeave(null);
  }, [clubToLeave, leaveClub]);

  // Closes the leave-club confirmation modal without changing membership.
  const handleCloseLeaveModal = useCallback(() => {
    setClubToLeave(null);
  }, []);

  // Clears the active toast message when dismissed or auto-closed.
  const handleCloseToast = useCallback(() => {
    setToast(null);
  }, []);

  return (
    <div className="clubs-page">
      {/* ── Page Header ── */}
      <ClubsHeader onFocusSearch={handleFocusSearch} onCopyLink={handleCopyViewLink} />

      {/* ── Summary Stats Cards ── */}
      <ClubsStatsGrid stats={stats} />

      {/* ── Filters & Search Toolbar ── */}
      <ClubFilters
        searchQuery={searchInput}
        onSearchChange={handleSearchChange}
        searchInputRef={searchInputRef}
        selectedCategory={selectedCategory}
        onCategoryChange={handleCategoryChange}
        categories={CATEGORIES}
        sortBy={sortBy}
        onSortChange={handleSortChange}
        totalMatching={filteredAndSortedClubs.length}
        totalClubs={initialClubs.length}
        onResetFilters={handleResetFilters}
      />

      {/* ── Clubs Cards Grid ── */}
      {filteredAndSortedClubs.length === 0 ? (
        <div className="clubs-empty-state">
          <div className="empty-state-icon">
            <Users size={36} />
          </div>
          <h3 className="empty-state-title">No clubs match your criteria</h3>
          <p className="empty-state-text">
            We couldn&apos;t find any student society matching &quot;{debouncedSearchQuery}&quot; in
            category &quot;{selectedCategory}&quot;. Try clearing your filters or searching with a
            different term.
          </p>
          <button
            type="button"
            className="clubs-reset-btn"
            onClick={handleResetFilters}
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="clubs-cards-grid">
          {filteredAndSortedClubs.map((club) => (
            <ClubCard
              key={club.id}
              club={club}
              isMember={isMember(club.id)}
              onToggleMembership={handleToggleMembership}
            />
          ))}
        </div>
      )}

      {/* ── Leave Club Confirmation Modal ── */}
      <Modal
        isOpen={Boolean(clubToLeave)}
        onClose={handleCloseLeaveModal}
        title="Leave Club Confirmation"
        size="sm"
      >
        <div className="modal-leave-confirm-content">
          <p>
            Are you sure you want to cancel your membership for{' '}
            <strong>{clubToLeave?.name}</strong>?
          </p>
          <p className="modal-leave-subtext">
            You will no longer receive private club circulars, priority workshop invites, or voting
            rights in club elections. You can re-join anytime.
          </p>
          <div className="modal-leave-actions">
            <button
              type="button"
              className="modal-btn-cancel"
              onClick={handleCloseLeaveModal}
            >
              Keep Membership
            </button>
            <button
              type="button"
              className="modal-btn-confirm-leave"
              onClick={confirmLeaveClub}
            >
              Confirm Leave
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Toast Feedback Notification ── */}
      <Toast toast={toast} onClose={handleCloseToast} />
    </div>
  );
}

export default Clubs;
