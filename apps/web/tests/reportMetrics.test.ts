import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeTransactions } from '../src/lib/reportMetrics.ts';

const transactions = [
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
    status: 'Menunggu Verifikasi QRIS',
    payment_status: 'menunggu',
    total: 50000,
    items: [{ qty: 1, price: 50000, total: 50000, cogs: 1000 }],
  },
  {
    trx_date: '2026-12-29',
    status: 'Tersinkronisasi',
    payment_status: 'lunas',
    total: 10000,
    items: [{ qty: 1, price: 10000, total: 10000, cogs: 1000 }],
  },
];

test('only paid non-void transactions in the selected Jakarta date range affect sales', () => {
  const result = summarizeTransactions(transactions, '2026-12-30', '2026-12-30');

  assert.equal(result.count, 1);
  assert.equal(result.revenue, 35000);
  assert.equal(result.profit, 18000);
  assert.equal(result.missingCostCount, 0);
});

test('missing or zero product cost is excluded from profit but not revenue', () => {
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
          { qty: 1, price: 4000, total: 4000 },
        ],
      },
    ],
    '2026-12-30',
    '2026-12-30',
  );

  assert.equal(result.count, 1);
  assert.equal(result.revenue, 40000);
  assert.equal(result.profit, 7000);
  assert.equal(result.missingCostCount, 3);
});
