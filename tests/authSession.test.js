import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticate, sanitizeSession, profileChanges, readSession, persistSession, STORAGE_KEY } from '../src/context/authSession.js';
import { DEMO_CREDENTIALS } from '../src/config/demoAccounts.js';
import { getDashboardRoute, isSupportedRole } from '../src/config/roles.js';

for (const [role, id] of Object.entries({ student: 'STU001', faculty: 'FAC001', warden: 'WAR001' })) {
  test(`${role}: credentials, canonical identity and password-free session round trip`, () => {
    const { email, pass } = DEMO_CREDENTIALS[role];
    const user = authenticate({ role, email: ` ${email.toUpperCase()} `, password: pass });
    assert.equal(user.id, id);
    assert.equal(user.role, role);
    assert.equal(getDashboardRoute(role), `/${role}/dashboard`);
    const values = new Map();
    const storage = { getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
    assert.ok(persistSession(storage, { ...user, password: pass, pass, arbitrary: 'discard' }));
    assert.deepEqual(readSession(storage), user);
    assert.ok(!storage.getItem(STORAGE_KEY).includes(pass));
    assert.ok(!storage.getItem(STORAGE_KEY).includes('arbitrary'));
    persistSession(storage, null);
    assert.equal(readSession(storage), null);
    assert.equal(storage.getItem(STORAGE_KEY), null);
    assert.equal(authenticate({ role, email, password: 'wrong' }), null);
    assert.equal(authenticate({ role, email: 'unknown@example.edu', password: pass }), null);
    assert.equal(authenticate({ ...user, isLoggedIn: true }), null);
  });
}

test('unsupported roles and malformed credentials never authenticate', () => {
  for (const role of ['admin', 'parent', 'toString', '__proto__', '', null, {}, []]) {
    assert.equal(isSupportedRole(role), false);
    assert.equal(getDashboardRoute(role), '/login');
    assert.equal(authenticate({ role, email: 'aryan@universityverse.edu', password: 'student123' }), null);
  }
  for (const data of [null, [], 'student', {}, { role: 'student' }]) assert.equal(authenticate(data), null);
});

test('malformed, unsupported and mismatched stored identities are rejected', () => {
  const good = authenticate({ role: 'student', email: DEMO_CREDENTIALS.student.email, password: 'student123' });
  for (const data of [null, [], true, 'text', {}, { ...good, isLoggedIn: 'true' },
    { ...good, role: 'admin' }, { ...good, role: 'faculty' }, { ...good, id: 'STUDENT001' },
    { ...good, name: {} }, { ...good, email: null }, { ...good, avatar: [] }]) assert.equal(sanitizeSession(data), null);
  assert.equal(readSession({ getItem: () => '{broken' }), null);
  assert.equal(readSession({ getItem: () => { throw new Error('blocked'); } }), null);
  assert.equal(persistSession(null, good), false);
});

test('profile updates preserve identity and strip privilege/password fields', () => {
  const user = authenticate({ role: 'student', email: DEMO_CREDENTIALS.student.email, password: 'student123' });
  const updated = { ...user, ...profileChanges({ name: 'Updated Student', email: 'new@example.edu', avatar: '',
    role: 'warden', id: 'WAR001', isLoggedIn: false, password: 'secret' }) };
  assert.equal(updated.role, 'student');
  assert.equal(updated.id, 'STU001');
  assert.equal(updated.isLoggedIn, true);
  assert.equal(updated.password, undefined);
  assert.equal(updated.name, 'Updated Student');
  assert.deepEqual(sanitizeSession(updated), updated);
  assert.deepEqual(profileChanges(null), {});
  assert.deepEqual(profileChanges({ name: '', email: [], avatar: {} }), {});
});
