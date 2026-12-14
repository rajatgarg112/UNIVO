import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Shield,
  Sparkles,
  Bell,
  AlertCircle,
  Mail,
  Home,
  GraduationCap,
  Phone,
  User,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import RoomDetailsModal from '../components/RoomDetailsModal';
import './HostelOverview.css';

// Safely calls a shared API query method and returns an array, or [] if unavailable or on error.
function readSharedList(api, methodName) {
  if (!api || api.error || typeof api[methodName] !== 'function') {
    return [];
  }

  try {
    const result = api[methodName]();
    return Array.isArray(result) ? result : [];
  } catch {
    return [];
  }
}

// Builds up to two uppercase initials from a student's name for the avatar fallback.
function getStudentInitials(name) {
  if (!name) {
    return 'ST';
  }
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// Returns the notice source badge label based on the announcement's author ID.
function getNoticeBadgeLabel(authorId) {
  return authorId === 'WAR001' ? 'Warden Advisory' : 'Campus Notice';
}

// Displays personalized hostel, allocated room, and shared campus/hostel notices for the logged-in student.
function HostelOverview() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const api = useUniversityData();

  const [selectedRoomForDetails, setSelectedRoomForDetails] = useState(null);

  // Read student, room, block, and announcement records from the shared data layer (read-only).
  const student = useMemo(() => readSharedList(api, 'getStudents')[0] || null, [api]);
  const room = useMemo(() => readSharedList(api, 'getRooms')[0] || null, [api]);
  const block = useMemo(() => readSharedList(api, 'getHostelBlocks')[0] || null, [api]);
  const notices = useMemo(() => readSharedList(api, 'getAnnouncements'), [api]);

  const currentStudent = student || user;

  // Student identity fields
  const studentName = user?.name || currentStudent?.name || 'Student';
  const studentRollNo = currentStudent?.rollNo || user?.rollNo || 'Not Available';
  const studentEmail = user?.email || currentStudent?.email || 'Not Available';
  const studentAvatar = user?.avatar || currentStudent?.avatar || '';
  const studentInitials = getStudentInitials(studentName);

  const courseBranch = currentStudent?.department
    ? `B.Tech in ${currentStudent.department}`
    : (user?.department ? `B.Tech in ${user.department}` : 'Not Available');
  const currentSemester = currentStudent?.semester
    ? `Semester ${currentStudent.semester}`
    : (user?.semester ? `Semester ${user.semester}` : 'Not Available');

  // Identify student's allocated hostel and room from shared data
  const hasAllocation = Boolean(room);
  const roomNumber = room?.roomNumber || 'Not Available';
  const floorNumber = room?.floor ? `Floor ${room.floor}` : 'Not Available';

  const hostelName = room?.blockName || block?.name || 'Not Available';
  const hostelBlockName = block
    ? `${block.name} (Block ${roomNumber.charAt(0) || 'A'})`
    : (room?.blockName || 'Not Available');

  const hostelCategory =
    block?.type ||
    (block?.gender ? `${block.gender} Hostel` : (room?.gender ? `${room.gender} Hostel` : 'Not Available'));

  const wardenName = block?.warden || 'Not Available';
  const wardenContact = block?.contact || '';
  const hostelFacilities = block?.facilities || room?.facilities || [];
  const hostelRules = block?.rules || [];

  const roomType = room?.category || 'Not Available';
  const occupancy = room
    ? `${room.occupiedBeds ?? 0} / ${room.capacity ?? 0} Beds Occupied`
    : 'Not Available';
  const semesterFee = room?.feePerSemester
    ? `₹${room.feePerSemester.toLocaleString('en-IN')} / semester`
    : 'Not Available';

  // Opens the modal showing full specifications for the student's allocated room.
  const handleViewRoomDetails = () => {
    if (room) {
      setSelectedRoomForDetails(room);
    }
  };

  return (
    <div className="hostel-overview-page">
      {/* Room Details Modal */}
      <RoomDetailsModal
        room={selectedRoomForDetails}
        isOpen={Boolean(selectedRoomForDetails)}
        onClose={() => setSelectedRoomForDetails(null)}
      />

      {/* Page Header */}
      <div className="hostel-page-header">
        <div className="hostel-header-icon-box">
          <Building2 size={28} className="hostel-header-icon" />
        </div>
        <div className="hostel-header-text">
          <h1 className="hostel-page-title">My Hostel & Room</h1>
          <p className="hostel-page-subtitle">
            Personalized accommodation details for your allocated hostel and room.
          </p>
        </div>
      </div>

      {/* Shared Data Error Banner */}
      {api?.error && (
        <div className="hostel-api-error-banner" role="alert">
          <AlertCircle size={18} className="hostel-api-error-icon" />
          <span>{api.error}</span>
        </div>
      )}

      {/* Compact Student Information Section */}
      <div className="hostel-student-compact-card">
        <div className="hostel-student-compact-left">
          <div className="hostel-student-compact-avatar">
            {studentAvatar ? (
              <img
                src={studentAvatar}
                alt={studentName}
                className="hostel-compact-img"
              />
            ) : (
              <div className="hostel-compact-initials">{studentInitials}</div>
            )}
          </div>
          <div className="hostel-student-compact-meta">
            <div className="hostel-compact-title-row">
              <h2 className="hostel-compact-name">{studentName}</h2>
              <span className="hostel-compact-roll">{studentRollNo}</span>
            </div>
            <div className="hostel-compact-sub-row">
              <span className="hostel-compact-email">
                <Mail size={13} /> {studentEmail}
              </span>
              <span className="hostel-compact-dot">•</span>
              <span className="hostel-compact-dept">
                <GraduationCap size={13} /> {courseBranch} ({currentSemester})
              </span>
            </div>
          </div>
        </div>

        <div className="hostel-student-compact-right">
          <div
            className={`hostel-allocation-badge ${
              hasAllocation ? 'allocated' : 'not-allocated'
            }`}
          >
            <span className="hostel-status-pulse-dot" />
            <span>{hasAllocation ? 'Hostel Allocated' : 'Not Allocated'}</span>
          </div>
        </div>
      </div>

      {/* Show Allocated Hostel & Room OR No Allocation Message */}
      {!hasAllocation ? (
        <div className="hostel-no-allocation-card">
          <Building2 size={44} className="hostel-no-allocation-icon" />
          <h3 className="hostel-no-allocation-title">No Hostel Allocation Found</h3>
          <p className="hostel-no-allocation-desc">
            No hostel allocation found for your account ({studentName} • {studentRollNo}).
            Please submit an allocation request or contact the hostel administration office.
          </p>
          <button
            type="button"
            className="hostel-primary-action-btn"
            onClick={() => navigate('/hostel/requests')}
          >
            Submit Request / Issue
          </button>
        </div>
      ) : (
        <div className="hostel-allocated-dashboard">
          {/* 1. Allocated Hostel Information Card */}
          <div className="hostel-card-panel">
            <div className="hostel-panel-header">
              <div className="hostel-panel-title-group">
                <div className="hostel-panel-icon-box">
                  <Building2 size={20} />
                </div>
                <div>
                  <h2 className="hostel-panel-title">{hostelName}</h2>
                  <p className="hostel-panel-subtitle">{hostelBlockName}</p>
                </div>
              </div>
              <span className="hostel-category-pill">{hostelCategory}</span>
            </div>

            <div className="hostel-panel-body">
              {/* Administration & Warden info */}
              <div className="hostel-info-row">
                <div className="hostel-meta-pair">
                  <span className="hostel-meta-label">Hostel Warden</span>
                  <div className="hostel-meta-value-group">
                    <User size={15} className="hostel-inline-icon" />
                    <span className="hostel-meta-value">{wardenName}</span>
                  </div>
                </div>

                {wardenContact && (
                  <div className="hostel-meta-pair">
                    <span className="hostel-meta-label">Warden Contact</span>
                    <div className="hostel-meta-value-group">
                      <Phone size={15} className="hostel-inline-icon" />
                      <span className="hostel-meta-value">{wardenContact}</span>
                    </div>
                  </div>
                )}

                <div className="hostel-meta-pair">
                  <span className="hostel-meta-label">Hostel Category</span>
                  <div className="hostel-meta-value-group">
                    <Shield size={15} className="hostel-inline-icon" />
                    <span className="hostel-meta-value">{hostelCategory}</span>
                  </div>
                </div>
              </div>

              {/* Hostel Facilities */}
              <div className="hostel-facilities-block">
                <span className="hostel-subheading">Hostel Facilities & Amenities:</span>
                <div className="hostel-facilities-pills">
                  {hostelFacilities.map((facility, index) => (
                    <span key={index} className="hostel-facility-pill">
                      <Sparkles size={13} />
                      {facility}
                    </span>
                  ))}
                </div>
              </div>

              {/* Hostel Rules */}
              {hostelRules.length > 0 && (
                <div className="hostel-rules-block">
                  <span className="hostel-subheading">Key Rules & Curfew:</span>
                  <div className="hostel-rules-tags">
                    {hostelRules.map((rule, index) => (
                      <span key={index} className="hostel-rule-tag">
                        <CheckCircle2 size={13} />
                        {rule}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Allocated Room Information Card */}
          <div className="hostel-card-panel">
            <div className="hostel-panel-header">
              <div className="hostel-panel-title-group">
                <div className="hostel-panel-icon-box hostel-room-icon-box">
                  <Home size={20} />
                </div>
                <div>
                  <h2 className="hostel-panel-title">Allocated Room — {roomNumber}</h2>
                  <p className="hostel-panel-subtitle">Assigned resident quarters in {hostelName}</p>
                </div>
              </div>
              <span className="hostel-status-pill hostel-status-active">
                <span className="hostel-status-dot" />
                Active Allocation
              </span>
            </div>

            <div className="hostel-panel-body">
              {/* Room Specifications Grid */}
              <div className="hostel-room-specs-grid">
                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Room Number</span>
                  <span className="hostel-spec-val hostel-spec-highlight">
                    Room {roomNumber}
                  </span>
                </div>

                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Room Type</span>
                  <span className="hostel-spec-val">{roomType}</span>
                </div>

                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Floor Level</span>
                  <span className="hostel-spec-val">{floorNumber}</span>
                </div>

                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Room Occupancy</span>
                  <span className="hostel-spec-val">{occupancy}</span>
                </div>

                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Semester Fee</span>
                  <span className="hostel-spec-val">{semesterFee}</span>
                </div>

                <div className="hostel-room-spec-box">
                  <span className="hostel-spec-lbl">Hostel Block</span>
                  <span className="hostel-spec-val">{hostelBlockName}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="hostel-room-actions-bar">
                <button
                  type="button"
                  className="hostel-btn-secondary"
                  onClick={handleViewRoomDetails}
                >
                  <ExternalLink size={15} />
                  <span>View Full Room Specs</span>
                </button>

                <button
                  type="button"
                  className="hostel-btn-secondary"
                  onClick={() => navigate('/hostel/requests')}
                >
                  <span>Report Room Issue</span>
                </button>

                <button
                  type="button"
                  className="hostel-btn-primary"
                  onClick={() => navigate('/hostel/gatepass')}
                >
                  <span>Apply Gate Pass</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hostel Notices & Advisories Section */}
      <div className="hostel-notices-section">
        <div className="hostel-notices-header">
          <div className="hostel-notices-title-group">
            <div className="hostel-notices-icon-badge">
              <Bell size={16} />
            </div>
            <div>
              <h2 className="hostel-notices-title">Hostel Notices & Maintenance Advisories</h2>
              <p className="hostel-notices-subtitle">
                Official resident circulars and scheduled maintenance advisories
              </p>
            </div>
          </div>
        </div>

        {notices.length === 0 ? (
          <div className="hostel-notices-empty-box">
            <Bell size={24} className="hostel-notices-empty-icon" />
            <p className="hostel-notices-empty-text">No hostel notices published yet</p>
          </div>
        ) : (
          <div className="hostel-notices-grid">
            {notices.map((notice) => (
              <div key={notice.id} className="hostel-notice-card">
                <div className="hostel-notice-badge-row">
                  <span className="hostel-notice-tag">{getNoticeBadgeLabel(notice.authorId)}</span>
                </div>
                <h3 className="hostel-notice-title">{notice.title}</h3>
                <p className="hostel-notice-body">{notice.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default HostelOverview;
