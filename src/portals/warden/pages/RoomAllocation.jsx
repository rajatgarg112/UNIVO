import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenAllocationModal from '../components/WardenAllocationModal';
import { getRoomStatusVariant } from '../utils/wardenHelpers';
import '../warden.css';
import './RoomAllocation.css';

function isMaintenanceRoom(room) {
  return String(room?.status || '').toLowerCase() === 'maintenance';
}

function getBedStats(room) {
  const capacity = Number(room?.capacity) || 0;
  const occupiedBeds = Number(room?.occupiedBeds) || 0;
  const availableBeds = Math.max(capacity - occupiedBeds, 0);
  return { capacity, occupiedBeds, availableBeds };
}

function getTargetRoomValidation(room, selectedResidentEntry, alphaBlockId) {
  if (!room || room.blockId !== alphaBlockId) {
    return { eligible: false, reason: 'Outside Alpha Hostel' };
  }
  if (isMaintenanceRoom(room)) {
    return { eligible: false, reason: 'Under Maintenance' };
  }
  const { capacity, availableBeds } = getBedStats(room);
  if (capacity <= 0 || availableBeds <= 0) {
    return { eligible: false, reason: 'Room Full (0 beds)' };
  }
  if (selectedResidentEntry && room.id === selectedResidentEntry.room.id) {
    return { eligible: false, reason: 'Current Room' };
  }
  return { eligible: true, reason: '' };
}

/**
 * Warden Room Allocation page.
 * Performs intra-Alpha room transfers strictly via api.allocateRoom(studentId, roomId).
 */
export default function RoomAllocation() {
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
          title="Loading Room Allocation"
          description="Fetching Alpha Hostel rooms and resident records from shared storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load shared hostel data"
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

  const requiredMethods = ['getHostelBlocks', 'getRooms', 'getResidents', 'allocateRoom'];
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

  const allBlocks = api.getHostelBlocks();
  const assignedBlock =
    (user?.id === 'WAR001'
      ? allBlocks.find((block) => block.id === 'alpha')
      : allBlocks[0]) || null;

  if (!assignedBlock) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="empty"
          title="No assigned hostel block"
          description="No Alpha Hostel block record was returned for your Warden account."
        />
      </div>
    );
  }

  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);
  const residents = api.getResidents();

  return (
    <RoomAllocationContent
      api={api}
      assignedBlock={assignedBlock}
      rooms={rooms}
      residents={residents}
      onRefresh={handleRetry}
    />
  );
}

function RoomAllocationContent({ api, assignedBlock, rooms, residents, onRefresh }) {
  const [residentSearch, setResidentSearch] = useState('');
  const [selectedResidentId, setSelectedResidentId] = useState(null);
  const [selectedTargetRoomId, setSelectedTargetRoomId] = useState(null);

  const [floorFilter, setFloorFilter] = useState('All');
  const [roomTypeFilter, setRoomTypeFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [verificationWarning, setVerificationWarning] = useState('');
  const [transferBanner, setTransferBanner] = useState(null);
  const [toast, setToast] = useState(null);

  // Only include residents resolved to an Alpha Hostel room with valid positive occupancy
  const eligibleResidents = useMemo(() => {
    return residents
      .map((resident) => {
        const currentRoom =
          rooms.find(
            (room) =>
              room.blockId === assignedBlock.id &&
              (room.id === resident.roomId || room.roomNumber === resident.hostelRoom),
          ) || null;
        if (!currentRoom) return null;
        const { occupiedBeds } = getBedStats(currentRoom);
        if (occupiedBeds <= 0) return null;
        return { resident, room: currentRoom };
      })
      .filter(Boolean);
  }, [residents, rooms, assignedBlock.id]);

  const selectedResidentEntry = useMemo(
    () => eligibleResidents.find((entry) => entry.resident.id === selectedResidentId) || null,
    [eligibleResidents, selectedResidentId],
  );

  const selectedTargetRoom = useMemo(
    () => rooms.find((room) => room.id === selectedTargetRoomId) || null,
    [rooms, selectedTargetRoomId],
  );

  const stats = useMemo(() => {
    const totalRooms = rooms.length;
    const maintenanceRooms = rooms.filter(isMaintenanceRoom).length;
    const availableRooms = rooms.filter(
      (room) => !isMaintenanceRoom(room) && getBedStats(room).availableBeds > 0,
    ).length;
    const occupiedRooms = rooms.filter((room) => {
      const { capacity, availableBeds } = getBedStats(room);
      return !isMaintenanceRoom(room) && capacity > 0 && availableBeds === 0;
    }).length;
    const totalAvailableBeds = rooms.reduce(
      (sum, room) => sum + (isMaintenanceRoom(room) ? 0 : getBedStats(room).availableBeds),
      0,
    );

    return {
      totalRooms,
      availableRooms,
      occupiedRooms,
      maintenanceRooms,
      eligibleResidentsCount: eligibleResidents.length,
      totalAvailableBeds,
    };
  }, [rooms, eligibleResidents.length]);

  const filteredResidents = useMemo(() => {
    const query = residentSearch.trim().toLowerCase();
    if (!query) return eligibleResidents;
    return eligibleResidents.filter(({ resident, room }) => {
      return (
        String(resident.name || '').toLowerCase().includes(query) ||
        String(resident.id || '').toLowerCase().includes(query) ||
        String(resident.rollNo || '').toLowerCase().includes(query) ||
        String(room.roomNumber || '').toLowerCase().includes(query)
      );
    });
  }, [eligibleResidents, residentSearch]);

  const availableFloors = useMemo(() => {
    const set = new Set(
      rooms.map((room) => room.floor).filter((floor) => floor !== undefined && floor !== null),
    );
    return [...set].sort((a, b) => Number(a) - Number(b));
  }, [rooms]);

  const availableRoomTypes = useMemo(() => {
    const set = new Set(rooms.map((room) => room.category || room.acType).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      if (floorFilter !== 'All' && String(room.floor) !== String(floorFilter)) {
        return false;
      }
      const roomType = room.category || room.acType || '';
      if (roomTypeFilter !== 'All' && roomType !== roomTypeFilter) {
        return false;
      }
      if (availabilityFilter === 'Eligible') {
        return getTargetRoomValidation(room, selectedResidentEntry, assignedBlock.id).eligible;
      }
      if (availabilityFilter === 'Full') {
        return !isMaintenanceRoom(room) && getBedStats(room).availableBeds === 0;
      }
      if (availabilityFilter === 'Maintenance') {
        return isMaintenanceRoom(room);
      }
      return true;
    });
  }, [
    rooms,
    floorFilter,
    roomTypeFilter,
    availabilityFilter,
    selectedResidentEntry,
    assignedBlock.id,
  ]);

  const hasRoomFilters =
    floorFilter !== 'All' || roomTypeFilter !== 'All' || availabilityFilter !== 'All';

  const resetRoomFilters = () => {
    setFloorFilter('All');
    setRoomTypeFilter('All');
    setAvailabilityFilter('All');
  };

  const handleSelectResident = (entry) => {
    setSelectedResidentId(entry.resident.id);
    setModalError('');
    setVerificationWarning('');
    setTransferBanner(null);
    if (selectedTargetRoomId === entry.room.id) {
      setSelectedTargetRoomId(null);
    }
  };

  const handleSelectTargetRoom = (room) => {
    const check = getTargetRoomValidation(room, selectedResidentEntry, assignedBlock.id);
    if (!check.eligible) {
      setToast({ message: `Cannot select Room ${room.roomNumber}: ${check.reason}.`, type: 'warning' });
      return;
    }
    setSelectedTargetRoomId(room.id);
    setModalError('');
    setVerificationWarning('');
    setTransferBanner(null);
  };

  const handleOpenConfirm = () => {
    if (!selectedResidentEntry || !selectedTargetRoom) return;
    const check = getTargetRoomValidation(
      selectedTargetRoom,
      selectedResidentEntry,
      assignedBlock.id,
    );
    if (!check.eligible) {
      setToast({ message: check.reason, type: 'error' });
      return;
    }
    setModalError('');
    setVerificationWarning('');
    setIsConfirmOpen(true);
  };

  const handleReconcileRefresh = () => {
    onRefresh();
    setIsConfirmOpen(false);
    setVerificationWarning('');
    setSelectedTargetRoomId(null);
  };

  const handleConfirmAllocation = () => {
    if (!selectedResidentEntry || !selectedTargetRoom || isSubmitting) return;

    const validation = getTargetRoomValidation(
      selectedTargetRoom,
      selectedResidentEntry,
      assignedBlock.id,
    );
    if (!validation.eligible) {
      setModalError(validation.reason);
      return;
    }

    const { resident, room: sourceRoom } = selectedResidentEntry;
    const beforeSourceOccupied = Number(sourceRoom.occupiedBeds);
    const beforeTargetOccupied = Number(selectedTargetRoom.occupiedBeds);

    setIsSubmitting(true);
    setModalError('');
    setVerificationWarning('');

    const result = api.allocateRoom(resident.id, selectedTargetRoom.id);

    if (!result?.success) {
      const errorMessage = result?.error || 'Room allocation request failed.';
      setIsSubmitting(false);
      setModalError(errorMessage);
      setTransferBanner({ type: 'error', title: 'Allocation Failed', message: errorMessage });
      setToast({ message: errorMessage, type: 'error' });
      return;
    }

    // Re-read shared API state to verify updated student room and bed counts
    const updatedRooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);
    const updatedResidents = api.getResidents();

    const updatedStudent = updatedResidents.find((item) => item.id === resident.id);
    const afterSource = updatedRooms.find((room) => room.id === sourceRoom.id);
    const afterTarget = updatedRooms.find((room) => room.id === selectedTargetRoom.id);

    const studentUpdated = Boolean(
      updatedStudent &&
      updatedStudent.roomId === selectedTargetRoom.id &&
      updatedStudent.hostelRoom === selectedTargetRoom.roomNumber,
    );
    const occupancyVerified = Boolean(
      afterSource &&
      afterTarget &&
      Number(afterSource.occupiedBeds) === beforeSourceOccupied - 1 &&
      Number(afterTarget.occupiedBeds) === beforeTargetOccupied + 1,
    );

    setIsSubmitting(false);

    if (!studentUpdated || !occupancyVerified) {
      const mismatchedChecks = [
        !studentUpdated ? 'student room assignment' : null,
        !occupancyVerified ? 'room bed occupancy counts' : null,
      ].filter(Boolean);
      const warningMsg =
        `The allocation API returned success (changes may already be saved), but the UI could not verify ${mismatchedChecks.join(' and ')}. ` +
        'Use Refresh & Reconcile Data to reload the current state without repeating the transfer.';

      setVerificationWarning(warningMsg);
      setTransferBanner({
        type: 'warning',
        title: 'Allocation Verification Pending',
        message: warningMsg,
      });
      setToast({ message: warningMsg, type: 'warning' });
      return;
    }

    setIsConfirmOpen(false);
    setSelectedTargetRoomId(null);

    const summaryMsg =
      `Transferred ${resident.name || resident.id} from Room ${sourceRoom.roomNumber} to Room ${selectedTargetRoom.roomNumber}. ` +
      `Verified: ${sourceRoom.roomNumber} (${afterSource.occupiedBeds}/${afterSource.capacity}) and ${selectedTargetRoom.roomNumber} (${afterTarget.occupiedBeds}/${afterTarget.capacity}).`;

    setTransferBanner({
      type: 'success',
      title: 'Room Transfer Completed',
      message: summaryMsg,
    });
    setToast({ message: summaryMsg, type: 'success' });
  };

  return (
    <div className="warden-page">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <ClipboardList size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Room Allocation</h1>
            <p className="warden-page-subtitle">
              Transfer eligible {assignedBlock.name} residents between available rooms.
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

      {/* Summary Statistics */}
      <section className="warden-alloc-stats-grid" aria-label="Alpha Hostel room allocation summary">
        <WardenStatCard
          title="Total Rooms"
          value={stats.totalRooms}
          description={`In ${assignedBlock.name}`}
          icon={DoorOpen}
        />
        <WardenStatCard
          title="Available Rooms"
          value={stats.availableRooms}
          description={`${stats.totalAvailableBeds} open bed${stats.totalAvailableBeds === 1 ? '' : 's'}`}
          icon={CheckCircle2}
          tone="success"
        />
        <WardenStatCard
          title="Occupied Rooms"
          value={stats.occupiedRooms}
          description="At full bed capacity"
          icon={BedDouble}
          tone="info"
        />
        <WardenStatCard
          title="Eligible Residents"
          value={stats.eligibleResidentsCount}
          description="Resolved in Alpha Hostel"
          icon={Users}
          tone={stats.eligibleResidentsCount > 0 ? 'success' : 'warning'}
        />
        <WardenStatCard
          title="Under Maintenance"
          value={stats.maintenanceRooms}
          description="Blocked from allocation"
          icon={Wrench}
          tone={stats.maintenanceRooms > 0 ? 'warning' : 'default'}
        />
      </section>

      {transferBanner && (
        <div
          className={`warden-alloc-banner tone-${transferBanner.type}`}
          role={transferBanner.type === 'error' || transferBanner.type === 'warning' ? 'alert' : 'status'}
        >
          <div className="warden-alloc-banner-content">
            {transferBanner.type === 'error' ? (
              <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : transferBanner.type === 'warning' ? (
              <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <h2 className="warden-alloc-banner-title">{transferBanner.title}</h2>
              <p className="warden-alloc-banner-desc">{transferBanner.message}</p>
              {transferBanner.type === 'warning' && (
                <div className="warden-state-actions">
                  <button type="button" className="warden-btn" onClick={handleReconcileRefresh}>
                    <RefreshCw size={14} />
                    Refresh Data
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            className="warden-search-clear"
            onClick={() => setTransferBanner(null)}
            aria-label="Dismiss notification banner"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Selected Transfer Flow Bar */}
      <section className="warden-alloc-selection-bar" aria-label="Pending transfer selection">
        <div className="warden-alloc-flow">
          <div className="warden-alloc-pill-box">
            <span className="warden-alloc-pill-label">1. Selected Resident</span>
            <span className="warden-alloc-pill-val">
              {selectedResidentEntry
                ? `${selectedResidentEntry.resident.name} (${selectedResidentEntry.resident.id})`
                : 'None selected'}
            </span>
          </div>

          <ArrowRight size={18} className="warden-alloc-arrow-icon" aria-hidden="true" />

          <div className="warden-alloc-pill-box">
            <span className="warden-alloc-pill-label">Current Room</span>
            <span className="warden-alloc-pill-val">
              {selectedResidentEntry ? `Room ${selectedResidentEntry.room.roomNumber}` : '—'}
            </span>
          </div>

          <ArrowRight size={18} className="warden-alloc-arrow-icon" aria-hidden="true" />

          <div className="warden-alloc-pill-box">
            <span className="warden-alloc-pill-label">2. Target Room</span>
            <span className="warden-alloc-pill-val">
              {selectedTargetRoom ? `Room ${selectedTargetRoom.roomNumber}` : 'None selected'}
            </span>
          </div>
        </div>

        <div className="warden-alloc-bar-actions">
          {(selectedResidentEntry || selectedTargetRoom) && (
            <button
              type="button"
              className="warden-btn"
              onClick={() => {
                setSelectedResidentId(null);
                setSelectedTargetRoomId(null);
              }}
            >
              Clear Selection
            </button>
          )}
          <button
            type="button"
            className="warden-btn warden-btn-primary"
            disabled={!selectedResidentEntry || !selectedTargetRoom}
            onClick={handleOpenConfirm}
          >
            <CheckCircle2 size={15} />
            Review &amp; Confirm Transfer
          </button>
        </div>
      </section>

      {/* Main Two-Column Allocation Workspace */}
      <div className="warden-alloc-workspace">
        {/* Step 1: Eligible Residents */}
        <section className="warden-card" aria-labelledby="alloc-residents-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="alloc-residents-heading" className="warden-card-title">
                <Users size={18} />
                Select Resident ({filteredResidents.length})
              </h2>
              <p className="warden-card-subtitle">
                Resolved {assignedBlock.name} residents eligible for room transfer.
              </p>
            </div>
          </div>

          <div className="warden-alloc-search">
            <span className="warden-search-icon" aria-hidden="true">
              <Search size={15} />
            </span>
            <input
              type="text"
              className="warden-input"
              placeholder="Search by student name, ID, roll no, or room..."
              aria-label="Search eligible residents"
              value={residentSearch}
              onChange={(event) => setResidentSearch(event.target.value)}
            />
            {residentSearch && (
              <button
                type="button"
                className="warden-search-clear"
                onClick={() => setResidentSearch('')}
                aria-label="Clear resident search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {eligibleResidents.length === 0 ? (
            <WardenStateNotice
              variant="empty"
              title="No eligible Alpha Hostel residents"
              description="api.getResidents() returned 0 students resolved to Alpha Hostel rooms (A-101 through A-105) with active occupancy. Unresolved seed records cannot be transferred until student room data is reconciled."
            />
          ) : filteredResidents.length === 0 ? (
            <WardenStateNotice
              variant="empty"
              title="No matching residents"
              description="No eligible Alpha Hostel residents match your search query."
              action={(
                <button
                  type="button"
                  className="warden-btn"
                  onClick={() => setResidentSearch('')}
                >
                  <RotateCcw size={14} />
                  Clear Search
                </button>
              )}
            />
          ) : (
            <div className="warden-alloc-list">
              {filteredResidents.map((entry) => {
                const { resident, room } = entry;
                const isSelected = selectedResidentId === resident.id;
                return (
                  <button
                    key={resident.id}
                    type="button"
                    className={`warden-alloc-resident-card${isSelected ? ' selected' : ''}`}
                    onClick={() => handleSelectResident(entry)}
                    aria-pressed={isSelected}
                  >
                    <div className="warden-alloc-res-top">
                      <div>
                        <span className="warden-alloc-res-name">{resident.name || resident.id}</span>
                        <span className="warden-alloc-res-meta">
                          {[resident.id, resident.rollNo, resident.department].filter(Boolean).join(' • ')}
                        </span>
                      </div>
                      <Badge variant={isSelected ? 'purple' : 'info'} size="sm" dot>
                        Room {room.roomNumber}
                      </Badge>
                    </div>
                    <div className="warden-alloc-res-foot">
                      <span>
                        Current: <strong>{room.blockName || assignedBlock.name}</strong>
                        {room.floor !== undefined && room.floor !== null ? ` • Floor ${room.floor}` : ''}
                      </span>
                      <span>
                        Occupancy: {room.occupiedBeds}/{room.capacity} beds
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 2: Target Room Selection */}
        <section className="warden-card" aria-labelledby="alloc-rooms-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="alloc-rooms-heading" className="warden-card-title">
                <DoorOpen size={18} />
                Select Target Room ({filteredRooms.length})
              </h2>
              <p className="warden-card-subtitle">
                Maintenance, full, and current rooms are strictly blocked from selection.
              </p>
            </div>
          </div>

          {rooms.length === 0 ? (
            <WardenStateNotice
              variant="empty"
              title="No rooms available in Alpha Hostel"
              description="api.getRooms() returned 0 rooms for Alpha Hostel."
            />
          ) : (
            <>
              <div className="warden-controls-bar">
                <div className="warden-filters-group">
                  {availableFloors.length > 0 && (
                    <select
                      className="warden-select"
                      aria-label="Filter target rooms by floor"
                      value={floorFilter}
                      onChange={(event) => setFloorFilter(event.target.value)}
                    >
                      <option value="All">All Floors</option>
                      {availableFloors.map((floor) => (
                        <option key={floor} value={String(floor)}>
                          Floor {floor}
                        </option>
                      ))}
                    </select>
                  )}

                  {availableRoomTypes.length > 0 && (
                    <select
                      className="warden-select"
                      aria-label="Filter target rooms by type"
                      value={roomTypeFilter}
                      onChange={(event) => setRoomTypeFilter(event.target.value)}
                    >
                      <option value="All">All Room Types</option>
                      {availableRoomTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    className="warden-select"
                    aria-label="Filter target rooms by availability"
                    value={availabilityFilter}
                    onChange={(event) => setAvailabilityFilter(event.target.value)}
                  >
                    <option value="All">All Availability</option>
                    <option value="Eligible">Eligible for Transfer</option>
                    <option value="Full">Full Rooms</option>
                    <option value="Maintenance">Under Maintenance</option>
                  </select>
                </div>

                {hasRoomFilters && (
                  <button type="button" className="warden-btn" onClick={resetRoomFilters}>
                    <RotateCcw size={14} />
                    Reset
                  </button>
                )}
              </div>

              {filteredRooms.length === 0 ? (
                <WardenStateNotice
                  variant="empty"
                  title="No rooms match your filters"
                  description="Adjust or reset the floor, room type, or availability filters."
                  action={(
                    <button type="button" className="warden-btn" onClick={resetRoomFilters}>
                      <RotateCcw size={14} />
                      Reset Filters
                    </button>
                  )}
                />
              ) : (
                <div className="warden-alloc-rooms-grid">
                  {filteredRooms.map((room) => {
                    const { capacity, occupiedBeds, availableBeds } = getBedStats(room);
                    const check = getTargetRoomValidation(
                      room,
                      selectedResidentEntry,
                      assignedBlock.id,
                    );
                    const isSelected = selectedTargetRoomId === room.id;

                    return (
                      <article
                        key={room.id}
                        className={`warden-alloc-room-card ${check.eligible ? 'eligible' : 'blocked'}${isSelected ? ' selected' : ''}`}
                      >
                        <div className="warden-room-top">
                          <span className="warden-room-num">Room {room.roomNumber}</span>
                          {room.status && (
                            <Badge variant={getRoomStatusVariant(room.status)} size="sm" dot>
                              {room.status}
                            </Badge>
                          )}
                        </div>

                        <p className="warden-room-meta">
                          {[
                            room.blockName || assignedBlock.name,
                            room.floor !== undefined && room.floor !== null
                              ? `Floor ${room.floor}`
                              : null,
                            room.category || room.acType || null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>

                        <div className="warden-alloc-room-specs">
                          <div className="warden-alloc-spec-chip">
                            <span className="warden-alloc-spec-lbl">Occupied</span>
                            <span className="warden-alloc-spec-val">{occupiedBeds}</span>
                          </div>
                          <div className="warden-alloc-spec-chip">
                            <span className="warden-alloc-spec-lbl">Capacity</span>
                            <span className="warden-alloc-spec-val">{capacity}</span>
                          </div>
                          <div className="warden-alloc-spec-chip">
                            <span className="warden-alloc-spec-lbl">Available</span>
                            <span className="warden-alloc-spec-val">{availableBeds}</span>
                          </div>
                        </div>

                        <div className="warden-alloc-room-action">
                          {!check.eligible ? (
                            <span className="warden-alloc-block-reason">
                              <ShieldAlert size={14} />
                              {check.reason}
                            </span>
                          ) : (
                            <span className="warden-room-meta">
                              {availableBeds} bed{availableBeds === 1 ? '' : 's'} ready
                            </span>
                          )}

                          <button
                            type="button"
                            className={`warden-btn${isSelected ? ' warden-btn-primary' : ''}`}
                            disabled={!check.eligible}
                            onClick={() => handleSelectTargetRoom(room)}
                          >
                            {isSelected ? 'Selected' : 'Select Room'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <WardenAllocationModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        residentEntry={selectedResidentEntry}
        targetRoom={selectedTargetRoom}
        onConfirm={handleConfirmAllocation}
        onReconcileRefresh={handleReconcileRefresh}
        isSubmitting={isSubmitting}
        submitError={modalError}
        verificationWarning={verificationWarning}
      />
    </div>
  );
}
