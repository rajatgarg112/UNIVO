import { screen, within } from '@testing-library/react';
import { renderApp } from './renderApp';

function seedInbox() {
  localStorage.setItem('uv_notifications', JSON.stringify([
    { id: 'a', recipientId: 'STU001', title: 'New marks', message: 'Open your results.', isRead: false },
    { id: 'b', recipientId: 'STU001', title: 'New notes', message: 'Check the reading list.', isRead: false },
    { id: 'c', recipientId: 'FAC001', title: 'Staff meeting', message: 'Room 401', isRead: false },
  ]));
}

test('after sign-in, reading one update in the inbox also decreases the dashboard bell count', async () => {
  seedInbox();
  const { user } = renderApp('/login');
  await user.click(await screen.findByRole('button', { name: 'Demo Student' }));
  await user.click(screen.getByRole('button', { name: 'Sign In as Student' }));
  const bell = await screen.findByTitle('Notifications');
  expect(bell).toHaveTextContent('2');
  await user.click(bell);

  expect(await screen.findByRole('heading', { name: 'New marks' })).toBeVisible();
  expect(screen.queryByText('Staff meeting')).not.toBeInTheDocument();
  const inbox = screen.getAllByRole('article');
  const marks = inbox.find(article => within(article).queryByText('New marks'));
  await user.click(within(marks).getByRole('button', { name: 'Mark as read' }));
  expect(within(marks).getByText('Read')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Mark as read' })).toBeVisible();
  expect(bell).toHaveTextContent('1');
});

test('marking all as read persists for the student and leaves the faculty inbox unread', async () => {
  seedInbox();
  const { user, unmount } = renderApp('/student/notifications', 'student');
  await user.click(await screen.findByRole('button', { name: 'Mark all as read' }));
  expect(screen.getAllByText('Read')).toHaveLength(2);
  expect(screen.getByTitle('Notifications')).not.toHaveTextContent(/\d/);
  unmount();

  const student = renderApp('/student/notifications');
  expect(await screen.findAllByText('Read')).toHaveLength(2);
  student.unmount();

  renderApp('/faculty/notifications', 'faculty');
  expect(await screen.findByRole('heading', { name: 'Staff meeting' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Mark as read' })).toBeVisible();
  expect(screen.queryByText('New marks')).not.toBeInTheDocument();
});

test('a recipient without updates sees an empty inbox', async () => {
  renderApp('/student/notifications', 'student');
  expect(await screen.findByText('No notifications.')).toBeVisible();
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
});
