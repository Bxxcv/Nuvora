import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNetworkError,
  isSessionRejected,
  shouldRequireReLogin,
  OFFLINE_RELOGIN_MS,
} from '../src/lib/sessionGuard.js';

test('OFFLINE_RELOGIN_MS = 3 hari', () => {
  assert.strictEqual(OFFLINE_RELOGIN_MS, 3 * 24 * 60 * 60 * 1000);
});

test('error klasifikasi: gangguan jaringan bukan alasan logout', () => {
  assert.strictEqual(isNetworkError(new Error('failed to fetch')), true);
  assert.strictEqual(isSessionRejected(new Error('failed to fetch')), false);
  assert.strictEqual(isNetworkError(new Error('timeout')), true);
  assert.strictEqual(isNetworkError(new Error('network request failed')), true);
});

test('error klasifikasi: sesi ditolak server (401) -> logout', () => {
  const err = new Error('Unauthorized');
  Object.defineProperty(err, 'status', { value: 401 });
  assert.strictEqual(isSessionRejected(err), true);
  assert.strictEqual(isNetworkError(err), false);
});

test('error klasifikasi: 403 tanpa pgCode RLS -> logout', () => {
  const err = new Error('Forbidden');
  Object.defineProperty(err, 'status', { value: 403 });
  assert.strictEqual(isSessionRejected(err), true);
});

test('error klasifikasi: RLS 403 (42501) bukan penolakan sesi', () => {
  const err = new Error('permission denied');
  Object.defineProperty(err, 'code', { value: '42501' });
  Object.defineProperty(err, 'status', { value: 403 });
  assert.strictEqual(isSessionRejected(err), false);
  assert.strictEqual(isNetworkError(err), false);
});

test('error klasifikasi: pesan row-level security bukan penolakan sesi', () => {
  assert.strictEqual(isSessionRejected(new Error('row-level security policy violated')), false);
});

test('error klasifikasi: sesi berakhir / invalid refresh token -> logout', () => {
  assert.strictEqual(isSessionRejected(new Error('invalid refresh token')), true);
  assert.strictEqual(isSessionRejected(new Error('session expired')), true);
  assert.strictEqual(isSessionRejected(new Error('jwt expired')), true);
  assert.strictEqual(isSessionRejected(new Error('sesi berakhir')), true);
});

test('shouldRequireReLogin: lebih dari 3 hari offline -> true', () => {
  const threeDays = 3 * 24 * 60 * 60 * 1000;
  assert.strictEqual(
    shouldRequireReLogin({ isOffline: true, lastOnlineAt: Date.now() - threeDays - 1, now: Date.now() }),
    true,
  );
  assert.strictEqual(
    shouldRequireReLogin({ isOffline: true, lastOnlineAt: Date.now() - threeDays + 1, now: Date.now() }),
    false,
  );
  assert.strictEqual(shouldRequireReLogin({ isOffline: false, lastOnlineAt: null, now: Date.now() }), false);
  assert.strictEqual(shouldRequireReLogin({ isOffline: true, lastOnlineAt: null, now: Date.now() }), false);
});
