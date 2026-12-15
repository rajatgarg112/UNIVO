import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '@/App';
import { DEMO_USERS } from '@/config/demoAccounts';
import { persistSession } from '@context/authSession';

// Leave storage intact on remount so tests can verify persistence across sessions.
export function renderApp(path, role) {
  if (role) persistSession(window.localStorage, DEMO_USERS[role]);
  window.history.replaceState(null, '', path);
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  return { user, ...render(<App />) };
}
