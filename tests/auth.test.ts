import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext, requireVerified, staffRole } from '../lib/auth-policy.ts';

test('auth redirects reject external, encoded and protocol-relative destinations', () => {
  for (const value of ['https://evil.com', '//evil.com', '/\\evil.com', '/%2f%2fevil.com', '/admin?next=https://evil.com', null]) assert.equal(safeNext(value), '/account');
  for (const value of ['/', '/account', '/admin', '/account/password']) assert.equal(safeNext(value), value);
});
test('customer access requires an Auth-verified email and identity', () => {
  assert.throws(() => requireVerified(null), /Unauthorized/);
  assert.throws(() => requireVerified({ id: 'customer', email: 'a@b.com' }), /Verify your email/);
  assert.throws(() => requireVerified({ id: 'customer', email_confirmed_at: 'now' }), /Verify your email/);
  assert.equal(requireVerified({ id: 'customer', email: 'a@b.com', email_confirmed_at: 'now' }).id, 'customer');
});
test('only explicitly assigned database staff and owner roles grant staff access', () => {
  for (const rows of [[], [{ role: 'customer' }], [{ role: 'admin' }]]) assert.throws(() => staffRole(rows), /Forbidden/);
  for (const role of ['staff', 'owner']) assert.doesNotThrow(() => staffRole([{ role }]));
});
