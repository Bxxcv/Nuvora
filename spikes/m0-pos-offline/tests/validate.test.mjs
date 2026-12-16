import test from "node:test";
import assert from "node:assert/strict";
import { validateSyncConfig, validateTransaction } from "../dist/validate.js";

test("menolak nominal kosong, nol, negatif, dan bukan angka", () => {
  for (const value of ["", "0", "-1", "abc", "1.5", "1e5"]) {
    const result = validateTransaction("Kopi", value);
    assert.equal(result.ok, false, `harus menolak ${JSON.stringify(value)}`);
    assert.equal(result.code, "POC-01");
  }
});

test("menerima nominal bulat positif", () => {
  const result = validateTransaction(" Kopi susu ", "15000");
  assert.deepEqual(result, { ok: true, name: "Kopi susu", amount: 15000 });
});

test("menolak nama kosong", () => {
  const result = validateTransaction("   ", "1000");
  assert.equal(result.ok, false);
  assert.equal(result.code, "POC-01");
});

test("menolak nominal terlalu besar", () => {
  const result = validateTransaction("Kopi", "1000000001");
  assert.equal(result.ok, false);
  assert.equal(result.code, "POC-01");
});

test("sync hanya menerima localhost dan timeout wajar", () => {
  assert.deepEqual(validateSyncConfig("http://127.0.0.1:7878", "1000"), {
    ok: true,
    url: "http://127.0.0.1:7878",
    timeout: 1000,
  });
  assert.equal(validateSyncConfig("http://localhost:7878/", "250").ok, true);
  for (const url of [
    "http://example.com:7878",
    "https://127.0.0.1:7878",
    "http://192.168.1.9:7878",
    "http://127.0.0.1.evil.test:7878",
    "http://127.0.0.1:0",
    "http://127.0.0.1:99999",
  ]) {
    const result = validateSyncConfig(url, "1000");
    assert.equal(result.ok, false, `harus menolak ${url}`);
    assert.equal(result.code, "SYNC-04");
  }
  for (const timeout of ["", "0", "-1", "abc", "30001"]) {
    const result = validateSyncConfig("http://127.0.0.1:7878", timeout);
    assert.equal(result.ok, false, `harus menolak timeout ${timeout}`);
    assert.equal(result.code, "SYNC-04");
  }
});
