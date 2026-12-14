import timetableData from '../../../data/timetable.json';
import { DEMO_USERS } from '../../../config/demoAccounts';

export {
  formatClassLabel,
  formatDateTime,
  formatDateToLocalKey,
  formatShortDate,
  getInitials,
  getTodayLocalDate,
  getTodayUtcDate,
  isValidAvatarUrl,
  isValidEmail,
  isValidHttpUrl,
  parseClassId,
  toDueDateEndOfDayIso,
  toLocalDateInputValue,
  toLocalDateKey,
} from './facultyDateUtils';

export const TIMETABLE_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const TIMETABLE_DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Return timetable slots assigned to the logged-in faculty member.
 * Keeps matching canonical demo faculty name when FAC001 edits their display name.
 */
export function getFacultyTimetableByDay(user) {
  const schedule = timetableData?.schedule || {};
  const matchNames = new Set(
    [
      user?.name,
      user?.id === DEMO_USERS.faculty.id ? DEMO_USERS.faculty.name : null,
    ]
      .filter(Boolean)
      .map((n) => n.trim().toLowerCase()),
  );

  const byDay = {};
  for (const day of TIMETABLE_DAYS) {
    const key = day.toLowerCase();
    const daySlots = Array.isArray(schedule[key]) ? schedule[key] : [];
    byDay[day] = daySlots.filter((slot) =>
      matchNames.has(String(slot.faculty || '').trim().toLowerCase()),
    );
  }
  return byDay;
}

/**
 * Flatten faculty timetable entries in weekly day order.
 */
export function getAllFacultyTimetableSlots(user) {
  const byDay = getFacultyTimetableByDay(user);
  return TIMETABLE_DAYS.flatMap((day) =>
    byDay[day].map((slot) => ({ ...slot, day })),
  );
}

/**
 * Get index (0 = Monday .. 5 = Saturday) for today (Sunday defaults to 0 / Monday).
 */
export function getTodayTimetableIndex() {
  const day = new Date().getDay();
  return day === 0 ? 0 : day - 1;
}

/**
 * Return upcoming faculty timetable slots starting from today's weekday order.
 */
export function getUpcomingFacultySlots(user, limit = 5) {
  const byDay = getFacultyTimetableByDay(user);
  const startIdx = getTodayTimetableIndex();
  const ordered = [];

  for (let offset = 0; offset < TIMETABLE_DAYS.length; offset += 1) {
    const dayIndex = (startIdx + offset) % TIMETABLE_DAYS.length;
    const day = TIMETABLE_DAYS[dayIndex];
    for (const slot of byDay[day]) {
      ordered.push({ ...slot, day, isToday: offset === 0 && new Date().getDay() !== 0 });
    }
  }
  return ordered.slice(0, limit);
}

/**
 * Read-only check of uv_shared_cutover workflow flag.
 * Never mutates or enables cutover flags.
 */
export function isWorkflowCutoverEnabled(workflow) {
  try {
    const raw = window.localStorage.getItem('uv_shared_cutover');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && typeof parsed === 'object' && parsed[workflow] === true);
  } catch {
    return false;
  }
}
