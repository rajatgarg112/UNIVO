const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Format a Date instance into local YYYY-MM-DD.
 */
export function formatDateToLocalKey(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Return today's YYYY-MM-DD in the user's local timezone.
 */
export function getTodayLocalDate(now = new Date()) {
  return formatDateToLocalKey(now);
}

/**
 * Return today's YYYY-MM-DD in UTC matching universityService.js attendance date guard.
 */
export function getTodayUtcDate(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Convert an ISO timestamp or YYYY-MM-DD string into a local YYYY-MM-DD key
 * matching local date/time displays.
 */
export function toLocalDateKey(value) {
  if (!value) return '';
  const str = String(value).trim();
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(str);
  if (dateOnlyMatch) {
    return str;
  }
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return '';
  return formatDateToLocalKey(new Date(parsed));
}

/**
 * Convert a local YYYY-MM-DD date picker string to an ISO timestamp representing
 * the end of that calendar day (23:59:59.999 local time) so same-day assignments
 * remain submittable until the end of their due date.
 */
export function toDueDateEndOfDayIso(dateString) {
  const match = DATE_ONLY_PATTERN.exec(String(dateString || '').trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const localEnd = new Date(year, month - 1, day, 23, 59, 59, 999);
  if (
    Number.isNaN(localEnd.getTime()) ||
    localEnd.getFullYear() !== year ||
    localEnd.getMonth() !== month - 1 ||
    localEnd.getDate() !== day
  ) {
    return '';
  }
  return localEnd.toISOString();
}

/**
 * Convert a stored dueAt value (YYYY-MM-DD or ISO timestamp) into YYYY-MM-DD
 * for <input type="date"> without UTC off-by-one drift.
 */
export function toLocalDateInputValue(value) {
  return toLocalDateKey(value);
}

/**
 * Format a YYYY-MM-DD or ISO date string safely in local calendar time.
 */
export function formatShortDate(dateValue) {
  if (!dateValue) return '—';
  const str = String(dateValue).trim();
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(str);
  if (dateOnlyMatch) {
    const localDate = new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
    );
    if (Number.isNaN(localDate.getTime())) return str;
    return localDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const parsed = Date.parse(str);
  if (Number.isNaN(parsed)) return str;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format an ISO timestamp safely for display in local time.
 */
export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) return String(isoString);
  return new Date(parsed).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Parse a canonical classId (`department:semester:section`) into structured fields.
 */
export function parseClassId(classId) {
  if (typeof classId !== 'string' || !classId.trim()) {
    return { id: '', department: 'Unknown', semester: '—', section: '—' };
  }
  const [department = 'Unknown', semester = '—', section = '—'] = classId.split(':');
  return { id: classId, department, semester, section };
}

/**
 * Format a canonical classId for display.
 */
export function formatClassLabel(classId) {
  const parsed = parseClassId(classId);
  return `${parsed.department} • Sem ${parsed.semester} (Sec ${parsed.section})`;
}

/**
 * Compute avatar initials from a full name.
 */
export function getInitials(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'FA';
  return parts
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Basic email format validation.
 */
export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

/**
 * Validate optional avatar URL (empty or http(s)/data image URL).
 */
export function isValidAvatarUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return true;
  return /^https?:\/\/.+/i.test(trimmed) || /^data:image\/.+;base64,.+/i.test(trimmed);
}

/**
 * Validate HTTP(S) URL for content links.
 */
export function isValidHttpUrl(value) {
  return /^https?:\/\/.+/i.test(String(value || '').trim());
}

