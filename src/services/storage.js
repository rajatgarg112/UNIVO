import {
  hasMissingSeedStudents,
  reconcileProfiles,
  reconcileRooms,
  reconcileSeedStudents,
  validateUniqueStudentRecords,
} from './studentRecords.js';

export const DATA_KEY = 'uv_shared_v2';
export const FLAGS_KEY = 'uv_shared_cutover';
export const legacyKeys = {
  rooms: 'uv_students_data',
  attendance: 'uv_attendance_data_v2',
  assignments: 'uv_assignments_local_v1',
  notes: 'uv_notes_hub_v2',
  gatePasses: 'univo_hostel_gate_passes',
  complaints: 'univo_hostel_complaints',
};
const keys = [DATA_KEY, FLAGS_KEY, 'uv_notifications', ...Object.values(legacyKeys)];
const collections = ['attendance', 'assignments', 'submissions', 'notes', 'gatePasses',
  'complaints', 'announcements', 'notifications'];

export function readJSON(storage, key, fallback = null) {
  try { const value = storage.getItem(key); return value === null ? fallback : JSON.parse(value); }
  catch { return fallback; }
}
export function saveJSON(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

export function readShared(storage) {
  const stored = readJSON(storage, DATA_KEY);
  if (stored?.version !== 2 || ![...collections, 'students', 'rooms', 'blocks'].every(key =>
    Array.isArray(stored.data?.[key]) && stored.data[key].every(item =>
      item && typeof item === 'object' && !Array.isArray(item)))) {
    throw new Error('Shared storage needs manual recovery; existing value preserved.');
  }
  return stored;
}

export function snapshot(storage) {
  return Object.fromEntries(keys.map(key => [key, storage.getItem(key)]));
}

// Keep original raw strings (including malformed legacy JSON) and never replace an earlier backup.
export function backUp(storage, before) {
  const key = 'uv_shared_backup_' + crypto.randomUUID();
  if (storage.getItem(key) !== null) throw new Error('Backup already exists.');
  saveJSON(storage, key, before);
  if (storage.getItem(key) !== JSON.stringify(before) ||
      JSON.stringify(snapshot(storage)) !== JSON.stringify(before)) {
    throw new Error('Backup verification failed or storage changed. Review again.');
  }
  return key;
}

export function prepareStorage(storage, seeds) {
  validateUniqueStudentRecords(seeds.students);
  const before = snapshot(storage);
  const existing = before[DATA_KEY] !== null;
  const origin = existing ? 'shared' : keys.some(key => before[key] !== null) ? 'legacy' : 'fresh';
  const envelope = existing ? readShared(storage) : { version: 2, data: {
    students: structuredClone(seeds.students), rooms: structuredClone(seeds.rooms),
    blocks: structuredClone(seeds.blocks), ...Object.fromEntries(collections.map(k => [k, []])),
  } };
  const { data } = envelope;
  validateUniqueStudentRecords(data.students);
  if (!existing) {
    const notifications = readJSON(storage, 'uv_notifications', []);
    if (Array.isArray(notifications)) data.notifications = notifications.filter(n => n && typeof n === 'object')
      .map(n => ({ ...n, recipientId: n.recipientId || 'STU001' }));
  }
  if (!data.integration) {
    const archive = before[legacyKeys.rooms] === null ? [] : readJSON(storage, legacyKeys.rooms);
    const profileIssues = reconcileProfiles(data, seeds, archive);
    reconcileRooms(data, seeds);
    data.integration = { origin, profileIssues };
  }
  if (existing) {
    reconcileSeedStudents(data, seeds);
  }
  return { before, envelope, origin };
}

export function persistMigration(storage, { before, envelope, origin }) {
  if (before[DATA_KEY] === JSON.stringify(envelope)) return null;
  const backup = origin === 'fresh' ? null : backUp(storage, before);
  const next = JSON.stringify(envelope);
  storage.setItem(DATA_KEY, next);
  if (storage.getItem(DATA_KEY) !== next) throw new Error('Shared data write failed. Review storage before activation.');
  return backup;
}

export function initialize(storage, seeds) {
  validateUniqueStudentRecords(seeds.students);
  if (storage.getItem(DATA_KEY) !== null) {
    const { data } = readShared(storage);
    if (data.integration && !hasMissingSeedStudents(data, seeds)) return data;
  }
  const plan = prepareStorage(storage, seeds);
  persistMigration(storage, plan);
  return plan.envelope.data;
}
