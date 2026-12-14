import React from 'react';
import { BedDouble, CheckCircle2, DoorOpen, Layers, Sparkles, Users } from 'lucide-react';
import Modal from '../../../components/ui/Modal/Modal';
import Badge from '../../../components/ui/Badge/Badge';
import { getRoomStatusVariant } from '../utils/wardenHelpers';

/**
 * Displays actual room properties from the shared API without inventing missing fields.
 */
export default function WardenRoomModal({ room, residents = [], isOpen, onClose }) {
  if (!room) return null;

  const facilities = Array.isArray(room.facilities) ? room.facilities : [];
  const specs = [
    room.blockName && { label: 'Hostel Block', value: room.blockName },
    room.blockId && { label: 'Block ID', value: room.blockId },
    room.floor !== undefined && room.floor !== null && { label: 'Floor', value: `Floor ${room.floor}` },
    room.category && { label: 'Room Type', value: room.category },
    room.acType && { label: 'Climate Control', value: room.acType },
    room.washroomType && { label: 'Washroom', value: room.washroomType },
    room.occupiedBeds !== undefined && room.occupiedBeds !== null && {
      label: 'Current Occupancy',
      value: `${room.occupiedBeds} bed${room.occupiedBeds === 1 ? '' : 's'}`,
    },
    room.capacity !== undefined && room.capacity !== null && {
      label: 'Total Capacity',
      value: `${room.capacity} bed${room.capacity === 1 ? '' : 's'}`,
    },
    typeof room.feePerSemester === 'number' && {
      label: 'Semester Fee',
      value: `₹${room.feePerSemester.toLocaleString('en-IN')}`,
    },
    room.gender && { label: 'Hostel Category', value: room.gender },
  ].filter(Boolean);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={room.roomNumber ? `Room ${room.roomNumber}` : 'Room Details'}
      size="md"
    >
      <div className="warden-modal-body">
        <div className="warden-modal-hero">
          <div>
            <h3 className="warden-modal-room-title">
              <DoorOpen size={18} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8, color: '#E8333A' }} />
              {room.roomNumber ? `Room ${room.roomNumber}` : room.id}
            </h3>
            {(room.blockName || room.category) && (
              <p className="warden-modal-room-sub">
                {[room.blockName, room.category].filter(Boolean).join(' • ')}
              </p>
            )}
          </div>
          {room.status && (
            <Badge variant={getRoomStatusVariant(room.status)} dot>
              {room.status}
            </Badge>
          )}
        </div>

        {specs.length > 0 && (
          <div>
            <h4 className="warden-subheading">
              <Layers size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Room Specifications
            </h4>
            <dl className="warden-modal-specs">
              {specs.map((spec) => (
                <div key={spec.label} className="warden-detail-item">
                  <dt className="warden-detail-label">{spec.label}</dt>
                  <dd className="warden-detail-value">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {facilities.length > 0 && (
          <div>
            <h4 className="warden-subheading">
              <Sparkles size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Room Facilities
            </h4>
            <div className="warden-tag-list" style={{ marginBottom: 0 }}>
              {facilities.map((facility) => (
                <span key={facility} className="warden-tag">
                  <CheckCircle2 size={13} color="#10b981" />
                  {facility}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="warden-subheading">
            <Users size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            Assigned Residents ({residents.length})
          </h4>
          {residents.length === 0 ? (
            <div className="warden-detail-item">
              <span className="warden-room-meta">
                <BedDouble size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
                No resolved resident records are linked to this room in the shared API.
              </span>
            </div>
          ) : (
            <div className="warden-scope-list">
              {residents.map((resident) => (
                <div key={resident.id} className="warden-scope-row">
                  <span>
                    <strong>{resident.name}</strong>
                    {resident.rollNo ? ` (${resident.rollNo})` : ''}
                  </span>
                  <span>{resident.department || 'Resident'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
