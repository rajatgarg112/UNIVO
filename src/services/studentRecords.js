// Only the pre-588c32a labels are obsolete. A valid stored allocation always wins.
const oldLabels = new Map([
  ['STU001', 'A-204'], ['STU002', 'C-110'], ['STU003', 'B-312'],
  ['STU004', 'C-208'], ['STU006', 'C-305'], ['STU007', 'A-401'], ['STU008', 'C-102'],
]);

export const isObsoleteLabel = student => oldLabels.has(student.id) && student.hostelRoom === oldLabels.get(student.id);

export function unique(items, field, value) {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const matches = items.filter(item => item?.[field] === value);
  return matches.length === 1 ? matches[0] : undefined;
}

export function resolveRoom(data, student) {
  const room = student.roomId
    ? unique(data.rooms, 'id', student.roomId)
    : unique(data.rooms, 'roomNumber', student.hostelRoom);
  if (!room || !unique(data.blocks, 'id', room.blockId) ||
      !unique(data.rooms, 'id', room.id) || !unique(data.rooms, 'roomNumber', room.roomNumber) ||
      (student.hostelRoom && student.hostelRoom !== room.roomNumber)) return undefined;
  return room;
}

export function validOccupancy({ capacity, occupiedBeds }) {
  return Number.isSafeInteger(capacity) && capacity > 0 &&
    Number.isSafeInteger(occupiedBeds) && occupiedBeds >= 0 && occupiedBeds <= capacity;
}

export function consistentRoom(data, room) {
  const linked = data.students.filter(s => s.roomId === room.id || s.hostelRoom === room.roomNumber);
  return validOccupancy(room) && linked.length <= room.occupiedBeds &&
    linked.every(s => resolveRoom(data, s) === room);
}

export const maintenance = room => String(room.status).trim().toLowerCase() === 'maintenance';

export function refreshStatus(room) {
  if (validOccupancy(room) && !maintenance(room)) {
    room.status = room.occupiedBeds === room.capacity ? 'Occupied' : 'Available';
  }
}

export function reconcileRooms(data, seeds) {
  for (const student of data.students) {
    const original = unique(seeds.students, 'id', student.id);
    if (!original || !unique(data.students, 'id', student.id) ||
        (student.rollNo && student.rollNo !== original.rollNo)) continue;
    const current = resolveRoom(data, student);
    if (current) {
      if (!student.roomId) student.roomId = current.id;
      continue;
    }
    if (!isObsoleteLabel(student) ||
        data.rooms.some(r => r.roomNumber === student.hostelRoom) ||
        (student.roomId && student.roomId !== original.roomId)) continue;

    const target = resolveRoom(data, original);
    const expected = resolveRoom(seeds, original);
    if (!target || target.blockId !== expected?.blockId || maintenance(target) || !validOccupancy(target)) continue;
    // The old G-104 count included one resident outside students.json.
    // Restore only the lower bound implied by known residents, never decrease occupancy.
    const residents = data.students.filter(s => s !== student &&
      (s.roomId === target.id || s.hostelRoom === target.roomNumber));
    const required = residents.length + 1 + (target.id === 'rm-gamma-104' ? 1 : 0);
    if (required > target.capacity || residents.some(s => resolveRoom(data, s) !== target)) continue;
    student.roomId = target.id;
    student.hostelRoom = target.roomNumber;
    target.occupiedBeds = Math.max(target.occupiedBeds, required);
  }
  data.rooms.forEach(refreshStatus);
}

const editable = ['email', 'phone', 'location', 'avatar', 'address', 'bio', 'skills'];
function validField(field, value) {
  if (field === 'skills') return Array.isArray(value) && value.every(v => typeof v === 'string' && v.trim());
  if (typeof value !== 'string') return false;
  if (field === 'email') return /^[^\s@]+@[^\s@]+$/.test(value);
  if (field === 'phone' || field === 'location') return Boolean(value.trim());
  return true;
}

export function updateProfile(student, changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes) ||
      !Object.keys(changes).length || !Object.entries(changes).every(([key, value]) =>
        editable.includes(key) && validField(key, value))) throw new Error('Invalid or protected profile field.');
  return Object.assign(student, changes);
}

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function reconcileProfiles(data, seeds, legacy) {
  const issues = [];
  if (!Array.isArray(legacy)) return ['Invalid uv_students_data archive'];
  for (const [index, row] of legacy.entries()) {
    const student = unique(data.students, 'id', row?.id);
    const original = unique(seeds.students, 'id', row?.id);
    if (!student || !original || legacy.filter(s => s?.id === row.id).length !== 1 ||
        (row.rollNo && row.rollNo !== student.rollNo) || (student.rollNo && student.rollNo !== original.rollNo)) {
      issues.push('Unresolved profile at index ' + index);
      continue;
    }
    for (const field of editable) {
      if (!Object.hasOwn(row, field) || equal(row[field], original[field]) || equal(row[field], student[field])) continue;
      if (!validField(field, row[field]) ||
          (student[field] !== undefined && !equal(student[field], original[field]))) {
        issues.push(student.id + ' invalid or conflicting ' + field);
        continue;
      }
      student[field] = row[field];
    }
  }
  return issues;
}

export function validateUniqueStudentRecords(students) {
  if (!Array.isArray(students)) throw new Error('Invalid student records collection.');
  const ids = new Set();
  const rollNos = new Set();
  for (const student of students) {
    if (!student || typeof student !== 'object' || Array.isArray(student)) {
      throw new Error('Invalid student record entry.');
    }
    if (typeof student.id !== 'string' || !student.id.trim()) {
      throw new Error('Student record missing valid ID.');
    }
    const id = student.id.trim();
    if (ids.has(id)) throw new Error('Duplicate student ID: ' + id);
    ids.add(id);

    if (student.rollNo !== undefined && student.rollNo !== null) {
      if (typeof student.rollNo !== 'string' || !student.rollNo.trim()) {
        throw new Error('Student record missing valid roll number: ' + id);
      }
      const rollNo = student.rollNo.trim();
      if (rollNos.has(rollNo)) throw new Error('Duplicate student roll number: ' + rollNo);
      rollNos.add(rollNo);
    }
  }
  return { ids, rollNos };
}

export function hasMissingSeedStudents(data, seeds) {
  if (!Array.isArray(data?.students) || !Array.isArray(seeds?.students)) return false;
  const existingIds = new Set(data.students.map(s => (typeof s?.id === 'string' ? s.id.trim() : '')));
  return seeds.students.some(s => typeof s?.id === 'string' && s.id.trim() && !existingIds.has(s.id.trim()));
}

export function reconcileSeedStudents(data, seeds) {
  const { ids: existingIds } = validateUniqueStudentRecords(data.students);
  validateUniqueStudentRecords(seeds.students);

  const missing = seeds.students.filter(s => !existingIds.has(s.id.trim()));
  if (!missing.length) return [];

  const additions = missing.map(s => structuredClone(s));
  validateUniqueStudentRecords([...data.students, ...additions]);

  data.students.push(...additions);
  return additions.map(s => s.id);
}
