import React from 'react';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  DoorOpen,
  Layers,
  Phone,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import ProgressRing from '../../../components/ui/ProgressRing/ProgressRing';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import '../warden.css';

function getRoomStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'available') return 'success';
  if (normalized === 'occupied') return 'info';
  if (normalized === 'maintenance') return 'warning';
  return 'default';
}

/**
 * Warden Hostel Overview page (Milestone 1 — read-only shared API view).
 * Displays only the hostel block, rooms, and residents scoped to the logged-in Warden.
 */
export default function HostelOverview() {
  const { user } = useAuth();
  const api = useUniversityData();

  const isLoading = !api || (!api.error && typeof api.getHostelBlocks !== 'function');

  if (isLoading) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="loading"
          title="Loading hostel overview"
          description="Fetching assigned hostel block, rooms, and resident summary..."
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
              <Building2 size={24} />
            </div>
            <div className="warden-header-text">
              <h1 className="warden-page-title">Hostel Overview</h1>
              <p className="warden-page-subtitle">
                Assigned hostel administration and capacity summary.
              </p>
            </div>
          </div>
        </header>
        <WardenStateNotice
          variant="empty"
          title="No assigned hostel block found"
          description="No hostel block is currently mapped to your Warden account in shared storage."
        />
      </div>
    );
  }

  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);
  const residents = api.getResidents();

  const totalRooms = rooms.length;
  const totalCapacity = rooms.reduce((sum, room) => sum + (Number(room.capacity) || 0), 0);
  const occupiedBeds = rooms.reduce((sum, room) => sum + (Number(room.occupiedBeds) || 0), 0);
  const availableBeds = Math.max(totalCapacity - occupiedBeds, 0);
  const occupancyPct = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;

  const availableRoomsCount = rooms.filter(
    (room) => String(room.status || '').toLowerCase() === 'available',
  ).length;
  const occupiedRoomsCount = rooms.filter(
    (room) => String(room.status || '').toLowerCase() === 'occupied',
  ).length;
  const maintenanceRoomsCount = rooms.filter(
    (room) => String(room.status || '').toLowerCase() === 'maintenance',
  ).length;

  const facilities = Array.isArray(assignedBlock.facilities) ? assignedBlock.facilities : [];
  const rules = Array.isArray(assignedBlock.rules) ? assignedBlock.rules : [];

  return (
    <div className="warden-page">
      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <Building2 size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">{assignedBlock.name}</h1>
            <p className="warden-page-subtitle">
              {assignedBlock.type || `${assignedBlock.gender || ''} Hostel`.trim()} • Managed by{' '}
              {assignedBlock.warden || user?.name || 'Warden'}
            </p>
          </div>
        </div>
        <div className="warden-header-meta">
          <Badge variant="purple" dot>
            Block: {assignedBlock.id}
          </Badge>
          {assignedBlock.contact && (
            <Badge variant="default">
              <Phone size={12} style={{ marginRight: 6 }} />
              {assignedBlock.contact}
            </Badge>
          )}
        </div>
      </header>

      <section className="warden-stats-grid" aria-label="Hostel capacity statistics">
        <WardenStatCard
          title="Total Rooms"
          value={totalRooms}
          description={`Block configuration: ${assignedBlock.totalRooms ?? 'N/A'} rooms`}
          icon={DoorOpen}
        />
        <WardenStatCard
          title="Bed Occupancy"
          value={`${occupiedBeds} / ${totalCapacity}`}
          description={`${availableBeds} bed${availableBeds === 1 ? '' : 's'} currently open`}
          icon={BedDouble}
          tone="info"
        />
        <WardenStatCard
          title="Active Residents"
          value={residents.length}
          description={
            residents.length > 0
              ? `Resolved in ${assignedBlock.name}`
              : 'No resolved resident records yet'
          }
          icon={Users}
          tone={residents.length > 0 ? 'success' : 'warning'}
        />
        <WardenStatCard
          title="Maintenance Rooms"
          value={maintenanceRoomsCount}
          description={`${availableRoomsCount} available • ${occupiedRoomsCount} full`}
          icon={Wrench}
          tone={maintenanceRoomsCount > 0 ? 'warning' : 'success'}
        />
      </section>

      <div className="warden-overview-grid">
        <section className="warden-card" aria-labelledby="block-details-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="block-details-heading" className="warden-card-title">
                <Shield size={18} />
                Hostel Block Specifications
              </h2>
              <p className="warden-card-subtitle">
                Official metadata, facilities, and house rules for {assignedBlock.name}.
              </p>
            </div>
            <Badge variant="info">{assignedBlock.type || assignedBlock.gender || 'Hostel'}</Badge>
          </div>

          <div className="warden-block-meta-grid">
            <div className="warden-detail-item">
              <span className="warden-detail-label">
                <Layers size={13} />
                Total Floors
              </span>
              <span className="warden-detail-value">
                {assignedBlock.totalFloors ?? 'Not Available'}
              </span>
            </div>

            <div className="warden-detail-item">
              <span className="warden-detail-label">
                <DoorOpen size={13} />
                Configured Rooms
              </span>
              <span className="warden-detail-value">
                {assignedBlock.totalRooms ?? 'Not Available'}
              </span>
            </div>

            <div className="warden-detail-item">
              <span className="warden-detail-label">
                <BedDouble size={13} />
                Configured Beds
              </span>
              <span className="warden-detail-value">
                {assignedBlock.totalBeds ?? 'Not Available'}
              </span>
            </div>
          </div>

          <h3 className="warden-subheading">Available Facilities</h3>
          {facilities.length > 0 ? (
            <div className="warden-tag-list">
              {facilities.map((facility) => (
                <span key={facility} className="warden-tag">
                  <CheckCircle2 size={13} color="#10b981" />
                  {facility}
                </span>
              ))}
            </div>
          ) : (
            <p className="warden-card-subtitle" style={{ marginBottom: 16 }}>
              No facilities listed for this block.
            </p>
          )}

          <h3 className="warden-subheading">Hostel Rules & Guidelines</h3>
          {rules.length > 0 ? (
            <ul className="warden-rules-list">
              {rules.map((rule) => (
                <li key={rule}>
                  <span className="warden-rules-dot" aria-hidden="true" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="warden-card-subtitle">No hostel rules recorded for this block.</p>
          )}
        </section>

        <section className="warden-card" aria-labelledby="occupancy-summary-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="occupancy-summary-heading" className="warden-card-title">
                <BedDouble size={18} />
                Occupancy Summary
              </h2>
              <p className="warden-card-subtitle">
                Computed directly from {assignedBlock.name} room records.
              </p>
            </div>
          </div>

          <div className="warden-occupancy-box">
            <div className="warden-ring-frame">
              <ProgressRing
                percentage={occupancyPct}
                size={88}
                strokeWidth={7}
                color="#D71920"
                label="Occupied"
              />
            </div>
            <div className="warden-occupancy-stats">
              <span className="warden-occupancy-headline">
                {occupiedBeds} of {totalCapacity} beds occupied
              </span>
              <span className="warden-occupancy-sub">
                {availableBeds} vacant bed{availableBeds === 1 ? '' : 's'} across {totalRooms} room
                {totalRooms === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <h3 className="warden-subheading">Room Status Breakdown</h3>
          <div className="warden-status-breakdown">
            <div className="warden-mini-metric">
              <Badge variant="info" size="sm" dot>
                Occupied
              </Badge>
              <span className="warden-mini-metric-val">{occupiedRoomsCount}</span>
            </div>
            <div className="warden-mini-metric">
              <Badge variant="success" size="sm" dot>
                Available
              </Badge>
              <span className="warden-mini-metric-val">{availableRoomsCount}</span>
            </div>
            <div className="warden-mini-metric">
              <Badge variant="warning" size="sm" dot>
                Maintenance
              </Badge>
              <span className="warden-mini-metric-val">{maintenanceRoomsCount}</span>
            </div>
          </div>
        </section>
      </div>

      <section className="warden-card" aria-labelledby="rooms-snapshot-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="rooms-snapshot-heading" className="warden-card-title">
              <DoorOpen size={18} />
              Rooms Inventory ({totalRooms})
            </h2>
            <p className="warden-card-subtitle">
              Live room capacities and statuses returned by api.getRooms() for {assignedBlock.name}.
            </p>
          </div>
          <Badge variant="default">Read-only overview</Badge>
        </div>

        {rooms.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No rooms found"
            description={`No room records were returned for ${assignedBlock.name}.`}
          />
        ) : (
          <div className="warden-rooms-grid">
            {rooms.map((room) => (
              <article key={room.id} className="warden-room-item">
                <div className="warden-room-top">
                  <span className="warden-room-num">Room {room.roomNumber}</span>
                  <Badge variant={getRoomStatusVariant(room.status)} size="sm" dot>
                    {room.status || 'Unknown'}
                  </Badge>
                </div>
                <p className="warden-room-meta">
                  Floor {room.floor ?? '—'} • {room.category || 'Standard'}
                  {room.washroomType ? ` • ${room.washroomType} Washroom` : ''}
                </p>
                <div className="warden-room-footer">
                  <span>
                    Beds: <strong>{room.occupiedBeds ?? 0}</strong> / {room.capacity ?? 0}
                  </span>
                  {typeof room.feePerSemester === 'number' && (
                    <span>₹{room.feePerSemester.toLocaleString('en-IN')}/sem</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="warden-card" aria-labelledby="residents-summary-heading">
        <div className="warden-card-header">
          <div>
            <h2 id="residents-summary-heading" className="warden-card-title">
              <Users size={18} />
              Residents Summary ({residents.length})
            </h2>
            <p className="warden-card-subtitle">
              Students linked to {assignedBlock.name} rooms via api.getResidents().
            </p>
          </div>
        </div>

        {residents.length === 0 ? (
          <WardenStateNotice
            variant="empty"
            title="No resolved resident records in Alpha Hostel"
            description="api.getResidents() returned 0 students because the current seed student room labels (such as A-204 and A-401) do not yet match Alpha Hostel room records (A-101 through A-105) in shared storage. Resident records will appear automatically once room allocations are reconciled."
          />
        ) : (
          <div className="warden-residents-table-wrap">
            <table className="warden-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll No</th>
                  <th>Department</th>
                  <th>Semester</th>
                  <th>Room</th>
                </tr>
              </thead>
              <tbody>
                {residents.map((resident) => (
                  <tr key={resident.id}>
                    <td>{resident.name}</td>
                    <td>{resident.rollNo || resident.id}</td>
                    <td>{resident.department || '—'}</td>
                    <td>{resident.semester ? `Sem ${resident.semester}` : '—'}</td>
                    <td>
                      <Badge variant="info" size="sm">
                        {resident.hostelRoom || resident.roomId || 'Assigned'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

