import { isSupportedRole } from '../config/roles.js';
import { DEMO_CREDENTIALS, DEMO_USERS } from '../config/demoAccounts.js';

export const STORAGE_KEY = 'uv_auth';
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Explicit allowlist: profile edits can never change identity, role or login state.
export function profileChanges(data) {
  if (!isRecord(data)) return {};
  return Object.fromEntries(['name', 'email', 'avatar'].filter((key) =>
    typeof data[key] === 'string' && (key === 'avatar' || data[key].trim().length > 0),
  ).map((key) => [key, data[key]]));
}

export function sanitizeSession(value) {
  if (!isRecord(value) || !isSupportedRole(value.role) || value.isLoggedIn !== true) return null;
  const canonical = DEMO_USERS[value.role];
  if (value.id !== canonical.id || typeof value.name !== 'string' || !value.name.trim()
    || typeof value.email !== 'string' || !value.email.trim()
    || (value.avatar !== undefined && typeof value.avatar !== 'string')) return null;
  // Reconstruct known fields so passwords and arbitrary stored properties are discarded.
  return { ...canonical, ...profileChanges(value) };
}

export function readSession(storage) {
  try { return sanitizeSession(JSON.parse(storage.getItem(STORAGE_KEY))); }
  catch { return null; }
}

export function persistSession(storage, user) {
  try {
    const safe = sanitizeSession(user);
    if (safe) storage.setItem(STORAGE_KEY, JSON.stringify(safe));
    else storage.removeItem(STORAGE_KEY);
    return true;
  } catch { return false; }
}

export function authenticate(credentials) {
  if (!isRecord(credentials) || !isSupportedRole(credentials.role)) return null;
  const { role, email, password } = credentials;
  const expected = DEMO_CREDENTIALS[role];
  if (typeof email !== 'string' || email.trim().toLowerCase() !== expected.email || password !== expected.pass) return null;
  return { ...DEMO_USERS[role] };
}
