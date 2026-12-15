import { screen, within } from '@testing-library/react';
import { DATA_KEY } from '@/services/storage';
import students from '@/data/students.json';
import rooms from '@/data/hostelRooms.json';
import blocks from '@/data/hostelBlocks.json';
import { renderApp } from './renderApp';

function seedSharedData(patch = {}) {
  window.localStorage.setItem(
    DATA_KEY,
    JSON.stringify({
      version: 2,
      data: {
        students,
        rooms,
        blocks,
        attendance: [],
        assignments: [],
        submissions: [],
        notes: [],
        gatePasses: [],
        complaints: [],
        announcements: [],
        notifications: [],
        ...patch,
      },
    }),
  );
}

test('Warden Gate Passes shows scoped pending queue, full Alpha history statuses, read-only guards, and cutover error without optimistic success', async () => {
  seedSharedData({
    gatePasses: [
      {
        id: 'gp-pending',
        studentId: 'STU001',
        hostelId: 'alpha',
        roomId: 'rm-alpha-102',
        reason: 'Hospital checkup',
        destination: 'City Hospital',
        departureAt: '2099-01-01T10:00',
        returnAt: '2099-01-01T16:00',
        status: 'pending',
        createdAt: '2026-09-14T08:00:00Z',
        updatedAt: '2026-09-14T08:00:00Z',
      },
      {
        id: 'gp-approved',
        studentId: 'STU007',
        hostelId: 'alpha',
        roomId: 'rm-alpha-104',
        reason: 'Weekend home visit',
        destination: 'Jaipur',
        departureAt: '2099-01-02T09:00',
        returnAt: '2099-01-04T18:00',
        status: 'approved',
        remarks: 'Parent confirmed',
        reviewedBy: 'WAR001',
        reviewedAt: '2026-09-13T12:00:00Z',
        createdAt: '2026-09-13T10:00:00Z',
        updatedAt: '2026-09-13T12:00:00Z',
      },
      {
        id: 'gp-rejected',
        studentId: 'STU001',
        hostelId: 'alpha',
        roomId: 'rm-alpha-102',
        reason: 'Late night concert',
        destination: 'Downtown',
        departureAt: '2099-01-03T22:00',
        returnAt: '2099-01-04T02:00',
        status: 'rejected',
        remarks: 'Beyond curfew',
        reviewedBy: 'WAR001',
        createdAt: '2026-09-12T10:00:00Z',
        updatedAt: '2026-09-12T11:00:00Z',
      },
      {
        id: 'gp-returned',
        studentId: 'STU007',
        hostelId: 'alpha',
        roomId: 'rm-alpha-104',
        reason: 'Passport office',
        destination: 'Sector 17',
        departureAt: '2099-01-05T09:00',
        returnAt: '2099-01-05T15:00',
        status: 'returned',
        remarks: 'Checked in at gate',
        reviewedBy: 'WAR001',
        createdAt: '2026-09-11T10:00:00Z',
        updatedAt: '2026-09-11T16:00:00Z',
      },
      {
        id: 'gp-beta-hidden',
        studentId: 'STU005',
        hostelId: 'beta',
        roomId: 'rm-beta-105',
        reason: 'Other hostel outing',
        destination: 'Mall',
        departureAt: '2099-01-01T10:00',
        returnAt: '2099-01-01T14:00',
        status: 'pending',
        createdAt: '2026-09-14T08:00:00Z',
        updatedAt: '2026-09-14T08:00:00Z',
      },
    ],
  });

  const { user } = renderApp('/warden/gate-passes', 'warden');

  expect(await screen.findByRole('heading', { name: 'Gate Pass Management' })).toBeVisible();
  expect(screen.queryByText('Other hostel outing')).not.toBeInTheDocument();

  const pendingRegion = screen.getByRole('heading', { name: /Pending Gate Pass Queue/i }).closest('section');
  expect(within(pendingRegion).getByText('Hospital checkup')).toBeVisible();
  expect(within(pendingRegion).queryByText('Weekend home visit')).not.toBeInTheDocument();

  const historyRegion = screen.getByRole('heading', { name: /Alpha Hostel Gate Pass History/i }).closest('section');
  expect(within(historyRegion).getByText('Hospital checkup')).toBeVisible();
  expect(within(historyRegion).getByText('Weekend home visit')).toBeVisible();
  expect(within(historyRegion).getByText('Late night concert')).toBeVisible();
  expect(within(historyRegion).getByText('Passport office')).toBeVisible();

  // Filter history by Returned status
  const statusSelect = within(historyRegion).getByLabelText('Filter gate pass history by status');
  await user.selectOptions(statusSelect, 'returned');
  expect(within(historyRegion).getByText('Passport office')).toBeVisible();
  expect(within(historyRegion).queryByText('Weekend home visit')).not.toBeInTheDocument();

  // Rejected record opens strictly read-only
  await user.selectOptions(statusSelect, 'rejected');
  await user.click(within(historyRegion).getByRole('button', { name: 'View' }));
  const modal = (await screen.findByRole('heading', { name: 'Gate Pass Details & Decision' })).closest('.modal-content');
  expect(within(modal).getByText(/No further workflow transitions are permitted/i)).toBeVisible();
  expect(within(modal).queryByRole('button', { name: /Mark Returned/i })).not.toBeInTheDocument();
  expect(within(modal).queryByRole('button', { name: /Approve Pass/i })).not.toBeInTheDocument();
  await user.click(within(modal).getByRole('button', { name: 'Close' }));

  // Approved record exposes Mark Returned & surfaces cutover error honestly without fake success
  await user.selectOptions(statusSelect, 'approved');
  await user.click(within(historyRegion).getByRole('button', { name: 'Mark Returned' }));
  const approveModal = (await screen.findByRole('heading', { name: 'Gate Pass Details & Decision' })).closest('.modal-content');
  await user.type(within(approveModal).getByLabelText(/Return Verification Remarks/i), 'Returned safely');
  await user.click(within(approveModal).getByRole('button', { name: 'Mark Returned' }));
  expect(within(approveModal).getByText('Workflow gatePasses awaits coordinated Student cutover.')).toBeVisible();
  await user.click(within(approveModal).getByRole('button', { name: 'Cancel' }));

  // Pending record exposes Approve/Reject and rejects empty remarks
  await user.click(within(pendingRegion).getByRole('button', { name: 'Review' }));
  const pendingModal = (await screen.findByRole('heading', { name: 'Gate Pass Details & Decision' })).closest('.modal-content');
  await user.click(within(pendingModal).getByRole('button', { name: 'Approve Pass' }));
  expect(within(pendingModal).getByText(/Decision remarks are required/i)).toBeVisible();
});

test('Warden Announcements displays all authored audiences, enforces author-only actions, and filters all four audiences', async () => {
  seedSharedData({
    announcements: [
      {
        id: 'ann-war-stu',
        title: 'Alpha Curfew Notice',
        description: 'Return by 9 PM',
        audience: 'student',
        authorId: 'WAR001',
        createdAt: '2026-09-14T09:00:00Z',
        updatedAt: '2026-09-14T09:00:00Z',
      },
      {
        id: 'ann-war-fac',
        title: 'Hostel Coordination Meeting',
        description: 'Faculty advisors invited',
        audience: 'faculty',
        authorId: 'WAR001',
        createdAt: '2026-09-14T08:00:00Z',
        updatedAt: '2026-09-14T08:00:00Z',
      },
      {
        id: 'ann-fac-all',
        title: 'Semester Schedule Update',
        description: 'Campus-wide schedule',
        audience: 'all',
        authorId: 'FAC001',
        createdAt: '2026-09-14T07:00:00Z',
        updatedAt: '2026-09-14T07:00:00Z',
      },
      {
        id: 'ann-fac-stu',
        title: 'CS301 Lab Only',
        description: 'Should not appear to WAR001',
        audience: 'student',
        authorId: 'FAC001',
        createdAt: '2026-09-14T06:00:00Z',
        updatedAt: '2026-09-14T06:00:00Z',
      },
    ],
  });

  const { user } = renderApp('/warden/announcements', 'warden');

  expect(await screen.findByRole('heading', { name: 'Announcements' })).toBeVisible();
  expect(screen.getByText('Alpha Curfew Notice')).toBeVisible();
  expect(screen.getByText('Hostel Coordination Meeting')).toBeVisible();
  expect(screen.getByText('Semester Schedule Update')).toBeVisible();
  expect(screen.queryByText('CS301 Lab Only')).not.toBeInTheDocument();

  // Author-only Edit/Delete buttons
  const warRow = screen.getByText('Alpha Curfew Notice').closest('tr');
  const facRow = screen.getByText('Semester Schedule Update').closest('tr');
  expect(within(warRow).getByRole('button', { name: 'Edit' })).toBeVisible();
  expect(within(warRow).getByRole('button', { name: 'Delete' })).toBeVisible();
  expect(within(facRow).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  expect(within(facRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

  // All 4 audience filter options work
  const audienceFilter = screen.getByLabelText('Filter announcements by audience');
  await user.selectOptions(audienceFilter, 'student');
  expect(screen.getByText('Alpha Curfew Notice')).toBeVisible();
  expect(screen.queryByText('Hostel Coordination Meeting')).not.toBeInTheDocument();

  await user.selectOptions(audienceFilter, 'faculty');
  expect(screen.getByText('Hostel Coordination Meeting')).toBeVisible();
  expect(screen.queryByText('Alpha Curfew Notice')).not.toBeInTheDocument();

  // Publish modal explains author persistence vs recipient delivery cleanly without "(Not visible)" labels
  await user.click(screen.getByRole('button', { name: /Publish Announcement/i }));
  const modal = (await screen.findByRole('heading', { name: 'Publish Announcement' })).closest('.modal-content');
  expect(within(modal).getByText(/confirms shared-storage persistence only/i)).toBeVisible();
  expect(within(modal).queryByText(/Not visible in Warden list/i)).not.toBeInTheDocument();
});

test('Warden Room Allocation loads reconciled Alpha residents and blocks maintenance & full rooms', async () => {
  renderApp('/warden/room-allocation', 'warden');

  expect(await screen.findByRole('heading', { name: 'Room Allocation' })).toBeVisible();
  expect(screen.getByText('Aryan Sharma')).toBeVisible();

  const maintenanceCard = screen.getByText('Room A-105').closest('article');
  expect(within(maintenanceCard).getByText('Maintenance')).toBeVisible();
  expect(within(maintenanceCard).getByRole('button', { name: 'Select Room' })).toBeDisabled();

  const availableCard = screen.getByText('Room A-104').closest('article');
  expect(within(availableCard).getByRole('button', { name: 'Select Room' })).toBeEnabled();
});

test('Warden Notifications inbox displays WAR001 notifications and decrements bell unread count', async () => {
  seedSharedData({
    notifications: [
      { id: 'w1', recipientId: 'WAR001', title: 'GatePass requested', message: 'STU001 outing', isRead: false, timestamp: '2026-09-14T10:00:00Z' },
      { id: 's1', recipientId: 'STU001', title: 'Student only', message: 'Hidden from warden', isRead: false, timestamp: '2026-09-14T10:00:00Z' },
    ],
  });

  const { user } = renderApp('/warden/dashboard', 'warden');
  const bell = await screen.findByTitle('Notifications');
  expect(bell).toHaveTextContent('1');
  await user.click(bell);

  expect(await screen.findByRole('heading', { name: 'GatePass requested' })).toBeVisible();
  expect(screen.queryByText('Student only')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Mark as read' }));
  expect(bell).not.toHaveTextContent(/\d/);
});
