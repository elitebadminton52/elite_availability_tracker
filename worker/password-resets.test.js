import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './sqlite-fixture.js';
import { encryptRequest } from '../shared/envelope.js';
import { passwordHash, publicJwk } from './privacy.js';

const path = '/api/auth/forgot-password';
const oldPassword = 'a long test password';
const newPassword = 'a different new password';
const login = (f, password, username = 'player.test') => f.sensitive('/api/auth/login', { username, password });

test('reset passwords are encrypted in transit, hashed at rest, and only change after coach approval', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  const other = await f.approvedPlayer('other.player', 'Other Player');
  const original = f.db.prepare('SELECT * FROM user_accounts WHERE id = ?').get(player.accountId);
  const envelope = await encryptRequest(publicJwk(f.env), path, { username: ' PLAYER.TEST ', password: newPassword });
  assert.ok(!JSON.stringify(envelope).includes(newPassword));
  assert.ok(!JSON.stringify(envelope).includes('PLAYER.TEST'));
  const response = await f.request(path, envelope);
  assert.equal(response.status, 200);
  const reset = f.db.prepare('SELECT * FROM password_reset_requests').get();
  assert.equal(reset.account_id, player.accountId);
  assert.ok(!JSON.stringify(reset).includes(newPassword));
  assert.notEqual(reset.password_salt, original.password_salt);
  assert.equal(reset.password_hash, await passwordHash(newPassword, reset.password_salt, reset.password_iterations));
  assert.equal(f.db.prepare('SELECT password_hash FROM user_accounts WHERE id = ?').get(player.accountId).password_hash, original.password_hash);
  assert.equal((await login(f, newPassword)).status, 401);
  assert.equal((await login(f, oldPassword)).status, 200);
  const admin = await f.admin();
  assert.deepEqual(await (await f.request('/api/admin/password-resets', undefined, admin)).json(), {
    requests: [{ id: reset.id, name: 'Test Player', username: 'player.test' }],
  });
  assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/approve`, {}, admin)).status, 200);
  assert.equal((await f.request('/api/auth/me', undefined, player.cookie)).status, 401);
  assert.equal((await f.request('/api/auth/me', undefined, other.cookie)).status, 200);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM user_sessions WHERE account_id = ?').get(player.accountId).n, 0);
  assert.equal((await login(f, oldPassword)).status, 401);
  const signedIn = await login(f, newPassword);
  assert.equal(signedIn.status, 200);
  assert.deepEqual((await signedIn.json()).user, player.user);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM password_reset_requests').get().n, 0);
  assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/approve`, {}, admin)).status, 409);
  assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/decline`, {}, admin)).status, 409);
});

test('pending requests cannot be replaced; declining preserves passwords and sessions and allows a fresh request', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  const body = { username: 'player.test', password: newPassword };
  await f.sensitive(path, body);
  const first = f.db.prepare('SELECT * FROM password_reset_requests').get();
  const message = await (await f.sensitive(path, { ...body, password: 'a third possible password' })).json();
  assert.deepEqual(f.db.prepare('SELECT * FROM password_reset_requests').get(), first);
  const admin = await f.admin();
  assert.equal((await f.request(`/api/admin/password-resets/${first.id}/decline`, {}, admin)).status, 200);
  assert.equal((await f.request('/api/auth/me', undefined, player.cookie)).status, 200);
  assert.equal((await login(f, oldPassword)).status, 200);
  assert.equal((await login(f, newPassword)).status, 401);
  assert.deepEqual(await (await f.sensitive(path, body)).json(), message);
  const second = f.db.prepare('SELECT * FROM password_reset_requests').get();
  assert.ok(second.id > first.id);
  assert.equal((await f.request(`/api/admin/password-resets/${first.id}/approve`, {}, admin)).status, 409);
  assert.equal(f.db.prepare('SELECT id FROM password_reset_requests').get().id, second.id);
});

test('unknown, pending and rejected accounts receive the same generic response without creating requests', async (t) => {
  const f = fixture(t);
  const pendingId = await f.register('pending.player', 'Pending Player');
  const rejectedId = await f.register('rejected.player', 'Rejected Player');
  await f.request(`/api/admin/registrations/${rejectedId}/reject`, {}, await f.admin());
  const replies = [];
  for (const username of ['missing.player', 'pending.player', 'rejected.player']) {
    const response = await f.sensitive(path, { username, password: newPassword });
    assert.equal(response.status, 200);
    replies.push(await response.json());
  }
  assert.deepEqual(replies[0], replies[1]);
  assert.deepEqual(replies[1], replies[2]);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM password_reset_requests').get().n, 0);
  assert.equal(f.db.prepare('SELECT status FROM user_accounts WHERE id = ?').get(pendingId).status, 'pending');
});

test('reset endpoints enforce encryption, validation, replay protection, same-origin and coach authorization', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  for (const body of [
    { username: 'player.test', password: 'short' },
    { username: 'player.test', password: 'x'.repeat(129) },
    { username: 'player.test', password: null },
    { username: 'bad space', password: newPassword },
  ]) assert.equal((await f.sensitive(path, body)).status, 400);
  assert.equal((await f.request(path, { username: 'player.test', password: newPassword })).status, 400);
  assert.equal((await f.sensitive(path, { username: 'player.test', password: newPassword }, undefined, { Origin: 'https://other.test' })).status, 403);
  const envelope = await encryptRequest(publicJwk(f.env), path, { username: 'player.test', password: newPassword });
  assert.equal((await f.request(path, envelope)).status, 200);
  assert.equal((await f.request(path, envelope)).status, 409);
  const reset = f.db.prepare('SELECT id FROM password_reset_requests').get();
  for (const cookie of [undefined, player.cookie]) {
    assert.equal((await f.request('/api/admin/password-resets', undefined, cookie)).status, 401);
    for (const action of ['approve', 'decline']) {
      assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/${action}`, {}, cookie)).status, 401);
    }
  }
  assert.equal((await login(f, oldPassword)).status, 200);
});

test('password reset rate limits persist and removing a player deletes pending reset material', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  for (let i = 0; i < 21; i++) {
    const response = await f.sensitive(path, { username: 'player.test', password: newPassword });
    assert.equal(response.status, i === 20 ? 429 : 200);
  }
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM password_reset_requests').get().n, 1);
  assert.equal((await f.request(`/api/admin/people/${player.user.id}`, undefined, await f.admin(), {}, false, 'DELETE')).status, 200);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM password_reset_requests').get().n, 0);
});

test('a concurrent password change prevents a stale login from creating a new session', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  await f.sensitive(path, { username: 'player.test', password: newPassword });
  const reset = f.db.prepare('SELECT id FROM password_reset_requests').get();
  const admin = await f.admin();
  const prepare = f.env.DB.prepare;
  let changed = false;
  f.env.DB.prepare = (sql) => {
    const statement = prepare(sql);
    if (!sql.includes('INSERT INTO user_sessions')) return statement;
    const first = statement.first.bind(statement);
    statement.first = async () => {
      changed = true;
      assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/approve`, {}, admin)).status, 200);
      return first();
    };
    return statement;
  };
  assert.equal((await login(f, oldPassword)).status, 401);
  assert.ok(changed);
  assert.equal((await f.request('/api/auth/me', undefined, player.cookie)).status, 401);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM user_sessions').get().n, 0);
});

test('approval failures roll back the password change and leave the request available for retry', async (t) => {
  const f = fixture(t);
  const player = await f.approvedPlayer();
  await f.sensitive(path, { username: 'player.test', password: newPassword });
  const reset = f.db.prepare('SELECT id FROM password_reset_requests').get();
  const admin = await f.admin();
  const prepare = f.env.DB.prepare;
  f.env.DB.prepare = (sql) => {
    const statement = prepare(sql);
    if (sql.startsWith('DELETE FROM user_sessions WHERE account_id')) {
      statement.all = async () => { throw new Error('test session deletion failure'); };
    }
    return statement;
  };
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args));
  assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/approve`, {}, admin)).status, 500);
  assert.equal(logs.length, 1);
  assert.equal(f.db.prepare('SELECT id FROM password_reset_requests').get().id, reset.id);
  assert.equal((await f.request('/api/auth/me', undefined, player.cookie)).status, 200);
  assert.equal((await login(f, oldPassword)).status, 200);
  assert.equal((await login(f, newPassword)).status, 401);
  f.env.DB.prepare = prepare;
  assert.equal((await f.request(`/api/admin/password-resets/${reset.id}/approve`, {}, admin)).status, 200);
  assert.equal((await login(f, newPassword)).status, 200);
});
