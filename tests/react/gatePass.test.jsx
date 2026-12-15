import { screen, within } from '@testing-library/react';
import { DATA_KEY } from '@/services/storage';
import { renderApp } from './renderApp';

test('Student history pairs each decision with its latest Warden remarks and only pending passes can be cancelled', async () => {
  const initial = renderApp('/student/hostel/gatepass', 'student');
  expect(await screen.findByText('No Gate Passes Found')).toBeVisible();
  initial.unmount();

  const envelope = JSON.parse(localStorage.getItem(DATA_KEY));
  const decisions = [
    ['approved', 'Visit family', 'Family contacted'],
    ['rejected', 'Book fair', 'Exam scheduled'],
    ['returned', 'Weekend visit', 'Checked in at gate'],
    ['pending', 'Shopping trip', null],
  ];
  envelope.data.gatePasses = decisions.map(([status, reason, remarks]) => ({
    id: status, studentId: 'STU001', roomId: 'rm-alpha-102', hostelId: 'alpha',
    departureAt: '2099-01-01T10:00', returnAt: '2099-01-01T18:00', status, reason, remarks,
  }));
  localStorage.setItem(DATA_KEY, JSON.stringify(envelope));
  renderApp('/student/hostel/gatepass');
  for (const [status, reason, remarks] of decisions) {
    const card = within((await screen.findByText(reason)).closest('.gate-pass-card'));
    expect(card.getByText(new RegExp('^' + status + '$', 'i'))).toBeVisible();
    if (remarks) {
      expect(card.getByText('Warden Remarks')).toBeVisible();
      expect(card.getByText(remarks)).toBeVisible();
      expect(card.queryByRole('button')).not.toBeInTheDocument();
    } else {
      expect(card.queryByText('Warden Remarks')).not.toBeInTheDocument();
      expect(card.getByRole('button', { name: 'Cancel Request' })).toBeEnabled();
    }
  }
});
