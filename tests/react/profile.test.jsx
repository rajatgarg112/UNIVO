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

test('HostelOverview shows the updated student profile email after logout and fresh login', async () => {
  const { user, unmount } = renderApp('/student/profile', 'student');
  await user.click(await screen.findByRole('button', { name: 'Edit Personal Info' }));
  const email = screen.getByRole('textbox', { name: 'Personal Email' });
  await user.clear(email);
  await user.type(email, 'aryan.test@universityverse.edu');
  await user.click(screen.getByRole('button', { name: 'Save Profile' }));

  expect(screen.getByText('Profile updated successfully')).toBeVisible();

  await user.click(screen.getByTitle('Logout'));
  expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Demo Student' }));
  await user.click(screen.getByRole('button', { name: 'Sign In as Student' }));
  expect(await screen.findByRole('heading', { name: /Good Morning, Aryan Sharma/ })).toBeVisible();
  expect(readSession(localStorage)).toMatchObject({ id: 'STU001', email: 'aryan@universityverse.edu' });

  await user.click(screen.getByRole('link', { name: 'Hostel' }));
  expect(await screen.findByRole('heading', { name: 'My Hostel & Room' })).toBeVisible();
  expect(screen.getByText('aryan.test@universityverse.edu')).toBeVisible();
  expect(screen.queryByText('aryan@universityverse.edu')).not.toBeInTheDocument();
  expect(screen.getByText('CS2021001')).toBeVisible();
  expect(screen.getByRole('heading', { name: /Allocated Room — A-102/ })).toBeVisible();

  unmount();
});
