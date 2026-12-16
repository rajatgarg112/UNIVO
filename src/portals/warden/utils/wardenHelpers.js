import { maintenance, validOccupancy } from '../../../services/studentRecords.js';

export function getBedStats(room) {
  const capacity = Number(room.capacity) || 0;
  const occupiedBeds = Number(room.occupiedBeds) || 0;
  const vacantBeds = Math.max(capacity - occupiedBeds, 0);
  const availableBeds = validOccupancy(room) && !maintenance(room) ? vacantBeds : 0;
  return { capacity, occupiedBeds, vacantBeds, availableBeds };
}

export function countAvailableBeds(rooms) {
  return rooms.reduce((sum, room) => sum + getBedStats(room).availableBeds, 0);
}

export function getRoomStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'available') return 'success';
  if (normalized === 'occupied') return 'info';
  if (normalized === 'maintenance') return 'warning';
  return 'default';
}

