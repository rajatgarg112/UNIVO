import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Pencil,
  Trash2,
  Calendar,
  Building2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import ComplaintModal from '../components/ComplaintModal';
import Toast from '../components/Toast';
import HostelStatCard from '../components/HostelStatCard';
import useDebounce from '../../../hooks/useDebounce';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import './HostelRequests.css';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const ITEMS_PER_PAGE = 6;

// Converts a complaint status string into one of the shared lowercase statuses
function normalizeStatus(status) {
  const lower = String(status || 'open').trim().toLowerCase();
  if (lower === 'pending' || lower === 'open') return 'open';
  if (lower === 'in progress' || lower === 'in_progress') return 'in_progress';
  if (lower === 'resolved') return 'resolved';
  if (lower === 'closed') return 'closed';
  return 'open';
}

// Returns a friendly display label for a shared complaint status
function getStatusLabel(status) {
  switch (status) {
    case 'in_progress':
      return 'In Progress';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return 'Closed';
    case 'open':
    default:
      return 'Open';
  }
}

// Returns the CSS badge class for a shared complaint status
function getStatusBadgeClass(status) {
  switch (status) {
    case 'resolved':
      return 'complaint-status-resolved';
    case 'closed':
      return 'complaint-status-closed';
    case 'in_progress':
      return 'complaint-status-progress';
    case 'open':
    default:
      return 'complaint-status-pending';
  }
}

// Formats an ISO timestamp string into a readable date and time for complaint cards
function formatDateTime(isoString) {
  if (!isoString) return 'Recent';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return String(isoString);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return String(isoString);
  }
}

// Displays student hostel complaints with search, status filtering, sorting, and shared CRUD actions
function HostelRequests() {
  const { user } = useAuth();
  const api = useUniversityData();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [complaintToEdit, setComplaintToEdit] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [toast, setToast] = useState(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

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
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Builds a lookup table mapping each room ID to its display room number
  const roomNumberById = useMemo(() => {
    if (!api || typeof api.getRooms !== 'function') {
      return {};
    }
    const rooms = api.getRooms();
    const map = {};
    for (const room of rooms) {
      if (room && room.id) {
        map[room.id] = room.roomNumber || '';
      }
    }
    return map;
  }, [api]);

  // Loads the logged-in student's complaints from shared data and attaches room numbers
  const complaints = useMemo(() => {
    if (!user || !user.id || !api || typeof api.getStudentComplaints !== 'function') {
      return [];
    }
    const rawComplaints = api.getStudentComplaints(user.id);
    return rawComplaints.map((item) => ({
      ...item,
      status: normalizeStatus(item.status),
      roomNumber: roomNumberById[item.roomId] || '',
    }));
  }, [api, user, roomNumberById]);

  // Calculates summary counts for the statistics cards using shared lowercase statuses
  const stats = useMemo(() => {
    return {
      total: complaints.length,
      open: complaints.filter((c) => c.status === 'open').length,
      inProgress: complaints.filter((c) => c.status === 'in_progress').length,
      resolved: complaints.filter((c) => c.status === 'resolved').length,
      closed: complaints.filter((c) => c.status === 'closed').length,
    };
  }, [complaints]);

  // Displays a toast notification with the given message and type
  function showToast(message, type = 'success') {
    setToast({ message, type });
  }

  // Opens the complaint modal in create mode
  function handleOpenCreateModal() {
    setComplaintToEdit(null);
    setIsModalOpen(true);
  }

  // Opens the complaint modal in edit mode only when the complaint is still open
  function handleOpenEditModal(complaint) {
    if (!complaint || complaint.status !== 'open') {
      return;
    }
    setComplaintToEdit(complaint);
    setIsModalOpen(true);
  }

  // Closes the complaint modal and clears the selected complaint
  function handleCloseModal() {
    setIsModalOpen(false);
    setComplaintToEdit(null);
  }

  // Creates a new complaint or updates an open complaint's description through the shared API
  function handleSaveComplaint(formData) {
    if (complaintToEdit) {
      if (!api || typeof api.updateComplaint !== 'function') {
        showToast(
          (api && api.error) || 'Complaint service is currently unavailable.',
          'error'
        );
        return;
      }

      const result = api.updateComplaint(complaintToEdit.id, {
        description: formData.description,
      });

      if (result && result.success) {
        showToast('Complaint updated successfully!', 'success');
        handleCloseModal();
      } else {
        showToast(
          (result && result.error) || 'Failed to update complaint.',
          'error'
        );
      }
      return;
    }

    if (!api || typeof api.createComplaint !== 'function') {
      showToast(
        (api && api.error) || 'Complaint service is currently unavailable.',
        'error'
      );
      return;
    }

    const result = api.createComplaint({
      title: formData.title,
      category: formData.category,
      description: formData.description,
    });

    if (result && result.success) {
      setCurrentPage(1);
      showToast('New complaint registered successfully!', 'success');
      handleCloseModal();
    } else {
      showToast(
        (result && result.error) || 'Failed to submit complaint.',
        'error'
      );
    }
  }

  // Deletes an open complaint after confirmation and reports any failure in a toast
  function handleDeleteComplaint(complaint) {
    if (!complaint || complaint.status !== 'open') {
      return;
    }

    const isConfirmed = window.confirm(
      `Are you sure you want to delete the complaint: "${complaint.title}"?`
    );
    if (!isConfirmed) {
      return;
    }

    if (!api || typeof api.deleteComplaint !== 'function') {
      showToast(
        (api && api.error) || 'Complaint service is currently unavailable.',
        'error'
      );
      return;
    }

    const result = api.deleteComplaint(complaint.id);
    if (result && result.success) {
      showToast('Complaint deleted successfully.', 'info');
    } else {
      showToast(
        (result && result.error) || 'Failed to delete complaint.',
        'error'
      );
    }
  }

  // Resets pagination to page 1 when search, status filter, or sort order changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery, statusFilter, sortBy]);

  // Filters complaints by search text and selected status
  const filteredComplaints = useMemo(() => {
    const cleanSearch = debouncedSearchQuery.toLowerCase().trim();
    return complaints.filter((complaint) => {
      const matchesSearch =
        !cleanSearch ||
        (complaint.title && complaint.title.toLowerCase().includes(cleanSearch)) ||
        (complaint.roomNumber &&
          complaint.roomNumber.toLowerCase().includes(cleanSearch));

      const matchesStatus =
        statusFilter === 'all' || complaint.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [complaints, debouncedSearchQuery, statusFilter]);

  // Sorts filtered complaints by createdAt timestamp without mutating the original list
  const sortedComplaints = useMemo(() => {
    return [...filteredComplaints].sort((a, b) => {
      const timeA = Date.parse(a.createdAt || '') || 0;
      const timeB = Date.parse(b.createdAt || '') || 0;

      if (sortBy === 'oldest') {
        return timeA - timeB;
      }
      return timeB - timeA;
    });
  }, [filteredComplaints, sortBy]);

  const totalPages = Math.ceil(sortedComplaints.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentComplaints = sortedComplaints.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );

  // Keeps currentPage within valid bounds after items are filtered or deleted
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    } else if (totalPages === 0 && currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  return (
    <div className="hostel-requests-page">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Complaint Modal (used for both Create & Edit) */}
      <ComplaintModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSaveComplaint}
        complaintToEdit={complaintToEdit}
      />

      {/* ── Page Header ── */}
      <div className="hostel-page-header">
        <div className="hostel-header-left">
          <div className="hostel-header-icon-box">
            <MessageSquare size={28} className="hostel-header-icon" />
          </div>
          <div className="hostel-header-text">
            <h1 className="hostel-page-title">Hostel Requests</h1>
            <p className="hostel-page-subtitle">
              Submit maintenance complaints, track issue resolution, and manage room requests.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="hostel-new-complaint-btn"
          onClick={handleOpenCreateModal}
        >
          <Plus size={18} />
          New Complaint
        </button>
      </div>

      {/* ── Statistics Summary Grid ── */}
      <div className="hostel-stats-grid">
        <HostelStatCard
          title="Total Complaints"
          value={stats.total}
          description="Logged requests across blocks"
        />
        <HostelStatCard
          title="Open"
          value={stats.open}
          description="Awaiting warden review"
        />
        <HostelStatCard
          title="In Progress"
          value={stats.inProgress}
          description="Under active maintenance"
        />
        <HostelStatCard
          title="Resolved / Closed"
          value={stats.resolved + stats.closed}
          description="Completed & closed tickets"
        />
      </div>

      {/* ── Requests Section ── */}
      <div className="hostel-section">
        <div className="hostel-section-header">
          <div>
            <h2 className="hostel-section-title">Submitted Complaints</h2>
            <p className="hostel-section-subtitle">
              View details, status progress, and updates on your maintenance tickets.
            </p>
          </div>
          <span className="hostel-badge-count">
            {sortedComplaints.length > 0
              ? `Page ${currentPage} of ${totalPages} • Showing ${currentComplaints.length} of ${sortedComplaints.length} Requests`
              : `0 of ${complaints.length} Requests`}
          </span>
        </div>

        {/* ── Controls Bar: Search, Status Filters & Sort ── */}
        <div className="hostel-controls-bar">
          {/* Search Input */}
          <div className="hostel-search-wrapper">
            <Search size={16} className="hostel-search-icon" />
            <input
              type="text"
              placeholder="Search by title or room (e.g. Fan, A-101)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="hostel-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="hostel-search-clear"
                onClick={() => setSearchQuery('')}
              >
                Clear
              </button>
            )}
          </div>

          {/* Status Filter Buttons */}
          <div className="hostel-filter-group">
            <Filter size={15} className="hostel-filter-icon" />
            <span className="hostel-filter-label">Status:</span>
            <div className="hostel-filter-pills">
              {STATUS_FILTERS.map((filterOption) => (
                <button
                  key={filterOption.value}
                  type="button"
                  className={`hostel-filter-pill ${statusFilter === filterOption.value ? 'active' : ''}`}
                  onClick={() => setStatusFilter(filterOption.value)}
                >
                  {filterOption.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sort By Dropdown */}
          <div className="hostel-sort-group">
            <ArrowUpDown size={15} className="hostel-sort-icon" />
            <label htmlFor="hostel-sort-select" className="hostel-sort-label">
              Sort:
            </label>
            <select
              id="hostel-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="hostel-sort-select"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {/* ── Complaints List Grid ── */}
        {sortedComplaints.length > 0 ? (
          <>
            <div className="hostel-complaints-list">
              {currentComplaints.map((complaint) => {
                const wardenNote = complaint.resolution || complaint.remarks;
                const hasExtraRemarks =
                  Boolean(complaint.resolution) &&
                  Boolean(complaint.remarks) &&
                  complaint.remarks !== complaint.resolution;

                return (
                  <div key={complaint.id} className="hostel-complaint-card">
                    {/* Card Top: Category, Room, and Status Badge */}
                    <div className="complaint-card-header">
                      <div className="complaint-meta-top">
                        <span className="complaint-category-pill">
                          {complaint.category}
                        </span>
                        <span className="complaint-room-tag">
                          Room {complaint.roomNumber || 'N/A'}
                        </span>
                      </div>

                      <div className="complaint-badges-group">
                        <span
                          className={`complaint-status-badge ${getStatusBadgeClass(complaint.status)}`}
                        >
                          <span className="complaint-status-dot" />
                          {getStatusLabel(complaint.status)}
                        </span>
                      </div>
                    </div>

                    {/* Card Middle: Title, Description & Warden Remarks */}
                    <div className="complaint-body">
                      <h3 className="complaint-title">{complaint.title}</h3>
                      <p className="complaint-desc">{complaint.description}</p>

                      {(wardenNote || complaint.resolvedAt) && (
                        <div className="complaint-remarks-box">
                          <div className="complaint-remarks-header">
                            <span className="complaint-remarks-label">
                              {complaint.resolution ? 'Warden Resolution' : 'Warden Remarks'}
                            </span>
                            {complaint.resolvedAt && (
                              <span className="complaint-remarks-date">
                                Resolved on {formatDateTime(complaint.resolvedAt)}
                              </span>
                            )}
                          </div>
                          {wardenNote && (
                            <p className="complaint-remarks-text">{wardenNote}</p>
                          )}
                          {hasExtraRemarks && (
                            <p className="complaint-remarks-subtext">
                              Closing remarks: {complaint.remarks}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Bottom: Date and Action Buttons */}
                    <div className="complaint-card-footer">
                      <div className="complaint-date-info">
                        <Calendar size={14} />
                        <span>Logged on {formatDateTime(complaint.createdAt)}</span>
                      </div>

                      {complaint.status === 'open' && (
                        <div className="complaint-actions-group">
                          <button
                            type="button"
                            className="complaint-action-btn complaint-edit-btn"
                            onClick={() => handleOpenEditModal(complaint)}
                            title="Edit complaint"
                          >
                            <Pencil size={14} />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            className="complaint-action-btn complaint-delete-btn"
                            onClick={() => handleDeleteComplaint(complaint)}
                            title="Delete complaint"
                          >
                            <Trash2 size={14} />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Pagination Controls ── */}
            {totalPages > 1 && (
              <div className="hostel-pagination">
                <button
                  type="button"
                  className="hostel-page-btn hostel-page-nav-btn"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>

                <div className="hostel-page-numbers">
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                    (pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        className={`hostel-page-btn hostel-page-num ${currentPage === pageNum ? 'active' : ''}`}
                        onClick={() => setCurrentPage(pageNum)}
                        aria-current={currentPage === pageNum ? 'page' : undefined}
                      >
                        {pageNum}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  className="hostel-page-btn hostel-page-nav-btn"
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  disabled={currentPage === totalPages}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          /* ── Empty State ── */
          <div className="hostel-empty-state">
            <Building2 size={40} className="hostel-empty-icon" />
            <h3 className="hostel-empty-title">No complaints found</h3>
            <p className="hostel-empty-desc">
              {complaints.length === 0
                ? "You haven't submitted any complaints yet. Click '+ New Complaint' to report an issue."
                : `No complaints match your search "${searchQuery}" or status filter.`}
            </p>
            {complaints.length > 0 ? (
              <button
                type="button"
                className="hostel-reset-btn"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                  setSortBy('newest');
                }}
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                className="hostel-reset-btn"
                onClick={handleOpenCreateModal}
              >
                + Raise Complaint
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default HostelRequests;
