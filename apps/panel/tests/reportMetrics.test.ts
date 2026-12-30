import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardTransactionMetrics, jakartaDateString, summarizeTransactions } from '../src/lib/reportMetrics.js';

test('panel report totals exclude void and unpaid QRIS and use item cost snapshots', () => {
  const result = summarizeTransactions(
    [
      {
        trx_date: '2026-12-30',
        status: 'Tersinkronisasi',
        payment_status: 'lunas',
        total: 35000,
        items: [
          { qty: 1, price: 20000, total: 20000, cogs: 8000 },
          { qty: 2, price: 5000, total: 10000, cogs: 4000 },
        ],
      },
      {
        trx_date: '2026-12-30',
        status: 'Void',
        payment_status: 'lunas',
        total: 90000,
        items: [{ qty: 1, price: 90000, total: 90000, cogs: 1000 }],
      },
      {
        trx_date: '2026-12-30',
        status: 'Tersinkronisasi',
        payment_status: 'menunggu',
        total: 50000,
        items: [{ qty: 1, price: 50000, total: 50000, cogs: 1000 }],
      },
    ],
    '2026-12-30',
    '2026-12-30',
  );

  assert.equal(result.count, 1);
  assert.equal(result.revenue, 35000);
  assert.equal(result.profit, 18000);
  assert.equal(result.missingCostCount, 0);
});

test('panel profit omits items with missing cost while retaining their sale amount', () => {
  const result = summarizeTransactions(
    [
      {
        trx_date: '2026-12-30',
        status: 'Tersinkronisasi',
        payment_status: 'lunas',
        total: 40000,
        items: [
          { qty: 1, price: 12000, total: 12000, cogs: 5000 },
          { qty: 2, price: 14000, total: 28000, cogs: 0 },
        ],
      },
    ],
    '2026-12-30',
    '2026-12-30',
  );

  assert.equal(result.count, 1);
  assert.equal(result.revenue, 40000);
  assert.equal(result.profit, 7000);
  assert.equal(result.missingCostCount, 2);
});

test('panel dashboard uses paid non-void sales and reports incomplete product costs', () => {
  const result = dashboardTransactionMetrics([
    {
      trx_date: '2026-12-30',
      status: 'Tersinkronisasi',
      payment_status: 'lunas',
      total: 40000,
      items: [
        { qty: 1, total: 12000, cogs: 5000 },
        { qty: 2, total: 28000, cogs: 0 },
      ],
    },
    {
      trx_date: '2026-12-30',
      status: 'Void',
      payment_status: 'lunas',
      total: 90000,
      items: [{ qty: 1, total: 90000, cogs: 1000 }],
    },
    {
      trx_date: '2026-12-30',
      status: 'Tersinkronisasi',
      payment_status: 'menunggu',
      total: 50000,
      items: [{ qty: 1, total: 50000, cogs: 1000 }],
    },
  ]);

  assert.deepEqual(result, {
    penjualan_hari_ini: 40000,
    jumlah_transaksi: 1,
    untung_hari_ini: 7000,
    item_modal_belum_diisi: 2,
  });
});

test('panel daily date follows Asia/Jakarta across UTC midnight', () => {
  assert.equal(jakartaDateString(new Date('2026-12-29T17:30:00.000Z')), '2026-12-30');
});
