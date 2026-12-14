export function getRoomStatusVariant(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'available') return 'success';
  if (normalized === 'occupied') return 'info';
  if (normalized === 'maintenance') return 'warning';
  return 'default';
}

