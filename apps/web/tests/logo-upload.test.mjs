import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LOGO_BYTES, validateLogoFile } from '../src/lib/logoUpload.js';

test('batas logo struk 2 MB', () => {
  assert.strictEqual(MAX_LOGO_BYTES, 2 * 1024 * 1024);
});

test('logo PNG/JPG/WebP sampai 2 MB diterima', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    assert.strictEqual(validateLogoFile({ type, size: 1024 }).ok, true);
  }
  assert.strictEqual(validateLogoFile({ type: 'image/webp', size: MAX_LOGO_BYTES }).ok, true);
});

test('logo lebih dari 2 MB ditolak dengan pesan dan kode', () => {
  const result = validateLogoFile({ type: 'image/png', size: MAX_LOGO_BYTES + 1 });
  assert.strictEqual(result.ok, false);
  assert.match(result.message, /maksimal 2 MB/);
  assert.strictEqual(result.code, 'SYS-00');
});

test('tipe selain PNG/JPG/WebP ditolak dengan pesan dan kode', () => {
  for (const type of ['image/gif', 'image/svg+xml', 'application/pdf', '']) {
    const result = validateLogoFile({ type, size: 1024 });
    assert.strictEqual(result.ok, false);
    assert.match(result.message, /PNG, JPG, atau WebP/);
    assert.strictEqual(result.code, 'SYS-00');
  }
});
