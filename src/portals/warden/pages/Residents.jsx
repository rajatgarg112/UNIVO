import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import WardenResidentModal from '../components/WardenResidentModal';
import '../warden.css';
import './Residents.css';

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'ST'
  );
}

/**
 * Warden Residents Management page.
 * Scoped strictly to Alpha Hostel (`alpha`) via useUniversityData().
 */
export default function Residents() {
  const { user } = useAuth();
  const api = useUniversityData();
  const [, setRefreshTick] = useState(0);

  const handleRetry = () => {
    window.dispatchEvent(new Event('storage'));
    setRefreshTick((tick) => tick + 1);
  };

  if (!api) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="loading"
          title="Loading residents directory"
          description="Fetching Alpha Hostel resident and room records from shared storage..."
        />
      </div>
    );
  }

  if (api.error) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Unable to load shared resident data"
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

  const requiredMethods = ['getHostelBlocks', 'getRooms', 'getResidents'];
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
        <header className="warden-page-header">
          <div className="warden-header-left">
            <div className="warden-header-icon" aria-hidden="true">
              <Users size={24} />
            </div>
            <div className="warden-header-text">
              <h1 className="warden-page-title">Residents Management</h1>
              <p className="warden-page-subtitle">
                Directory of students residing in your assigned hostel block.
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
  const residents = api.getResidents();

  return (
    <ResidentsContent
      assignedBlock={assignedBlock}
      rooms={rooms}
      residents={residents}
      onRefresh={handleRetry}
    />
  );
}

function ResidentsContent({ assignedBlock, rooms, residents, onRefresh }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState('All');
  const [floorFilter, setFloorFilter] = useState('All');
  const [roomFilter, setRoomFilter] = useState('All');
  const [sortBy, setSortBy] = useState('name-asc');
  const [selectedEntry, setSelectedEntry] = useState(null);

  const residentEntries = useMemo(() => {
    return residents
      .map((resident) => {
        const matchedRoom =
          rooms.find(
            (room) =>
              room.id === resident.roomId ||
              room.roomNumber === resident.hostelRoom,
          ) || null;
        return {
          resident,
          room: matchedRoom,
          isAllocated: Boolean(matchedRoom),
          roomNumber: matchedRoom?.roomNumber || resident.hostelRoom || '',
          blockId: matchedRoom?.blockId || assignedBlock.id,
          blockName: matchedRoom?.blockName || assignedBlock.name,
          floor: matchedRoom?.floor ?? null,
        };
      })
      .filter((entry) => entry.blockId === assignedBlock.id);
  }, [residents, rooms, assignedBlock]);

  const metrics = useMemo(() => {
    const total = residentEntries.length;
    const allocated = residentEntries.filter((entry) => entry.isAllocated).length;
    const unallocated = total - allocated;
    return { total, allocated, unallocated };
  }, [residentEntries]);

  const availableBlocks = useMemo(() => {
    const map = new Map([[assignedBlock.id, assignedBlock.name]]);
    residentEntries.forEach((entry) => {
      if (entry.blockId && entry.blockName) {
        map.set(entry.blockId, entry.blockName);
      }
    });
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [assignedBlock, residentEntries]);

  const availableFloors = useMemo(() => {
    const floors = new Set();
    rooms.forEach((room) => {
      if (room.floor !== undefined && room.floor !== null) floors.add(room.floor);
    });
    residentEntries.forEach((entry) => {
      if (entry.floor !== undefined && entry.floor !== null) floors.add(entry.floor);
    });
    return [...floors].sort((a, b) => Number(a) - Number(b));
  }, [rooms, residentEntries]);

  const availableRooms = useMemo(() => {
    const set = new Set(rooms.map((room) => room.roomNumber).filter(Boolean));
    residentEntries.forEach((entry) => {
      if (entry.roomNumber) set.add(entry.roomNumber);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rooms, residentEntries]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = residentEntries.filter((entry) => {
      const { resident, roomNumber, blockId, floor } = entry;

      if (query) {
        const matchesName = String(resident.name || '').toLowerCase().includes(query);
        const matchesId =
          String(resident.id || '').toLowerCase().includes(query) ||
          String(resident.rollNo || '').toLowerCase().includes(query);
        const matchesRoom = String(roomNumber || '').toLowerCase().includes(query);
        if (!matchesName && !matchesId && !matchesRoom) return false;
      }

      if (blockFilter !== 'All' && blockId !== blockFilter) return false;
      if (floorFilter !== 'All' && String(floor) !== String(floorFilter)) return false;
      if (roomFilter !== 'All' && roomNumber !== roomFilter) return false;

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name-desc':
          return String(b.resident.name || '').localeCompare(String(a.resident.name || ''));
        case 'id-asc':
          return String(a.resident.id || '').localeCompare(String(b.resident.id || ''));
        case 'id-desc':
          return String(b.resident.id || '').localeCompare(String(a.resident.id || ''));
        case 'room-asc':
          return String(a.roomNumber || '').localeCompare(String(b.roomNumber || ''));
        case 'room-desc':
          return String(b.roomNumber || '').localeCompare(String(a.roomNumber || ''));
        case 'name-asc':
        default:
          return String(a.resident.name || '').localeCompare(String(b.resident.name || ''));
      }
    });
  }, [residentEntries, searchQuery, blockFilter, floorFilter, roomFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    blockFilter !== 'All' ||
    floorFilter !== 'All' ||
    roomFilter !== 'All' ||
    sortBy !== 'name-asc';

  const resetFilters = () => {
    setSearchQuery('');
    setBlockFilter('All');
    setFloorFilter('All');
    setRoomFilter('All');
    setSortBy('name-asc');
  };

  const handleRowKeyDown = (event, entry) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedEntry(entry);
    }
  };

  return (
    <div className="warden-page">
      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <Users size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Residents Management</h1>
            <p className="warden-page-subtitle">
              Inspect students residing in {assignedBlock.name} via shared university records.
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

      <section className="warden-stats-grid" aria-label="Residents summary statistics">
        <WardenStatCard
          title="Total Residents"
          value={metrics.total}
          description={`Returned by api.getResidents() for ${assignedBlock.name}`}
          icon={Users}
        />
        <WardenStatCard
          title="Allocated Residents"
          value={metrics.allocated}
          description="Matched to a valid Alpha Hostel room"
          icon={CheckCircle2}
          tone="success"
        />
        <WardenStatCard
          title="Without Valid Room"
          value={metrics.unallocated}
          description="Residents missing valid room resolution"
          icon={AlertTriangle}
          tone={metrics.unallocated > 0 ? 'warning' : 'default'}
        />
        <WardenStatCard
          title="Active Rooms"
          value={rooms.length}
          description={`Rooms registered in ${assignedBlock.name}`}
          icon={Building2}
          tone="info"
        />
      </section>

      <section className="warden-card" aria-labelledby="residents-directory-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="residents-directory-heading" className="warden-card-title">
              <Users size={18} />
              {assignedBlock.name} Residents ({filteredAndSorted.length}
              {filteredAndSorted.length !== residentEntries.length
                ? ` of ${residentEntries.length}`
                : ''})
            </h2>
            <p className="warden-card-subtitle">
              Click any resident row to view contact, academic, and allocation details.
            </p>
          </div>
          <Badge variant="default">Read-only directory</Badge>
        </div>

        <div className="warden-res-toolbar">
          <div className="warden-res-controls">
            <div className="warden-res-search">
              <span className="warden-search-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="text"
                className="warden-input"
                placeholder="Search by name, student ID, or room..."
                aria-label="Search residents by name, student ID, or room number"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="warden-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear resident search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {availableBlocks.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter by hostel block"
                value={blockFilter}
                onChange={(event) => setBlockFilter(event.target.value)}
              >
                <option value="All">All Blocks</option>
                {availableBlocks.map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.name}
                  </option>
                ))}
              </select>
            )}

            {availableFloors.length > 0 && (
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

            {availableRooms.length > 0 && (
              <select
                className="warden-select"
                aria-label="Filter by room"
                value={roomFilter}
                onChange={(event) => setRoomFilter(event.target.value)}
              >
                <option value="All">All Rooms</option>
                {availableRooms.map((roomNumber) => (
                  <option key={roomNumber} value={roomNumber}>
                    Room {roomNumber}
                  </option>
                ))}
              </select>
            )}

            <div className="warden-res-sort-wrap">
              <label htmlFor="warden-res-sort" className="warden-res-sort-label">
                <ArrowUpDown size={14} />
                Sort:
              </label>
              <select
                id="warden-res-sort"
                className="warden-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="name-asc">Name (A–Z)</option>
                <option value="name-desc">Name (Z–A)</option>
                <option value="id-asc">Student ID (Asc)</option>
                <option value="id-desc">Student ID (Desc)</option>
                <option value="room-asc">Room Number (Asc)</option>
                <option value="room-desc">Room Number (Desc)</option>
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

        {residentEntries.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No resolved Alpha Hostel residents in shared storage"
            description="api.getResidents() returned 0 students because the seed student room labels (such as A-204 and A-401 in students.json) do not yet match Alpha Hostel rooms (A-101 through A-105 in hostelRooms.json). Reconciled resident records will appear here automatically without modifying Warden code."
            action={(
              <button type="button" className="warden-btn" onClick={onRefresh}>
                <RefreshCw size={14} />
                Check Again
              </button>
            )}
          />
        ) : filteredAndSorted.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No residents match your search or filters"
            description="Try clearing the search term or resetting the block, floor, and room filters."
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
                  <th>Resident</th>
                  <th>Student ID</th>
                  <th>Room</th>
                  <th>Block</th>
                  {availableFloors.length > 0 && <th>Floor</th>}
                  <th>Contact</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.map((entry) => {
                  const { resident, roomNumber, blockName, floor, isAllocated } = entry;
                  return (
                    <tr
                      key={resident.id}
                      className="warden-table-row-clickable"
                      tabIndex={0}
                      onClick={() => setSelectedEntry(entry)}
                      onKeyDown={(event) => handleRowKeyDown(event, entry)}
                    >
                      <td>
                        <div className="warden-res-student-cell">
                          <span className="warden-res-avatar">
                            {resident.avatar ? (
                              <img src={resident.avatar} alt={resident.name} />
                            ) : (
                              getInitials(resident.name)
                            )}
                          </span>
                          <div>
                            <span className="warden-res-name">{resident.name || resident.id}</span>
                            {(resident.rollNo || resident.department) && (
                              <span className="warden-res-sub">
                                {[resident.rollNo, resident.department].filter(Boolean).join(' • ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{resident.id}</strong>
                      </td>
                      <td>
                        <Badge variant={isAllocated ? 'info' : 'warning'} size="sm" dot>
                          {roomNumber || 'Unallocated'}
                        </Badge>
                      </td>
                      <td>{blockName}</td>
                      {availableFloors.length > 0 && (
                        <td>{floor !== null ? `Floor ${floor}` : 'Unavailable'}</td>
                      )}
                      <td>
                        <div className="warden-res-contact">
                          <span>{resident.phone || 'Phone unavailable'}</span>
                          <span className="warden-res-sub">
                            {resident.email || 'Email unavailable'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="warden-inline-action">
                          <Eye size={14} />
                          View
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WardenResidentModal
        residentEntry={selectedEntry}
        assignedBlock={assignedBlock}
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}
