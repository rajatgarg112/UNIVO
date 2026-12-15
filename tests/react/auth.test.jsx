import { screen } from '@testing-library/react';
import { readSession } from '@context/authSession';
import { renderApp } from './renderApp';

test('a guest following a protected link reaches login with the full return path', async () => {
  const destination = '/student/profile?edit=true#contact';
  renderApp(destination);

  expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  expect(window.location.pathname).toBe('/login');
  expect(window.history.state.usr.from).toBe(destination);
  expect(screen.queryByRole('heading', { name: 'Student Profile' })).not.toBeInTheDocument();
});

test('student demo auto-fill and sign-in open the authenticated dashboard', async () => {
  const { user } = renderApp('/login');
  await user.click(await screen.findByRole('button', { name: 'Demo Student' }));
  expect(screen.getByRole('textbox')).toHaveValue('aryan@universityverse.edu');
  await user.click(screen.getByRole('button', { name: 'Sign In as Student' }));

  expect(await screen.findByRole('heading', { name: /Good Morning, Aryan Sharma/ })).toBeVisible();
  expect(window.location.pathname).toBe('/student/dashboard');
  expect(readSession(localStorage)).toMatchObject({ id: 'STU001', role: 'student' });
});

test('credentials for another role leave the user signed out', async () => {
  const { user } = renderApp('/login');
  await user.click(await screen.findByRole('button', { name: 'Demo Student' }));
  await user.click(screen.getByRole('button', { name: 'Faculty' }));
  await user.click(screen.getByRole('button', { name: 'Sign In as Faculty' }));

  expect(screen.getByText(/Invalid credentials for the selected role/)).toBeVisible();
  expect(window.location.pathname).toBe('/login');
  expect(readSession(localStorage)).toBeNull();
});

test('a student visiting a warden route is redirected to their own dashboard', async () => {
  renderApp('/warden/residents', 'student');

  expect(await screen.findByRole('heading', { name: /Good Morning, Aryan Sharma/ })).toBeVisible();
  expect(window.location.pathname).toBe('/student/dashboard');
  expect(screen.queryByRole('heading', { name: 'Residents' })).not.toBeInTheDocument();
});
