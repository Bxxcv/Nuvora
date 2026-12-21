import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      let q = supabase.from('transactions').select('*').order('id', { ascending: false });
      const { status, search } = req.query;
      if (status && status !== 'Semua') q = q.eq('status', status);
      if (search) q = q.or(`invoice.ilike.%${search}%,customer_name.ilike.%${search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.items || !b.items.length) return res.status(400).json({ error: 'Keranjang kosong' });
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const date = b.trx_date || `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
      const stamp = `${date.replace(/-/g, '')}`;
      const invoice = b.invoice || `NV-${stamp}-${String(Date.now()).slice(-4)}`;
      const payload = {
        invoice,
        customer_name: b.customer_name || 'Pelanggan Umum',
        items: b.items,
        subtotal: Number(b.subtotal) || 0,
        discount: Number(b.discount) || 0,
        tax: Number(b.tax) || 0,
        total: Number(b.total) || 0,
        payment_method: b.payment_method || 'Tunai',
        status: b.status || 'Tersinkronisasi',
        cash_received: Number(b.cash_received) || 0,
        change_amount: Number(b.change_amount) || 0,
        trx_date: date,
        trx_time: b.trx_time || `${pad((now.getUTCHours() + 7) % 24)}:${pad(now.getUTCMinutes())}`,
      };
      const { data, error } = await supabase.from('transactions').insert(payload).select('*').single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      const ids = b.ids || (b.id ? [b.id] : []);
      if (!ids.length) return res.status(400).json({ error: 'id wajib diisi' });
      if (!b.status) return res.status(400).json({ error: 'status wajib diisi' });
      const { data, error } = await supabase.from('transactions').update({ status: b.status }).in('id', ids).select('*');
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id wajib diisi' });
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('transactions API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
