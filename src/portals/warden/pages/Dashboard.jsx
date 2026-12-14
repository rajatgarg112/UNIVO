import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  DoorOpen,
  LayoutDashboard,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import ProgressRing from '../../../components/ui/ProgressRing/ProgressRing';
import WardenStatCard from '../components/WardenStatCard';
import WardenStateNotice from '../components/WardenStateNotice';
import '../warden.css';
import './Dashboard.css';

const QUICK_ACTIONS = [
  {
    label: 'Residents',
    description: 'View students residing in Alpha Hostel',
    path: '/warden/residents',
    icon: Users,
  },
  {
    label: 'Rooms',
    description: 'Inspect capacities, floors & room status',
    path: '/warden/rooms',
    icon: DoorOpen,
  },
  {
    label: 'Room Allocation',
    description: 'Manage room transfers within Alpha Hostel',
    path: '/warden/room-allocation',
    icon: ClipboardList,
  },
  {
    label: 'Gate Pass Requests',
    description: 'Review pending student outing passes',
    path: '/warden/gate-passes',
    icon: Ticket,
  },
  {
    label: 'Complaints',
    description: 'Track & resolve hostel maintenance issues',
    path: '/warden/complaints',
    icon: MessageSquare,
  },
  {
    label: 'Announcements',
    description: 'Publish & view hostel announcements',
    path: '/warden/announcements',
    icon: Bell,
  },
];

function sortNewestFirst(items) {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.updatedAt || a.createdAt || a.departureAt || 0) || 0;
    const timeB = Date.parse(b.updatedAt || b.createdAt || b.departureAt || 0) || 0;
    return timeB - timeA;
  });
}

function formatShortDate(value) {
  if (!value) return 'Date unavailable';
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

function getComplaintStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'open') return 'danger';
  if (normalized === 'in_progress') return 'warning';
  if (normalized === 'resolved') return 'success';
  return 'default';
}

function formatStatusLabel(status) {
  if (!status) return 'Unknown';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Warden Dashboard page.
 * Aggregates Alpha Hostel KPIs, occupancy, recent requests, and portal shortcuts
 * strictly from useUniversityData() and AuthContext.
 */
export default function Dashboard() {
  const { user } = useAuth();
  const api = useUniversityData();
  const [, setRefreshTick] = useState(0);

  const handleRetry = () => {
    window.dispatchEvent(new Event('storage'));
    setRefreshTick((tick) => tick + 1);
  };

  const requiredMethods = [
    'getHostelBlocks',
    'getRooms',
    'getResidents',
    'getPendingGatePasses',
    'getHostelComplaints',
  ];

  const isLoading = !api;
  if (isLoading) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="loading"
          title="Loading Warden Dashboard"
          description="Initializing shared hostel service and loading Alpha Hostel metrics..."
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
          title="No assigned hostel jurisdiction"
          description="No hostel block record was returned for your Warden account."
          action={(
            <button type="button" className="warden-btn" onClick={handleRetry}>
              <RefreshCw size={14} />
              Refresh
            </button>
          )}
        />
      </div>
    );
  }

  const rooms = api.getRooms().filter((room) => room.blockId === assignedBlock.id);
  const residents = api.getResidents();
  const pendingGatePasses = api.getPendingGatePasses();
  const complaints = api.getHostelComplaints();

  return (
    <DashboardContent
      user={user}
      assignedBlock={assignedBlock}
      rooms={rooms}
      residents={residents}
      pendingGatePasses={pendingGatePasses}
      complaints={complaints}
      onRefresh={handleRetry}
    />
  );
}

function DashboardContent({
  user,
  assignedBlock,
  rooms,
  residents,
  pendingGatePasses,
  complaints,
  onRefresh,
}) {
  const stats = useMemo(() => {
    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter(
      (room) => String(room.status || '').toLowerCase() === 'occupied',
    ).length;
    const availableRooms = rooms.filter(
      (room) => String(room.status || '').toLowerCase() === 'available',
    ).length;
    const maintenanceRooms = rooms.filter(
      (room) => String(room.status || '').toLowerCase() === 'maintenance',
    ).length;

    const totalCapacity = rooms.reduce((sum, room) => sum + (Number(room.capacity) || 0), 0);
    const occupiedBeds = rooms.reduce((sum, room) => sum + (Number(room.occupiedBeds) || 0), 0);
    const availableBeds = Math.max(totalCapacity - occupiedBeds, 0);
    const occupancyPct = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;

    const openComplaints = complaints.filter(
      (complaint) => String(complaint.status || '').toLowerCase() === 'open',
    ).length;
    const inProgressComplaints = complaints.filter(
      (complaint) => String(complaint.status || '').toLowerCase() === 'in_progress',
    ).length;

    return {
      totalRooms,
      occupiedRooms,
      availableRooms,
      maintenanceRooms,
      totalCapacity,
      occupiedBeds,
      availableBeds,
      occupancyPct,
      totalResidents: residents.length,
      pendingGatePassesCount: pendingGatePasses.length,
      openComplaints,
      inProgressComplaints,
      totalComplaints: complaints.length,
    };
  }, [rooms, residents, pendingGatePasses, complaints]);

  const recentGatePasses = useMemo(
    () => sortNewestFirst(pendingGatePasses).slice(0, 5),
    [pendingGatePasses],
  );

  const recentComplaints = useMemo(
    () => sortNewestFirst(complaints).slice(0, 5),
    [complaints],
  );

  const residentMap = useMemo(
    () => new Map(residents.map((resident) => [resident.id, resident])),
    [residents],
  );

  return (
    <div className="warden-page">
      {/* 1. Personalized Welcome Section */}
      <section className="warden-dash-welcome" aria-label="Warden welcome banner">
        <div className="warden-dash-welcome-left">
          <div className="warden-header-icon" aria-hidden="true">
            <LayoutDashboard size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">
              Welcome back, {user?.name || assignedBlock.warden || 'Warden'}
            </h1>
            <p className="warden-page-subtitle">
              Managing {assignedBlock.name} ({assignedBlock.type || assignedBlock.gender || 'Hostel'})
              {assignedBlock.contact ? ` • ${assignedBlock.contact}` : ''}
            </p>
          </div>
        </div>

        <div className="warden-dash-welcome-actions">
          <Badge variant="purple" dot>
            <ShieldCheck size={12} style={{ marginRight: 6 }} />
            {user?.id || 'WAR001'} • {assignedBlock.id}
          </Badge>
          <button type="button" className="warden-btn" onClick={onRefresh}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </section>

      {/* 2. Statistics Cards */}
      <section className="warden-dash-stats-grid" aria-label="Alpha Hostel key metrics">
        <WardenStatCard
          title="Total Rooms"
          value={stats.totalRooms}
          description={`Registered in ${assignedBlock.name}`}
          icon={DoorOpen}
        />
        <WardenStatCard
          title="Occupied Rooms"
          value={stats.occupiedRooms}
          description={`${stats.maintenanceRooms} in maintenance`}
          icon={BedDouble}
          tone="info"
        />
        <WardenStatCard
          title="Available Rooms"
          value={stats.availableRooms}
          description={`${stats.availableBeds} vacant bed${stats.availableBeds === 1 ? '' : 's'}`}
          icon={CheckCircle2}
          tone="success"
        />
        <WardenStatCard
          title="Total Residents"
          value={stats.totalResidents}
          description={
            stats.totalResidents > 0
              ? `Resolved in ${assignedBlock.name}`
              : '0 resolved in shared storage'
          }
          icon={Users}
          tone={stats.totalResidents > 0 ? 'success' : 'warning'}
        />
        <WardenStatCard
          title="Pending Gate Passes"
          value={stats.pendingGatePassesCount}
          description="Awaiting warden decision"
          icon={Ticket}
          tone={stats.pendingGatePassesCount > 0 ? 'warning' : 'default'}
        />
        <WardenStatCard
          title="Open Complaints"
          value={stats.openComplaints}
          description={`${stats.inProgressComplaints} in progress • ${stats.totalComplaints} total`}
          icon={MessageSquare}
          tone={stats.openComplaints > 0 ? 'warning' : 'success'}
        />
      </section>

      {/* 3. Occupancy Visualization & Quick Action Cards */}
      <div className="warden-dash-top-grid">
        <section className="warden-card" aria-labelledby="dash-occupancy-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="dash-occupancy-heading" className="warden-card-title">
                <Building2 size={18} />
                Hostel Occupancy
              </h2>
              <p className="warden-card-subtitle">
                Live bed utilization across {assignedBlock.name}.
              </p>
            </div>
            <Badge variant="info">{assignedBlock.id}</Badge>
          </div>

          <div className="warden-occupancy-box">
            <div className="warden-ring-frame">
              <ProgressRing
                percentage={stats.occupancyPct}
                size={92}
                strokeWidth={7}
                color="#D71920"
                label="Occupied"
              />
            </div>
            <div className="warden-occupancy-stats">
              <span className="warden-occupancy-headline">
                {stats.occupiedBeds} / {stats.totalCapacity} Beds Occupied
              </span>
              <span className="warden-occupancy-sub">
                {stats.availableBeds} bed{stats.availableBeds === 1 ? '' : 's'} open across{' '}
                {stats.totalRooms} room{stats.totalRooms === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="warden-status-breakdown">
            <div className="warden-mini-metric">
              <Badge variant="info" size="sm" dot>
                Occupied
              </Badge>
              <span className="warden-mini-metric-val">{stats.occupiedRooms}</span>
            </div>
            <div className="warden-mini-metric">
              <Badge variant="success" size="sm" dot>
                Available
              </Badge>
              <span className="warden-mini-metric-val">{stats.availableRooms}</span>
            </div>
            <div className="warden-mini-metric">
              <Badge variant="warning" size="sm" dot>
                Maintenance
              </Badge>
              <span className="warden-mini-metric-val">{stats.maintenanceRooms}</span>
            </div>
          </div>

          {stats.totalResidents === 0 && (
            <div className="warden-dash-resident-note" role="status">
              <strong>Note on Residents Count:</strong> <code>api.getResidents()</code> returned 0
              students because current seed room labels (such as A-204 and A-401) are not yet
              reconciled to Alpha Hostel rooms (A-101–A-105).
            </div>
          )}

          <div className="warden-dash-occ-actions">
            <Link to="/warden/hostel" className="warden-dash-link-btn">
              Hostel Overview <ArrowRight size={14} />
            </Link>
            <Link to="/warden/rooms" className="warden-dash-link-btn">
              Manage Rooms <ArrowRight size={14} />
            </Link>
          </div>
        </section>

        <section className="warden-card" aria-labelledby="dash-actions-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="dash-actions-heading" className="warden-card-title">
                <ClipboardList size={18} />
                Quick Actions
              </h2>
              <p className="warden-card-subtitle">
                Jump directly to Alpha Hostel management workflows.
              </p>
            </div>
          </div>

          <div className="warden-dash-actions-grid">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.path} to={action.path} className="warden-dash-action-card">
                  <div className="warden-dash-action-left">
                    <span className="warden-dash-action-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <div>
                      <span className="warden-dash-action-title">{action.label}</span>
                      <span className="warden-dash-action-desc">{action.description}</span>
                    </div>
                  </div>
                  <ArrowRight size={16} className="warden-dash-action-arrow" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* 4 & 5. Recent Gate Pass Requests & Recent Complaints */}
      <div className="warden-dash-activity-grid">
        <section className="warden-card" aria-labelledby="dash-gatepasses-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="dash-gatepasses-heading" className="warden-card-title">
                <Ticket size={18} />
                Recent Gate Pass Requests ({pendingGatePasses.length})
              </h2>
              <p className="warden-card-subtitle">
                Pending outing requests returned by api.getPendingGatePasses().
              </p>
            </div>
            <Link to="/warden/gate-passes" className="warden-dash-link-btn">
              View All <ArrowRight size={14} />
            </Link>
          </div>

          {recentGatePasses.length === 0 ? (
            <WardenStateNotice
              variant="empty"
              title="No pending gate pass requests"
              description="There are currently no pending gate pass requests for Alpha Hostel in shared storage."
            />
          ) : (
            <div className="warden-dash-feed-list">
              {recentGatePasses.map((pass) => {
                const student = residentMap.get(pass.studentId);
                return (
                  <article key={pass.id} className="warden-dash-feed-item">
                    <div className="warden-dash-feed-top">
                      <h3 className="warden-dash-feed-title">
                        {pass.reason || pass.title || 'Gate Pass Request'}
                      </h3>
                      <Badge variant="warning" size="sm" dot>
                        {formatStatusLabel(pass.status)}
                      </Badge>
                    </div>
                    {pass.destination && (
                      <p className="warden-dash-feed-desc">Destination: {pass.destination}</p>
                    )}
                    <div className="warden-dash-feed-meta">
                      <span>
                        Student: <strong>{student?.name || pass.studentId}</strong>
                      </span>
                      <span>
                        <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                        {formatShortDate(pass.departureAt)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="warden-card" aria-labelledby="dash-complaints-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="dash-complaints-heading" className="warden-card-title">
                <MessageSquare size={18} />
                Recent Complaints ({complaints.length})
              </h2>
              <p className="warden-card-subtitle">
                Alpha Hostel maintenance issues returned by api.getHostelComplaints().
              </p>
            </div>
            <Link to="/warden/complaints" className="warden-dash-link-btn">
              View All <ArrowRight size={14} />
            </Link>
          </div>

          {recentComplaints.length === 0 ? (
            <WardenStateNotice
              variant="empty"
              title="No hostel complaints recorded"
              description="No complaints have been logged for Alpha Hostel in shared storage."
            />
          ) : (
            <div className="warden-dash-feed-list">
              {recentComplaints.map((complaint) => {
                const student = residentMap.get(complaint.studentId);
                return (
                  <article key={complaint.id} className="warden-dash-feed-item">
                    <div className="warden-dash-feed-top">
                      <h3 className="warden-dash-feed-title">
                        {complaint.title || 'Hostel Complaint'}
                      </h3>
                      <Badge variant={getComplaintStatusVariant(complaint.status)} size="sm" dot>
                        {formatStatusLabel(complaint.status)}
                      </Badge>
                    </div>
                    {complaint.description && (
                      <p className="warden-dash-feed-desc">{complaint.description}</p>
                    )}
                    <div className="warden-dash-feed-meta">
                      <span>
                        {[
                          complaint.category || null,
                          complaint.roomId || null,
                          student?.name || complaint.studentId || null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </span>
                      <span>
                        <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                        {formatShortDate(complaint.createdAt || complaint.updatedAt)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
