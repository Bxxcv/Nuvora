import supabase from './db-client.js';

const ALLOWED = ['name', 'phone', 'email', 'points', 'total_spent', 'tier'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      let q = supabase.from('customers').select('*').order('id', { ascending: true });
      if (req.query.search) q = q.ilike('name', `%${req.query.search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });
      const payload = {};
      ALLOWED.forEach((k) => { if (b[k] !== undefined) payload[k] = b[k]; });
      payload.points = Number(payload.points) || 0;
      payload.total_spent = Number(payload.total_spent) || 0;
      payload.tier = payload.tier || 'Reguler';
      const { data, error } = await supabase.from('customers').insert(payload).select('*').single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      if (!b.id) return res.status(400).json({ error: 'id wajib diisi' });
      const payload = {};
      ALLOWED.forEach((k) => { if (b[k] !== undefined) payload[k] = b[k]; });
      if (payload.points !== undefined) payload.points = Number(payload.points);
      if (payload.total_spent !== undefined) payload.total_spent = Number(payload.total_spent);
      const { data, error } = await supabase.from('customers').update(payload).eq('id', b.id).select('*').single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id wajib diisi' });
      const { error } = await supabase.from('customers').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('customers API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
