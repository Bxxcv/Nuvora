import supabase from './db-client.js';

const ALLOWED = ['name', 'sku', 'category', 'price', 'stock', 'image', 'unit'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      let q = supabase.from('products').select('*').order('id', { ascending: true });
      const { search, category } = req.query;
      if (search) q = q.ilike('name', `%${search}%`);
      if (category && category !== 'Semua') q = q.eq('category', category);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      if (!body.name || !String(body.name).trim()) return res.status(400).json({ error: 'Nama produk wajib diisi' });
      const payload = {};
      ALLOWED.forEach((k) => { if (body[k] !== undefined) payload[k] = body[k]; });
      payload.price = Number(payload.price) || 0;
      payload.stock = Number(payload.stock) || 0;
      payload.category = payload.category || 'Lainnya';
      payload.image = payload.image || '/images/sembako.jpg';
      payload.unit = payload.unit || 'pcs';
      payload.sku = payload.sku || `NV-${Date.now().toString().slice(-6)}`;
      const { data, error } = await supabase.from('products').insert(payload).select('*').single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      if (!body.id) return res.status(400).json({ error: 'id wajib diisi' });
      const payload = {};
      ALLOWED.forEach((k) => { if (body[k] !== undefined) payload[k] = body[k]; });
      if (payload.price !== undefined) payload.price = Number(payload.price);
      if (payload.stock !== undefined) payload.stock = Number(payload.stock);
      const { data, error } = await supabase.from('products').update(payload).eq('id', body.id).select('*').single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id wajib diisi' });
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('products API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
