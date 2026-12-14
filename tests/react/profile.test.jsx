import { screen } from '@testing-library/react';
import { readSession } from '@context/authSession';
import { renderApp } from './renderApp';

test('a whitespace-only phone number fails validation and leaves the stored profile unchanged', async () => {
  const { user, unmount } = renderApp('/student/profile', 'student');
  await user.click(await screen.findByRole('button', { name: 'Edit Personal Info' }));
  const phone = screen.getByRole('textbox', { name: 'Phone Number' });
  const originalPhone = phone.value;
  await user.clear(phone);
  await user.type(phone, '   ');
  await user.click(screen.getByRole('button', { name: 'Save Profile' }));

  expect(screen.getByRole('alert')).toHaveTextContent('Invalid or protected profile field.');
  expect(phone).toBeVisible();
  unmount();
  renderApp('/student/profile');
  expect(await screen.findByText(originalPhone)).toBeVisible();
});

test('saving personal details updates the session and restores the shared record after remount', async () => {
  const { user, unmount } = renderApp('/student/profile', 'student');
  await user.click(await screen.findByRole('button', { name: 'Edit Personal Info' }));
  const email = screen.getByRole('textbox', { name: 'Personal Email' });
  const skills = screen.getByRole('textbox', { name: /Skills/ });
  await user.clear(email);
  await user.type(email, 'aryan@example.org');
  await user.clear(skills);
  await user.type(skills, 'Design,  Robotics, ');
  await user.click(screen.getByRole('button', { name: 'Save Profile' }));

  expect(screen.getByText('Profile updated successfully')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Save Profile' })).not.toBeInTheDocument();
  expect(readSession(localStorage)).toMatchObject({ id: 'STU001', email: 'aryan@example.org' });
  unmount();

  const reopened = renderApp('/student/profile');
  expect(await screen.findByText('Robotics')).toBeVisible();
  expect(screen.getByText('Design')).toBeVisible();
  await reopened.user.click(screen.getByRole('button', { name: 'Edit Personal Info' }));
  expect(screen.getByRole('textbox', { name: 'Personal Email' })).toHaveValue('aryan@example.org');
});
