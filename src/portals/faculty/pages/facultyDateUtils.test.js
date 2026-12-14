import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatClassLabel,
  formatShortDate,
  getInitials,
  getTodayLocalDate,
  isValidAvatarUrl,
  isValidEmail,
  isValidHttpUrl,
  parseClassId,
  toDueDateEndOfDayIso,
  toLocalDateInputValue,
  toLocalDateKey,
} from './facultyDateUtils.js';

test('toDueDateEndOfDayIso stores local end-of-day timestamp for same-day submissions', () => {
  const todayLocal = getTodayLocalDate();
  const iso = toDueDateEndOfDayIso(todayLocal);
  assert.ok(iso, 'ISO timestamp should be produced for valid YYYY-MM-DD');

  const parsedMs = Date.parse(iso);
  assert.ok(Number.isFinite(parsedMs));

  const [year, month, day] = todayLocal.split('-').map(Number);
  const localMorning = new Date(year, month - 1, day, 8, 30, 0, 0).getTime();
  const localLateNight = new Date(year, month - 1, day, 23, 59, 0, 0).getTime();
  assert.ok(parsedMs > localMorning);
  assert.ok(parsedMs > localLateNight);
  assert.equal(toLocalDateInputValue(iso), todayLocal);
});

test('toDueDateEndOfDayIso rejects invalid calendar dates and malformed strings', () => {
  assert.equal(toDueDateEndOfDayIso(''), '');
  assert.equal(toDueDateEndOfDayIso('not-a-date'), '');
  assert.equal(toDueDateEndOfDayIso('2026-02-30'), '');
  assert.equal(toDueDateEndOfDayIso('2026-13-01'), '');
});

test('toLocalDateKey aligns announcement date filtering with local calendar day', () => {
  const localLateNight = new Date(2026, 11, 14, 0, 15, 0, 0);
  const iso = localLateNight.toISOString();
  assert.equal(toLocalDateKey(iso), '2026-12-14');
  assert.equal(toLocalDateKey('2026-12-14'), '2026-12-14');
  assert.equal(toLocalDateKey('invalid'), '');
});

test('toLocalDateInputValue and formatShortDate preserve date-only strings cleanly', () => {
  assert.equal(toLocalDateInputValue('2099-01-01'), '2099-01-01');
  assert.match(formatShortDate('2099-01-01'), /2099/);
  assert.equal(formatShortDate(''), '—');
});

test('class, avatar, and validation utilities handle expected inputs and edge cases', () => {
  assert.deepEqual(parseClassId('Computer Science:6:A'), {
    id: 'Computer Science:6:A',
    department: 'Computer Science',
    semester: '6',
    section: 'A',
  });
  assert.equal(
    formatClassLabel('Computer Science:6:B'),
    'Computer Science • Sem 6 (Sec B)',
  );
  assert.equal(getInitials('Dr. Priya Nair'), 'DP');
  assert.equal(getInitials(''), 'FA');
  assert.equal(isValidEmail('priya@universityverse.edu'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidHttpUrl('https://example.com/file.pdf'), true);
  assert.equal(isValidHttpUrl('ftp://example.com/file.pdf'), false);
  assert.equal(isValidAvatarUrl(''), true);
  assert.equal(isValidAvatarUrl('https://example.com/avatar.png'), true);
  assert.equal(isValidAvatarUrl('javascript:alert(1)'), false);
});

