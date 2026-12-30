/**
 * @typedef {{
 *   qty: number;
 *   price?: number | null;
 *   discount?: number | null;
 *   total?: number | null;
 *   cogs?: number | null;
 * }} ReportItem
 *
 * @typedef {{
 *   trx_date: string;
 *   status?: string | null;
 *   payment_status: string;
 *   total: number;
 *   items: ReportItem[] | null;
 * }} ReportTransaction
 */

export function jakartaDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * @template {ReportTransaction} T
 * @param {T[]} transactions
 * @param {string} from
 * @param {string} to
 * @returns {T[]}
 */
export function filterValidPaidTransactions(transactions, from, to) {
  return transactions.filter(
    (transaction) =>
      transaction.trx_date >= from &&
      transaction.trx_date <= to &&
      transaction.payment_status === 'lunas' &&
      transaction.status !== 'Void',
  );
}

/**
 * @param {ReportTransaction[]} validTransactions
 */
function summarizeValidTransactions(validTransactions) {
  let profit = 0;
  let missingCostCount = 0;

  for (const transaction of validTransactions) {
    for (const item of transaction.items || []) {
      if (item.cogs == null || item.cogs <= 0) {
        missingCostCount += Math.max(0, item.qty);
        continue;
      }

      const itemRevenue =
        item.total ?? (item.price || 0) * item.qty - (item.discount || 0);
      profit += itemRevenue - item.cogs;
    }
  }

  return {
    count: validTransactions.length,
    revenue: validTransactions.reduce((sum, transaction) => sum + transaction.total, 0),
    profit,
    missingCostCount,
  };
}

/**
 * @template {ReportTransaction} T
 * @param {T[]} transactions
 * @param {string} from
 * @param {string} to
 */
export function summarizeTransactions(transactions, from, to) {
  const validTransactions = filterValidPaidTransactions(transactions, from, to);
  return {
    transactions: validTransactions,
    ...summarizeValidTransactions(validTransactions),
  };
}

/**
 * @param {ReportTransaction[]} transactions
 */
export function dashboardTransactionMetrics(transactions) {
  const validTransactions = transactions.filter(
    (transaction) =>
      transaction.payment_status === 'lunas' &&
      transaction.status !== 'Void',
  );
  const metrics = summarizeValidTransactions(validTransactions);

  return {
    penjualan_hari_ini: metrics.revenue,
    jumlah_transaksi: metrics.count,
    untung_hari_ini: metrics.profit,
    item_modal_belum_diisi: metrics.missingCostCount,
  };
}
