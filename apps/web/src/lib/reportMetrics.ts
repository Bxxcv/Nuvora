export interface ReportItem {
  qty: number;
  price: number;
  discount?: number | null;
  total?: number | null;
  cogs?: number | null;
}

export interface ReportTransaction {
  trx_date: string;
  status?: string | null;
  payment_status: string;
  total: number;
  items: ReportItem[] | null;
}

export function isValidPaidTransaction(transaction: ReportTransaction): boolean {
  return transaction.payment_status === 'lunas' && transaction.status !== 'Void';
}

export function filterValidPaidTransactions<T extends ReportTransaction>(
  transactions: T[],
  from: string,
  to: string,
): T[] {
  return transactions.filter(
    (transaction) =>
      transaction.trx_date >= from &&
      transaction.trx_date <= to &&
      isValidPaidTransaction(transaction),
  );
}

export function summarizeTransactions<T extends ReportTransaction>(
  transactions: T[],
  from: string,
  to: string,
) {
  const validTransactions = filterValidPaidTransactions(transactions, from, to);
  let profit = 0;
  let missingCostCount = 0;

  for (const transaction of validTransactions) {
    for (const item of transaction.items || []) {
      if (item.cogs == null || item.cogs <= 0) {
        missingCostCount += Math.max(0, item.qty);
        continue;
      }

      const itemRevenue = item.total ?? item.price * item.qty - (item.discount || 0);
      profit += itemRevenue - item.cogs;
    }
  }

  return {
    transactions: validTransactions,
    count: validTransactions.length,
    revenue: validTransactions.reduce((sum, transaction) => sum + transaction.total, 0),
    profit,
    missingCostCount,
  };
}
