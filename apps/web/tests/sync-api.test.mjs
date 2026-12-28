import test from 'node:test';
import assert from 'node:assert/strict';
import { createSyncHandler } from '../api/v2/sync.js';

const ENV = { url: 'https://example.supabase.co', anonKey: 'anon-test' };
const PAYLOAD = {
  customer_name: 'Sari',
  items: [{ product_id: 1, qty: 2 }],
  discount_pct: 0,
  cash_received: 50000,
  payment_method: 'Tunai',
};
const SALE = { id: 17, total: 22200, payment_status: 'lunas', status: 'Tersinkronisasi' };

function request({ method = 'POST', body, headers = {} } = {}) {
  return {
    method,
    headers: {
      authorization: 'Bearer user-token',
      'content-type': 'application/json',
      ...headers,
    },
    body,
  };
}

function makeRes() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    ended: false,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

function setup({ rpcData = SALE, rpcError = null, env = ENV } = {}) {
  const rpcCalls = [];
  const clientCalls = [];
  const logs = [];
  const handler = createSyncHandler({
    env,
    createUserClient: (clientEnv, token) => {
      clientCalls.push({ env: clientEnv, token });
      return {
        rpc: async (name, args) => {
          rpcCalls.push({ name, args });
          if (rpcError) return { data: null, error: rpcError };
          return { data: rpcData, error: null };
        },
      };
    },
    logger: { error: (...parts) => logs.push(parts) },
  });
  return { handler, rpcCalls, clientCalls, logs };
}

function assertErrorBody(res, { status, code }) {
  assert.equal(res.statusCode, status);
  assert.equal(res.body.code, code);
  assert.equal(typeof res.body.title, 'string');
  assert.equal(typeof res.body.message, 'string');
  assert.equal(typeof res.body.action, 'string');
  assert.ok(res.body.title.length > 0);
  assert.ok(res.body.message.length > 0);
  assert.ok(res.body.action.length > 0);
  assert.equal(res.body.message.includes('Terjadi kesalahan'), false);
}

test('OPTIONS mengembalikan 204 tanpa memanggil database', async () => {
  const { handler, clientCalls } = setup();
  const res = makeRes();

  await handler(request({ method: 'OPTIONS' }), res);

  assert.equal(res.statusCode, 204);
  assert.equal(res.ended, true);
  assert.equal(clientCalls.length, 0);
});

test('token login wajib ada sebelum RPC dipanggil', async () => {
  const { handler, clientCalls, rpcCalls } = setup();
  const res = makeRes();

  await handler(
    request({
      headers: { authorization: '' },
      body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD },
    }),
    res,
  );

  assertErrorBody(res, { status: 401, code: 'LOGIN-01' });
  assert.equal(clientCalls.length, 0);
  assert.equal(rpcCalls.length, 0);
});

test('JSON tidak valid ditolak tanpa memanggil RPC', async () => {
  const { handler, rpcCalls } = setup();
  const res = makeRes();

  await handler(request({ body: '{' }), res);

  assertErrorBody(res, { status: 400, code: 'VAL-01' });
  assert.equal(rpcCalls.length, 0);
});

test('operasi tidak dikenal ditolak tanpa memanggil RPC', async () => {
  const { handler, rpcCalls } = setup();
  const res = makeRes();

  await handler(
    request({ body: { operation: 'product.delete', idempotency_key: 'sale-1', payload: PAYLOAD } }),
    res,
  );

  assertErrorBody(res, { status: 400, code: 'VAL-01' });
  assert.equal(rpcCalls.length, 0);
});

test('kunci idempotensi kosong atau terlalu panjang ditolak', async () => {
  for (const key of ['', '   ', 'x'.repeat(201)]) {
    const { handler, rpcCalls } = setup();
    const res = makeRes();

    await handler(
      request({ body: { operation: 'sale.create', idempotency_key: key, payload: PAYLOAD } }),
      res,
    );

    assertErrorBody(res, { status: 400, code: 'VAL-01' });
    assert.equal(rpcCalls.length, 0);
  }
});

test('payload wajib berupa object', async () => {
  for (const payload of [null, [], 'sale', 1000]) {
    const { handler, rpcCalls } = setup();
    const res = makeRes();

    await handler(
      request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload } }),
      res,
    );

    assertErrorBody(res, { status: 400, code: 'VAL-01' });
    assert.equal(rpcCalls.length, 0);
  }
});

test('sale.create memanggil create_sale_v3 dengan kunci terpangkas dan payload utuh', async () => {
  const { handler, rpcCalls, clientCalls } = setup();
  const res = makeRes();

  await handler(
    request({
      body: {
        operation: 'sale.create',
        idempotency_key: '  sale-1  ',
        tenant_id: 'tenant-palsu',
        payload: PAYLOAD,
      },
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true, sale: SALE });
  assert.deepEqual(clientCalls, [{ env: ENV, token: 'user-token' }]);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, 'create_sale_v3');
  assert.deepEqual(rpcCalls[0].args, { idempotency_key: 'sale-1', payload: PAYLOAD });
  assert.equal('tenant_id' in rpcCalls[0].args, false);
});

test('payload offline dari perangkat diteruskan utuh ke create_sale_v3 (harga, PPN, waktu, invoice)', async () => {
  const { handler, rpcCalls } = setup();
  const res = makeRes();
  const offlinePayload = {
    customer_name: 'Sari',
    items: [
      {
        product_id: 1,
        qty: 2,
        price: 10000,
        discount_type: 'percent',
        discount_percent: 10,
        discount_nominal: 0,
      },
    ],
    tax_rate: 11,
    cash_received: 50000,
    payment_method: 'Tunai',
    occurred_at: '2026-12-27T03:00:00.000Z',
    invoice_no: 'TRX-261227-A3-0007',
    device_id: 'device-1',
  };

  await handler(
    request({
      body: { operation: 'sale.create', idempotency_key: 'sale-offline-1', payload: offlinePayload },
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, 'create_sale_v3');
  assert.deepEqual(rpcCalls[0].args, { idempotency_key: 'sale-offline-1', payload: offlinePayload });
});

test('req.body berupa string JSON diterima', async () => {
  const { handler, rpcCalls } = setup();
  const res = makeRes();

  await handler(
    request({
      body: JSON.stringify({ operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD }),
    }),
    res,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true, sale: SALE });
  assert.equal(rpcCalls.length, 1);
});

test('IDEMPOTENCY_CONFLICT menjadi 409 SYNC-02 tanpa membocorkan detail SQL', async () => {
  const { handler, logs } = setup({
    rpcError: { code: 'P0001', message: 'IDEMPOTENCY_CONFLICT', details: 'detail internal' },
  });
  const res = makeRes();

  await handler(
    request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
    res,
  );

  assertErrorBody(res, { status: 409, code: 'SYNC-02' });
  assert.equal(JSON.stringify(res.body).includes('detail internal'), false);
  assert.equal(logs.length, 0);
});

test('error akses RPC dipetakan ke kode login yang sesuai', async () => {
  const cases = [
    { message: 'LOGIN_REQUIRED', status: 401, code: 'LOGIN-01' },
    { message: 'AKSES_KASIR_DITOLAK', status: 403, code: 'LOGIN-03' },
    { message: 'TENANT_TIDAK_DITEMUKAN', status: 403, code: 'LOGIN-03' },
    { message: 'AKUN_NONAKTIF', status: 403, code: 'LOGIN-03' },
  ];

  for (const item of cases) {
    const { handler } = setup({ rpcError: { code: 'P0001', message: item.message } });
    const res = makeRes();

    await handler(
      request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
      res,
    );

    assertErrorBody(res, { status: item.status, code: item.code });
  }
});

test('validasi transaksi dari RPC dipetakan ke VAL-01 dengan langkah jelas', async () => {
  const cases = [
    { message: 'KERANJANG_KOSONG', status: 400 },
    { message: 'ITEM_TIDAK_VALID', status: 400 },
    { message: 'UANG_KURANG', status: 400 },
    { message: 'METODE_TIDAK_DIDUKUNG', status: 400 },
    { message: 'FITUR_QRIS_NONAKTIF', status: 400 },
    { message: 'PAYLOAD_TIDAK_VALID', status: 400 },
    { message: 'PRODUK_TIDAK_DITEMUKAN', status: 404 },
  ];

  for (const item of cases) {
    const { handler } = setup({ rpcError: { code: 'P0001', message: item.message } });
    const res = makeRes();

    await handler(
      request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
      res,
    );

    assertErrorBody(res, { status: item.status, code: 'VAL-01' });
  }
});

test('respons RPC tanpa object penjualan menjadi 502 SYNC-03', async () => {
  for (const rpcData of [null, 'ok', []]) {
    const { handler } = setup({ rpcData });
    const res = makeRes();

    await handler(
      request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
      res,
    );

    assertErrorBody(res, { status: 502, code: 'SYNC-03' });
  }
});

test('gangguan RPC tak dikenal menjadi 500 SYS-00 dan dicatat tanpa token', async () => {
  const { handler, logs } = setup({
    rpcError: { code: 'XX000', message: 'database unavailable' },
  });
  const res = makeRes();

  await handler(
    request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
    res,
  );

  assertErrorBody(res, { status: 500, code: 'SYS-00' });
  assert.equal(logs.length, 1);
  assert.equal(JSON.stringify(logs).includes('user-token'), false);
  assert.equal(JSON.stringify(logs).includes('anon-test'), false);
});

test('environment server belum lengkap menjadi 500 SYS-00', async () => {
  const { handler, clientCalls } = setup({ env: { url: '', anonKey: '' } });
  const res = makeRes();

  await handler(
    request({ body: { operation: 'sale.create', idempotency_key: 'sale-1', payload: PAYLOAD } }),
    res,
  );

  assertErrorBody(res, { status: 500, code: 'SYS-00' });
  assert.equal(clientCalls.length, 0);
});

test('metode selain POST ditolak dengan 405 SYS-00', async () => {
  const { handler, rpcCalls } = setup();
  const res = makeRes();

  await handler(request({ method: 'GET' }), res);

  assertErrorBody(res, { status: 405, code: 'SYS-00' });
  assert.equal(rpcCalls.length, 0);
});
