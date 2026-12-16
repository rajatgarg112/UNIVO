import { screen } from '@testing-library/react';
import { DATA_KEY, FLAGS_KEY, legacyKeys } from '@/services/storage';
import { initializeFreshDemo } from '@/services/workflowMigration';
import { getSubjectAttendanceStats, getOverallAttendanceStats } from '@/pages/Attendance/attendanceStats';
import { renderApp } from './renderApp';

test('existing installations can enable verified workflows from the portal, leaving opt-outs alone', async () => {
  localStorage.setItem(FLAGS_KEY, JSON.stringify({ attendance: true, notes: false }));
  const { user } = renderApp('/student/dashboard', 'student');
  const button = await screen.findByRole('button', { name: 'Enable verified workflows' });
  const before = localStorage.getItem(DATA_KEY);
  await user.click(button);
  expect(screen.queryByRole('button', { name: 'Enable verified workflows' })).toBeNull();
  expect(screen.getByText(/Left disabled by existing settings/)).toHaveTextContent('Notes');
  expect(localStorage.getItem(DATA_KEY)).toBe(before);
  expect(JSON.parse(localStorage.getItem(FLAGS_KEY))).toEqual({
    attendance: true, notes: false, assignments: true, announcements: true,
    rooms: true, gatePasses: true, complaints: true,
  });
});

test('invalid legacy complaints remain blocked and the portal provides recovery guidance', async () => {
  localStorage.setItem(legacyKeys.complaints, 'bad archive');
  const { user } = renderApp('/student/hostel/requests', 'student');
  await user.click(await screen.findByRole('button', { name: 'Enable verified workflows' }));
  expect(screen.getByText(/Keep the original data/)).toBeVisible();
  expect(localStorage.getItem(legacyKeys.complaints)).toBe('bad archive');
  expect(JSON.parse(localStorage.getItem(FLAGS_KEY)).complaints).toBeUndefined();
});

test('Student dashboard uses the current day and the shared Monday timetable', async () => {
  renderApp('/student/dashboard', 'student');
  expect(await screen.findByText('Monday, 14 September 2026')).toBeVisible();
  expect(screen.getByText('Data Structures & Algorithms (CS301)')).toBeVisible();
  expect(screen.getByText('Computer Networks Lab (CS303L)')).toBeVisible();
  expect(screen.queryByText('Machine Learning')).toBeNull();
});

test('Alpha occupancy includes maintenance beds but only one bed is available', async () => {
  const view = renderApp('/warden/dashboard', 'warden');
  expect(await screen.findByText('3 vacant · 1 available for allocation')).toBeVisible();
  expect(screen.getByText('7 / 10 Beds Occupied')).toBeVisible();
  view.unmount();
  renderApp('/warden/hostel');
  expect(await screen.findByText('3 vacant · 1 available for allocation')).toBeVisible();
});

test('excused rows leave Student history unchanged and are excluded from the Faculty rate', async () => {
  initializeFreshDemo(localStorage);
  const envelope = JSON.parse(localStorage.getItem(DATA_KEY));
  const rows = ['excused', 'present', 'absent'].map((status, i) => ({
    id: 'attendance-' + i, classId: 'Computer Science:6:A', facultyId: 'FAC001',
    date: '2026-09-1' + i, studentId: 'STU001', subjectId: 'CS301', status,
  }));
  const totals = getOverallAttendanceStats(getSubjectAttendanceStats([rows[0]]));
  expect(totals).toMatchObject({ attended: 122, total: 143 });
  envelope.data.attendance = rows;
  localStorage.setItem(DATA_KEY, JSON.stringify(envelope));
  const view = renderApp('/faculty/dashboard', 'faculty');
  expect(await screen.findAllByText('50%')).toHaveLength(2);
  view.unmount();
  envelope.data.attendance = [rows[0]];
  localStorage.setItem(DATA_KEY, JSON.stringify(envelope));
  const next = renderApp('/faculty/dashboard');
  await screen.findByText('Excused');
  expect(next.container.querySelector('.faculty-attendance-rate-val')).toHaveTextContent('—');
});
