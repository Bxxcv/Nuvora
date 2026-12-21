import supabase from './db-client.js';

const ALLOWED = ['outlet_name', 'address', 'phone', 'tax_rate', 'receipt_footer', 'cashier_name', 'accent'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('settings').select('*').eq('id', 1).limit(1);
      if (error) throw error;
      return res.status(200).json(data && data.length ? data[0] : null);
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      const payload = {};
      ALLOWED.forEach((k) => { if (b[k] !== undefined) payload[k] = b[k]; });
      if (payload.tax_rate !== undefined) payload.tax_rate = Number(payload.tax_rate);
      const { data, error } = await supabase.from('settings').update(payload).eq('id', 1).select('*').single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('settings API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
