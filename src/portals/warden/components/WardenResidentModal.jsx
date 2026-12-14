import React from 'react';
import {
  BadgeCheck,
  Building2,
  DoorOpen,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Shield,
  User,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';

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
 * Displays actual resident details from shared storage without inventing missing fields.
 */
export default function WardenResidentModal({
  residentEntry,
  assignedBlock,
  isOpen,
  onClose,
}) {
  if (!residentEntry) return null;

  const { resident, room, isAllocated } = residentEntry;
  const blockName = room?.blockName || assignedBlock?.name || 'Alpha Hostel';
  const blockId = room?.blockId || assignedBlock?.id || 'alpha';
  const roomLabel = room?.roomNumber || resident.hostelRoom || resident.roomId || 'Unallocated';

  const coreSpecs = [
    { label: 'Student ID', value: resident.id || 'Unavailable', icon: BadgeCheck },
    resident.rollNo && { label: 'Roll Number', value: resident.rollNo, icon: GraduationCap },
    { label: 'Assigned Room', value: roomLabel, icon: DoorOpen },
    { label: 'Hostel Block', value: `${blockName} (${blockId})`, icon: Building2 },
    room?.floor !== undefined && room?.floor !== null && {
      label: 'Floor',
      value: `Floor ${room.floor}`,
      icon: Building2,
    },
    room?.category && { label: 'Room Type', value: room.category, icon: DoorOpen },
    resident.department && { label: 'Department', value: resident.department, icon: GraduationCap },
    resident.semester && {
      label: 'Semester / Section',
      value: `Sem ${resident.semester}${resident.section ? ` • Sec ${resident.section}` : ''}`,
      icon: GraduationCap,
    },
  ].filter(Boolean);

  const contactItems = [
    { label: 'Email Address', value: resident.email || 'Unavailable', icon: Mail },
    { label: 'Phone Number', value: resident.phone || 'Unavailable', icon: Phone },
    resident.parentName && {
      label: 'Parent / Guardian',
      value: resident.parentName,
      icon: Shield,
    },
    resident.parentPhone && {
      label: 'Guardian Phone',
      value: resident.parentPhone,
      icon: Phone,
    },
    resident.address && { label: 'Permanent Address', value: resident.address, icon: MapPin },
  ].filter(Boolean);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={resident.name ? `Resident — ${resident.name}` : 'Resident Details'}
      size="md"
    >
      <div className="warden-modal-body">
        <div className="warden-modal-hero">
          <div className="warden-res-modal-identity">
            <div className="warden-res-avatar-lg">
              {resident.avatar ? (
                <img src={resident.avatar} alt={resident.name} />
              ) : (
                <span>{getInitials(resident.name)}</span>
              )}
            </div>
            <div>
              <h3 className="warden-modal-room-title">{resident.name || resident.id}</h3>
              <p className="warden-modal-room-sub">
                {[resident.id, resident.rollNo, blockName].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>
          <Badge variant={isAllocated ? 'success' : 'warning'} dot>
            {isAllocated ? `Room ${roomLabel}` : 'Unresolved Room'}
          </Badge>
        </div>

        <div>
          <h4 className="warden-subheading">
            <User size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Resident & Allocation Details
          </h4>
          <dl className="warden-modal-specs">
            {coreSpecs.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="warden-detail-item">
                  <dt className="warden-detail-label">
                    <Icon size={12} />
                    {item.label}
                  </dt>
                  <dd className="warden-detail-value">{item.value}</dd>
                </div>
              );
            })}
          </dl>
        </div>

        <div>
          <h4 className="warden-subheading">
            <Phone size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Contact Information
          </h4>
          <dl className="warden-modal-specs">
            {contactItems.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="warden-detail-item">
                  <dt className="warden-detail-label">
                    <Icon size={12} />
                    {item.label}
                  </dt>
                  <dd className="warden-detail-value">{item.value}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>
    </Modal>
  );
}
