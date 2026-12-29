// Helper untuk transaksi offline (dummy) dan permintaan sale ke /api/v2/sync.
// Ditulis sebagai .js agar bisa diuji langsung dengan node --test (ESM).

function unitDiscountOf(item) {
  const price = Number(item.price) || 0;
  if (item.discount_type === 'nominal') {
    return Math.min(price, Math.max(0, Math.round(Number(item.discount_nominal) || 0)));
  }
  if (item.discount_type === 'percent') {
    const pct = Number(item.discount_percent) || 0;
    return Math.round((price * pct) / 100);
  }
  return 0;
}

export function buildOfflineDummyTransaction({ frozenPayload, products, idempotencyKey }) {
  const byId = new Map((products || []).map((p) => [p.id, p]));
  const items = (frozenPayload.items || []).map((item) => {
    const product = byId.get(item.product_id) || null;
    const price = Number(item.price) || 0;
    const qty = Number(item.qty) || 0;
    const unitDiscount = unitDiscountOf(item);
    const discount = unitDiscount * qty;
    const total = price * qty - discount;
    return {
      product_id: item.product_id,
      name: product?.name || '',
      price,
      qty,
      image: product?.image || '',
      category: product?.category || 'Lainnya',
      discount_type: item.discount_type || null,
      discount_percent: Number(item.discount_percent) || 0,
      discount_nominal: Number(item.discount_nominal) || 0,
      discount,
      total,
    };
  });

  let subtotal = 0;
  let discount = 0;
  for (const it of items) {
    subtotal += it.price * it.qty;
    discount += it.discount;
  }
  const total = subtotal - discount;
  const occurredAt = frozenPayload.occurred_at || new Date().toISOString();

  return {
    id: 0,
    invoice: frozenPayload.invoice_no || `TRX-LOCAL-${Date.now()}`,
    customer_name: frozenPayload.customer_name,
    items,
    subtotal,
    discount,
    tax: 0,
    total,
    payment_method: frozenPayload.payment_method,
    payment_status: frozenPayload.payment_method === 'QRIS' ? 'menunggu' : 'lunas',
    status: 'Tersimpan di perangkat',
    cash_received: Number(frozenPayload.cash_received) || 0,
    change_amount: 0,
    trx_date: String(occurredAt).slice(0, 10),
    trx_time: new Date(occurredAt).toLocaleTimeString('id-ID'),
    stock_flag: false,
    idempotency_key: idempotencyKey || undefined,
    verified_at: null,
    verified_by: null,
    created_at: new Date().toISOString(),
  };
}

export async function postSaleToSync({ supabase, fetchImpl = globalThis.fetch, idempotencyKey, payload }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sesi tidak tersedia');

  const response = await fetchImpl('/api/v2/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      operation: 'sale.create',
      idempotency_key: idempotencyKey,
      payload,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `HTTP ${response.status}`);
  }

  const result = await response.json();
  if (!result || result.ok !== true || !result.sale) throw new Error('Respons server tidak valid');
  return result.sale;
}
