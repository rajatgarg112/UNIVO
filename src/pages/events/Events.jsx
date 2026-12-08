import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Sparkles, CheckCircle2, History, Search, Link2 } from 'lucide-react';
import initialEvents from '../../data/events.json';
import EventCard from '../../components/events/EventCard';
import EventFilters from '../../components/events/EventFilters';
import EventRegistrationForm from '../../components/events/EventRegistrationForm';
import Modal from '../../components/ui/Modal/Modal';
import Toast from '../../components/ui/Toast/Toast';
import useEventRegistrations from '../../hooks/useEventRegistrations';
import useDebounce from '../../hooks/useDebounce';
import { useNotifications } from '../../context/NotificationContext';
import './Events.css';

const EVENT_CATEGORIES = ['All', 'Technical', 'Cultural', 'Sports', 'Entrepreneurship', 'Social Service'];
const VALID_TABS = ['upcoming', 'registered', 'past'];
const VALID_SORTS = ['date-asc', 'date-desc', 'title-asc', 'popular'];
const DEFAULT_TAB = 'upcoming';
const DEFAULT_CATEGORY = 'All';
const DEFAULT_SORT = 'date-asc';

// Validates the tab query parameter from the URL and defaults to 'upcoming' if invalid.
function getValidTab(rawTab) {
  if (rawTab && VALID_TABS.includes(rawTab.toLowerCase())) {
    return rawTab.toLowerCase();
  }
  return DEFAULT_TAB;
}

// Validates the category query parameter from the URL so unrecognized categories fall back to 'All'.
function getValidCategory(rawCategory) {
  if (!rawCategory) return DEFAULT_CATEGORY;
  const matched = EVENT_CATEGORIES.find(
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

// Renders the Events page title, description, copy-link button, and quick search button.
function EventsHeader({ onFocusSearch, onCopyLink }) {
  return (
    <div className="events-header-card">
      <div className="events-header-content">
        <div className="events-header-badge">
          <Sparkles size={14} />
          <span>Campus Activities</span>
        </div>
        <h1 className="page-title">Campus Events &amp; Hackathons</h1>
        <p className="page-subtitle">
          Discover hackathons, technical symposiums, cultural fests, sports leagues, and founder
          summits. Reserve your student passes early.
        </p>
      </div>

      <div className="events-header-actions">
        <button
          type="button"
          className="events-copy-link-btn"
          onClick={onCopyLink}
          title="Copy shareable link with current filters"
        >
          <Link2 size={16} />
          <span>Copy link to this view</span>
        </button>

        {/* Quick Search Focus Trigger (useRef) */}
        <button
          type="button"
          className="events-quick-search-trigger"
          onClick={onFocusSearch}
          title="Search events"
        >
          <Search size={16} />
          <span>Find Events</span>
        </button>
      </div>
    </div>
  );
}

// Renders the four summary stat cards at the top of the Events page.
function EventsStatsGrid({ stats }) {
  return (
    <div className="events-stats-grid">
      <div className="events-stat-card">
        <div className="stat-card-icon events-icon-blue">
          <CalendarDays size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.upcoming}</span>
          <span className="stat-card-label">Upcoming Events</span>
        </div>
      </div>

      <div className="events-stat-card">
        <div className="stat-card-icon events-icon-green">
          <CheckCircle2 size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.registered}</span>
          <span className="stat-card-label">Your Booked Passes</span>
        </div>
      </div>

      <div className="events-stat-card">
        <div className="stat-card-icon events-icon-purple">
          <Sparkles size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.total}</span>
          <span className="stat-card-label">Total Semester Events</span>
        </div>
      </div>

      <div className="events-stat-card">
        <div className="stat-card-icon events-icon-red">
          <History size={20} />
        </div>
        <div className="stat-card-info">
          <span className="stat-card-value">{stats.concluded}</span>
          <span className="stat-card-label">Concluded Events</span>
        </div>
      </div>
    </div>
  );
}

// Renders the empty state message and action button when no events match the current view.
function EventsEmptyState({ activeTab, onBrowseUpcoming, onResetFilters }) {
  return (
    <div className="events-empty-state">
      <div className="empty-state-icon">
        {activeTab === 'registered' ? (
          <CheckCircle2 size={36} />
        ) : (
          <CalendarDays size={36} />
        )}
      </div>
      <h3 className="empty-state-title">
        {activeTab === 'registered'
          ? 'No Registered Events Found'
          : 'No matching events found'}
      </h3>
      <p className="empty-state-text">
        {activeTab === 'registered'
          ? "You haven't registered for any events yet. Switch to the Upcoming tab to discover exciting hackathons and fests!"
          : `We couldn't find any events matching your search or filters in the ${activeTab} section.`}
      </p>
      {activeTab === 'registered' ? (
        <button
          type="button"
          className="events-reset-btn"
          onClick={onBrowseUpcoming}
        >
          Browse Upcoming Events
        </button>
      ) : (
        <button
          type="button"
          className="events-reset-btn"
          onClick={onResetFilters}
        >
          Reset Filters
        </button>
      )}
    </div>
  );
}

// Main Events page (/events) that syncs tab, search, category, and sort state with URL query params.
function Events() {
  // ── 1. URL Search Params & Debounced Search State ──
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = getValidTab(searchParams.get('tab'));
  const urlSearchQuery = searchParams.get('q') || '';
  const selectedCategory = getValidCategory(searchParams.get('category'));
  const sortBy = getValidSort(searchParams.get('sort'));

  // Local input keeps typing instant while debouncedSearchQuery updates the URL after 300ms.
  const [searchInput, setSearchInput] = useState(urlSearchQuery);
  const debouncedSearchQuery = useDebounce(searchInput, 300);
  const prevDebouncedQueryRef = useRef(debouncedSearchQuery);

  const [toast, setToast] = useState(null);
  const [waitlistEvent, setWaitlistEvent] = useState(null);
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);

  // ── 2. Custom Hook: Registrations & Waitlist synced with LocalStorage ──
  const { isRegistered, totalRegistered, getWaitlistPosition, joinWaitlist } =
    useEventRegistrations();
  const { addNotification } = useNotifications();

  // ── 3. DOM Reference (useRef) ──
  const searchInputRef = useRef(null);

  // Scrolls to the top and sets the page title when the Events page first mounts.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Campus Events & Activities | UNIVO';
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

  // ── 4. Derived Tab Counts (useMemo) ──
  // Counts upcoming, registered, and past events for the tab badges.
  const tabCounts = useMemo(() => {
    const upcomingCount = initialEvents.filter((event) => event.status !== 'Past').length;
    const pastCount = initialEvents.filter((event) => event.status === 'Past').length;

    return {
      upcoming: upcomingCount,
      registered: totalRegistered,
      past: pastCount,
    };
  }, [totalRegistered]);

  // ── 5. Filtering & Sorting Logic (useMemo) ──
  // Filters and sorts events based on active tab, category, debounced search, and sort order.
  const filteredAndSortedEvents = useMemo(() => {
    let result = [...initialEvents];

    // Step A: Filter by Active Tab
    if (activeTab === 'upcoming') {
      result = result.filter((event) => event.status !== 'Past');
    } else if (activeTab === 'past') {
      result = result.filter((event) => event.status === 'Past');
    } else if (activeTab === 'registered') {
      result = result.filter((event) => isRegistered(event.id));
    }

    // Step B: Filter by Category
    if (selectedCategory !== DEFAULT_CATEGORY) {
      result = result.filter(
        (event) => event.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // Step C: Filter by Debounced Search Query
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase().trim();
      result = result.filter(
        (event) =>
          event.title.toLowerCase().includes(query) ||
          event.organiser.toLowerCase().includes(query) ||
          event.venue.toLowerCase().includes(query) ||
          event.category.toLowerCase().includes(query)
      );
    }

    // Step D: Sort Events
    result.sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        case 'date-desc':
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        case 'title-asc':
          return a.title.localeCompare(b.title);
        case 'popular':
          return (b.registeredSeats || 0) - (a.registeredSeats || 0);
        default:
          return 0;
      }
    });

    return result;
  }, [activeTab, selectedCategory, debouncedSearchQuery, sortBy, isRegistered]);

  // Calculates summary statistics for the top metric cards.
  const stats = useMemo(() => {
    return {
      total: initialEvents.length,
      upcoming: initialEvents.filter((event) => event.status !== 'Past').length,
      registered: totalRegistered,
      concluded: initialEvents.filter((event) => event.status === 'Past').length,
    };
  }, [totalRegistered]);

  // ── 6. Memoized Handlers (useCallback) ──
  // Stores the selected tab in the URL query string so it survives refresh and Back navigation.
  const handleTabChange = useCallback(
    (tab) => {
      updateUrlParam('tab', tab, DEFAULT_TAB);
    },
    [updateUrlParam]
  );

  // Updates the controlled search input immediately while debounce handles the URL update.
  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
  }, []);

  // Stores the selected category in the URL query string.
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

  // Clears search, category, and sort URL params while preserving the active tab.
  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    const nextParams = new URLSearchParams();
    if (activeTab !== DEFAULT_TAB) {
      nextParams.set('tab', activeTab);
    }
    setSearchParams(nextParams);
    searchInputRef.current?.focus();
  }, [activeTab, setSearchParams]);

  // Switches back to the Upcoming tab when prompted from the Registered empty state.
  const handleBrowseUpcoming = useCallback(() => {
    handleTabChange(DEFAULT_TAB);
  }, [handleTabChange]);

  // Moves keyboard focus to the search input when clicking the header quick-search button.
  const handleFocusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  // Opens the waitlist modal for a full event when the user clicks "Join Waitlist" on a card.
  const handleOpenWaitlistModal = useCallback((event) => {
    setWaitlistEvent(event);
  }, []);

  // Closes the waitlist modal cleanly.
  const handleCloseWaitlistModal = useCallback(() => {
    setWaitlistEvent(null);
  }, []);

  // Submits the waitlist form, saves the user's waitlist position to LocalStorage, and notifies the user.
  const handleWaitlistSubmit = useCallback(
    (formData) => {
      if (!waitlistEvent) return;
      setIsSubmittingWaitlist(true);

      setTimeout(() => {
        const res = joinWaitlist(waitlistEvent, formData);
        setIsSubmittingWaitlist(false);

        if (res.success) {
          setWaitlistEvent(null);
          setToast({ message: res.message, type: 'success' });

          try {
            addNotification({
              title: `Waitlist Joined: ${waitlistEvent.title}`,
              message: `You are #${res.position} on the waitlist.`,
              type: 'event',
            });
          } catch {
            // Notification context optional safety
          }
        } else {
          setToast({ message: res.message, type: 'error' });
        }
      }, 250);
    },
    [waitlistEvent, joinWaitlist, addNotification]
  );

  // Copies the current browser URL (including active filters and tab) and displays Toast feedback.
  const handleCopyViewLink = useCallback(async () => {
    const copied = await copyTextToClipboard(window.location.href);
    if (copied) {
      setToast({ message: 'Link to this view copied to clipboard!', type: 'success' });
    } else {
      setToast({ message: 'Could not copy the link automatically.', type: 'error' });
    }
  }, []);

  // Clears the active toast message when dismissed or auto-closed.
  const handleCloseToast = useCallback(() => {
    setToast(null);
  }, []);

  return (
    <div className="events-page">
      {/* ── Page Header ── */}
      <EventsHeader onFocusSearch={handleFocusSearch} onCopyLink={handleCopyViewLink} />

      {/* ── Stat Metric Cards Grid ── */}
      <EventsStatsGrid stats={stats} />

      {/* ── Filters & Tabs Toolbar ── */}
      <EventFilters
        activeTab={activeTab}
        onTabChange={handleTabChange}
        counts={tabCounts}
        searchQuery={searchInput}
        onSearchChange={handleSearchChange}
        searchInputRef={searchInputRef}
        selectedCategory={selectedCategory}
        onCategoryChange={handleCategoryChange}
        categories={EVENT_CATEGORIES}
        sortBy={sortBy}
        onSortChange={handleSortChange}
        totalMatching={filteredAndSortedEvents.length}
        onResetFilters={handleResetFilters}
      />

      {/* ── Events Cards Grid ── */}
      {filteredAndSortedEvents.length === 0 ? (
        <EventsEmptyState
          activeTab={activeTab}
          onBrowseUpcoming={handleBrowseUpcoming}
          onResetFilters={handleResetFilters}
        />
      ) : (
        <div className="events-cards-grid">
          {filteredAndSortedEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered={isRegistered(event.id)}
              waitlistPosition={getWaitlistPosition(event.id)}
              onJoinWaitlist={handleOpenWaitlistModal}
            />
          ))}
        </div>
      )}

      {/* ── Waitlist Modal ── */}
      <Modal
        isOpen={Boolean(waitlistEvent)}
        onClose={handleCloseWaitlistModal}
        title={waitlistEvent ? `Join Waitlist: ${waitlistEvent.title}` : 'Join Waitlist'}
        size="md"
      >
        {waitlistEvent && (
          <EventRegistrationForm
            event={waitlistEvent}
            onSubmit={handleWaitlistSubmit}
            onCancel={handleCloseWaitlistModal}
            isSubmitting={isSubmittingWaitlist}
            isWaitlist
          />
        )}
      </Modal>

      {/* ── Toast Feedback Notification ── */}
      <Toast toast={toast} onClose={handleCloseToast} />
    </div>
  );
}

export default Events;
