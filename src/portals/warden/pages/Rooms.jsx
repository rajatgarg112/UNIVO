import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  DoorOpen,
  Eye,
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  Search,
  TableProperties,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenRoomModal from '../components/WardenRoomModal';
import { getRoomStatusVariant } from '../utils/wardenHelpers';
import '../warden.css';

const STATUS_ORDER = ['Available', 'Occupied', 'Maintenance'];

/**
 * Warden Rooms Management page (Milestone 2).
 * Scoped strictly to Alpha Hostel (`alpha`) via useUniversityData().
 */
export default function Rooms() {
  const { user } = useAuth();
  const api = useUniversityData();

  const [searchQuery, setSearchQuery] = useState('');
  const [floorFilter, setFloorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('table');
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [, setRefreshTick] = useState(0);

  const handleRetry = () => {
    window.dispatchEvent(new Event('storage'));
    setRefreshTick((tick) => tick + 1);
  };

  const isLoading = !api || (!api.error && typeof api.getRooms !== 'function');

  if (isLoading) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="loading"
          title="Loading rooms inventory"
          description="Retrieving Alpha Hostel room records from shared storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load rooms data"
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

  const allBlocks = typeof api.getHostelBlocks === 'function' ? api.getHostelBlocks() : [];
  const assignedBlock =
    (user?.id === 'WAR001'
      ? allBlocks.find((block) => block.id === 'alpha')
      : allBlocks[0]) || null;

  if (!assignedBlock) {
    return (
      <div className="warden-page">
        <header className="warden-page-header">
          <div className="warden-header-left">
            <div className="warden-header-icon" aria-hidden="true">
              <DoorOpen size={24} />
            </div>
            <div className="warden-header-text">
              <h1 className="warden-page-title">Rooms Management</h1>
              <p className="warden-page-subtitle">
                Manage and monitor rooms in your assigned hostel block.
              </p>
            </div>
          </div>
        </header>
        <WardenStateNotice
          variant="empty"
          title="No assigned hostel block"
          description="No Alpha Hostel block record was returned for your Warden account."
        />
      </div>
    );
  }

  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);
  const residents = typeof api.getResidents === 'function' ? api.getResidents() : [];

  return (
    <RoomsContent
      assignedBlock={assignedBlock}
      rooms={rooms}
      residents={residents}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      floorFilter={floorFilter}
      setFloorFilter={setFloorFilter}
      statusFilter={statusFilter}
      setStatusFilter={setStatusFilter}
      viewMode={viewMode}
      setViewMode={setViewMode}
      selectedRoom={selectedRoom}
      setSelectedRoom={setSelectedRoom}
    />
  );
}

function RoomsContent({
  assignedBlock,
  rooms,
  residents,
  searchQuery,
  setSearchQuery,
  floorFilter,
  setFloorFilter,
  statusFilter,
  setStatusFilter,
  viewMode,
  setViewMode,
  selectedRoom,
  setSelectedRoom,
}) {
  const hasFloorData = useMemo(
    () => rooms.some((room) => room.floor !== undefined && room.floor !== null),
    [rooms],
  );
  const hasRoomTypeData = useMemo(
    () => rooms.some((room) => Boolean(room.category || room.acType)),
    [rooms],
  );
  const hasOccupancyData = useMemo(
    () => rooms.some((room) => room.occupiedBeds !== undefined && room.occupiedBeds !== null),
    [rooms],
  );
  const hasCapacityData = useMemo(
    () => rooms.some((room) => room.capacity !== undefined && room.capacity !== null),
    [rooms],
  );
  const hasStatusData = useMemo(
    () => rooms.some((room) => Boolean(room.status)),
    [rooms],
  );

  const availableFloors = useMemo(() => {
    const unique = new Set(
      rooms
        .map((room) => room.floor)
        .filter((floor) => floor !== undefined && floor !== null),
    );
    return [...unique].sort((a, b) => Number(a) - Number(b));
  }, [rooms]);

  const availableStatuses = useMemo(() => {
    const present = new Set(rooms.map((room) => room.status).filter(Boolean));
    const ordered = STATUS_ORDER.filter((status) => present.has(status));
    const extras = [...present].filter((status) => !STATUS_ORDER.includes(status));
    return [...ordered, ...extras];
  }, [rooms]);

  const metrics = useMemo(() => {
    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter(
      (room) => String(room.status || '').toLowerCase() === 'occupied',
    ).length;
    const availableRooms = rooms.filter(
      (room) => String(room.status || '').toLowerCase() === 'available',
    ).length;
    const totalCapacity = rooms.reduce((sum, room) => sum + (Number(room.capacity) || 0), 0);
    const totalOccupiedBeds = rooms.reduce((sum, room) => sum + (Number(room.occupiedBeds) || 0), 0);
    const occupancyPct = totalCapacity > 0 ? Math.round((totalOccupiedBeds / totalCapacity) * 100) : 0;

    return {
      totalRooms,
      occupiedRooms,
      availableRooms,
      totalCapacity,
      totalOccupiedBeds,
      occupancyPct,
    };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (query && !String(room.roomNumber || '').toLowerCase().includes(query)) {
        return false;
      }
      if (hasFloorData && floorFilter !== 'All' && String(room.floor) !== String(floorFilter)) {
        return false;
      }
      if (statusFilter !== 'All' && room.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [rooms, searchQuery, hasFloorData, floorFilter, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || floorFilter !== 'All' || statusFilter !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setFloorFilter('All');
    setStatusFilter('All');
  };

  const selectedRoomResidents = useMemo(() => {
    if (!selectedRoom) return [];
    return residents.filter(
      (resident) =>
        resident.roomId === selectedRoom.id ||
        resident.hostelRoom === selectedRoom.roomNumber,
    );
  }, [selectedRoom, residents]);

  const handleRowKeyDown = (event, room) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedRoom(room);
    }
  };

  return (
    <div className="warden-page">
      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <DoorOpen size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Rooms Management</h1>
            <p className="warden-page-subtitle">
              Manage and monitor rooms, capacities, and availability in {assignedBlock.name}.
            </p>
          </div>
        </div>
        <div className="warden-header-meta">
          <Badge variant="purple" dot>
            <Building2 size={12} style={{ marginRight: 6 }} />
            {assignedBlock.name} ({assignedBlock.id})
          </Badge>
        </div>
      </header>

      <section className="warden-stats-grid" aria-label="Rooms summary metrics">
        <WardenStatCard
          title="Total Rooms"
          value={metrics.totalRooms}
          description={`All rooms registered in ${assignedBlock.name}`}
          icon={DoorOpen}
        />
        <WardenStatCard
          title="Occupied Rooms"
          value={metrics.occupiedRooms}
          description="Rooms currently at occupied status"
          icon={BedDouble}
          tone="info"
        />
        <WardenStatCard
          title="Available Rooms"
          value={metrics.availableRooms}
          description="Rooms open for allocation"
          icon={CheckCircle2}
          tone="success"
        />
        <WardenStatCard
          title="Total Occupancy"
          value={`${metrics.totalOccupiedBeds} / ${metrics.totalCapacity}`}
          description={`${metrics.occupancyPct}% of total bed capacity`}
          icon={Building2}
          tone="warning"
        />
      </section>

      <section className="warden-card" aria-labelledby="rooms-directory-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="rooms-directory-heading" className="warden-card-title">
              <DoorOpen size={18} />
              {assignedBlock.name} Rooms ({filteredRooms.length}
              {filteredRooms.length !== rooms.length ? ` of ${rooms.length}` : ''})
            </h2>
            <p className="warden-card-subtitle">
              Click any room to inspect its full specifications.
            </p>
          </div>

          <div className="warden-view-toggle" role="group" aria-label="Rooms layout view">
            <button
              type="button"
              className={`warden-view-btn${viewMode === 'table' ? ' active' : ''}`}
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
            >
              <TableProperties size={14} />
              Table
            </button>
            <button
              type="button"
              className={`warden-view-btn${viewMode === 'grid' ? ' active' : ''}`}
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
            >
              <LayoutGrid size={14} />
              Grid
            </button>
          </div>
        </div>

        {rooms.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No rooms exist in Alpha Hostel"
            description="api.getRooms() returned 0 room records for Alpha Hostel."
          />
        ) : (
          <>
            <div className="warden-controls-bar">
              <div className="warden-filters-group">
                <div className="warden-search-box">
                  <span className="warden-search-icon" aria-hidden="true">
                    <Search size={15} />
                  </span>
                  <input
                    type="text"
                    className="warden-input"
                    placeholder="Search by room number (e.g. A-101)..."
                    aria-label="Search by room number"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="warden-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear room search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {hasFloorData && (
                  <select
                    className="warden-select"
                    aria-label="Filter by floor"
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

                {availableStatuses.length > 0 && (
                  <select
                    className="warden-select"
                    aria-label="Filter by availability status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="All">All Statuses</option>
                    {availableStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {hasActiveFilters && (
                <button type="button" className="warden-btn" onClick={resetFilters}>
                  <RotateCcw size={14} />
                  Reset Filters
                </button>
              )}
            </div>

            {filteredRooms.length === 0 ? (
              <WardenStateNotice
                variant="empty"
                title="No rooms match your filters"
                description="Try clearing the room number search or changing the floor and status filters."
                action={(
                  <button type="button" className="warden-btn" onClick={resetFilters}>
                    <RotateCcw size={14} />
                    Reset Filters
                  </button>
                )}
              />
            ) : viewMode === 'table' ? (
              <div className="warden-residents-table-wrap">
                <table className="warden-table">
                  <thead>
                    <tr>
                      <th>Room Number</th>
                      {hasFloorData && <th>Floor</th>}
                      {hasRoomTypeData && <th>Room Type</th>}
                      {hasOccupancyData && <th>Occupancy</th>}
                      {hasCapacityData && <th>Capacity</th>}
                      {hasStatusData && <th>Status</th>}
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRooms.map((room) => (
                      <tr
                        key={room.id}
                        className="warden-table-row-clickable"
                        tabIndex={0}
                        onClick={() => setSelectedRoom(room)}
                        onKeyDown={(event) => handleRowKeyDown(event, room)}
                      >
                        <td>
                          <strong>{room.roomNumber || room.id}</strong>
                        </td>
                        {hasFloorData && (
                          <td>
                            {room.floor !== undefined && room.floor !== null
                              ? `Floor ${room.floor}`
                              : 'Unavailable'}
                          </td>
                        )}
                        {hasRoomTypeData && (
                          <td>{room.category || room.acType || 'Unavailable'}</td>
                        )}
                        {hasOccupancyData && (
                          <td>
                            {room.occupiedBeds !== undefined && room.occupiedBeds !== null
                              ? `${room.occupiedBeds} bed${room.occupiedBeds === 1 ? '' : 's'}`
                              : 'Unavailable'}
                          </td>
                        )}
                        {hasCapacityData && (
                          <td>
                            {room.capacity !== undefined && room.capacity !== null
                              ? `${room.capacity} bed${room.capacity === 1 ? '' : 's'}`
                              : 'Unavailable'}
                          </td>
                        )}
                        {hasStatusData && (
                          <td>
                            {room.status ? (
                              <Badge variant={getRoomStatusVariant(room.status)} size="sm" dot>
                                {room.status}
                              </Badge>
                            ) : (
                              'Unavailable'
                            )}
                          </td>
                        )}
                        <td>
                          <span className="warden-inline-action">
                            <Eye size={14} />
                            View
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="warden-rooms-grid">
                {filteredRooms.map((room) => (
                  <article
                    key={room.id}
                    className="warden-room-item warden-room-item-clickable"
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedRoom(room)}
                    onKeyDown={(event) => handleRowKeyDown(event, room)}
                  >
                    <div className="warden-room-top">
                      <span className="warden-room-num">
                        Room {room.roomNumber || room.id}
                      </span>
                      {room.status && (
                        <Badge variant={getRoomStatusVariant(room.status)} size="sm" dot>
                          {room.status}
                        </Badge>
                      )}
                    </div>
                    {(room.floor !== undefined && room.floor !== null) || room.category || room.acType ? (
                      <p className="warden-room-meta">
                        {[
                          room.floor !== undefined && room.floor !== null ? `Floor ${room.floor}` : null,
                          room.category || room.acType || null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    ) : null}
                    <div className="warden-room-footer">
                      <span>
                        {room.occupiedBeds !== undefined && room.capacity !== undefined
                          ? `Occupancy: ${room.occupiedBeds} / ${room.capacity} beds`
                          : room.capacity !== undefined
                            ? `Capacity: ${room.capacity} beds`
                            : 'Capacity unavailable'}
                      </span>
                      <span className="warden-inline-action">
                        <Eye size={13} />
                        Details
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <WardenRoomModal
        room={selectedRoom}
        residents={selectedRoomResidents}
        isOpen={Boolean(selectedRoom)}
        onClose={() => setSelectedRoom(null)}
      />
    </div>
  );
}
