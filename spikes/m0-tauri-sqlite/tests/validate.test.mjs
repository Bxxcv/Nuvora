import test from "node:test";
import assert from "node:assert/strict";
import { validateTransaction } from "../dist/validate.js";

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
