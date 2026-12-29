import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOfflineDummyTransaction, postSaleToSync } from '../src/lib/saleSyncClient.js';

const frozenPayload = {
  customer_name: 'Sari',
  items: [
    { product_id: 1, qty: 2, price: 10000, discount_type: 'percent', discount_percent: 10, discount_nominal: 0 },
  ],
  payment_method: 'Tunai',
  cash_received: 20000,
};

const products = [
  {
    id: 1,
    name: 'Kopi',
    price: 10000,
    stock: 5,
    unit: 'pcs',
    category: 'Minuman',
    image: 'img.png',
    discount_type: null,
    discount_percent: null,
    discount_nominal: null,
  },
];

test('buildOfflineDummyTransaction mengisi nama item, harga, diskon, total, subtotal, total transaksi', () => {
  const tx = buildOfflineDummyTransaction({ frozenPayload, products, idempotencyKey: 'k-offline-1' });

  assert.equal(tx.items.length, 1);
  assert.equal(tx.items[0].name, 'Kopi');
  assert.equal(tx.items[0].price, 10000);
  assert.equal(tx.items[0].qty, 2);
  assert.equal(tx.items[0].total, 18000);
  assert.equal(tx.subtotal, 20000);
  assert.equal(tx.discount, 2000);
  assert.equal(tx.total, 18000);
  assert.equal(tx.payment_method, 'Tunai');
  assert.equal(tx.payment_status, 'lunas');
  assert.equal(tx.status, 'Tersimpan di perangkat');
  assert.equal(tx.idempotency_key, 'k-offline-1');
});

test('postSaleToSync mengirim POST ke /api/v2/sync dengan Authorization Bearer token dari sesi', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => ({ ok: true, sale: { id: 17 } }) };
  };
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok-123' } } }) },
  };

  const sale = await postSaleToSync({
    supabase,
    fetchImpl,
    idempotencyKey: 'k1',
    payload: { customer_name: 'Sari', items: [], payment_method: 'Tunai' },
  });

  assert.equal(sale.id, 17);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/v2/sync');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer tok-123');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.operation, 'sale.create');
  assert.equal(body.idempotency_key, 'k1');
  assert.equal(body.payload.customer_name, 'Sari');
});

test('postSaleToSync menolak tanpa token sesi', async () => {
  const supabase = { auth: { getSession: async () => ({ data: { session: null } }) } };
  await assert.rejects(
    postSaleToSync({
      supabase,
      fetchImpl: async () => { throw new Error('should not fetch'); },
      idempotencyKey: 'k1',
      payload: { customer_name: 'S', items: [], payment_method: 'Tunai' },
    }),
    /Sesi tidak tersedia/,
  );
});
