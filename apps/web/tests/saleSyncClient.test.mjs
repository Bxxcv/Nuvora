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

test('postSaleToSync memanggil create_sale_v3 dengan kunci dan payload dari sesi', async () => {
  const rpcCalls = [];
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok-123' } } }) },
    rpc: async (name, args) => {
      rpcCalls.push({ name, args });
      return { data: { id: 17 }, error: null };
    },
  };

  const sale = await postSaleToSync({
    supabase,
    idempotencyKey: 'k1',
    payload: { customer_name: 'Sari', items: [], payment_method: 'Tunai' },
  });

  assert.equal(sale.id, 17);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, 'create_sale_v3');
  assert.deepEqual(rpcCalls[0].args, {
    idempotency_key: 'k1',
    payload: { customer_name: 'Sari', items: [], payment_method: 'Tunai' },
  });
});

test('postSaleToSync memanggil create_kasbon_sale untuk pembayaran Kasbon', async () => {
  const rpcCalls = [];
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok-123' } } }) },
    rpc: async (name, args) => {
      rpcCalls.push({ name, args });
      return { data: { id: 18 }, error: null };
    },
  };

  const sale = await postSaleToSync({
    supabase,
    idempotencyKey: 'k2',
    payload: { customer_name: 'Sari', items: [], payment_method: 'Kasbon' },
  });

  assert.equal(sale.id, 18);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, 'create_kasbon_sale');
});

test('postSaleToSync menolak tanpa token sesi', async () => {
  const supabase = {
    auth: { getSession: async () => ({ data: { session: null } }) },
    rpc: async () => { throw new Error('should not rpc'); },
  };
  await assert.rejects(
    postSaleToSync({
      supabase,
      idempotencyKey: 'k1',
      payload: { customer_name: 'S', items: [], payment_method: 'Tunai' },
    }),
    /Sesi tidak tersedia/,
  );
});

test('postSaleToSync dilemparkan error RPC server agar pesan asli muncul di toast', async () => {
  const rpcError = Object.assign(new Error('IDEMPOTENCY_CONFLICT'), { code: 'P0001' });
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok-123' } } }) },
    rpc: async () => ({ data: null, error: rpcError }),
  };
  await assert.rejects(
    postSaleToSync({
      supabase,
      idempotencyKey: 'k1',
      payload: { customer_name: 'S', items: [], payment_method: 'Tunai' },
    }),
    /IDEMPOTENCY_CONFLICT/,
  );
});
