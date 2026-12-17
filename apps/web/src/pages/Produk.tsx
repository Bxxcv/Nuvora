import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Pencil, Trash2, Package, ChevronDown, AlertTriangle } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { rupiah } from '../lib/format';
import type { Product } from '../lib/types';
import Modal from '../components/Modal';

const IMAGES = [
  { label: 'Kopi Susu', url: '/images/kopi-susu.png' },
  { label: 'Kopi Hitam', url: '/images/kopi-hitam.png' },
  { label: 'Minuman', url: '/images/minuman.png' },
  { label: 'Snack', url: '/images/snack.png' },
  { label: 'Mie / Makanan', url: '/images/mie.png' },
  { label: 'Sembako', url: '/images/sembako.png' },
  { label: 'Rumah Tangga', url: '/images/rumah-tangga.png' },
];

type Form = { name: string; sku: string; category: string; price: string; stock: string; image: string; unit: string };
const emptyForm: Form = { name: '', sku: '', category: 'Kopi', price: '', stock: '', image: '/images/kopi-susu.png', unit: 'pcs' };

export default function Produk() {
  const { products, categories, profile, refresh, showToast, showError } = usePos();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const filtered = useMemo(() => products.filter((p) =>
    (category === 'Semua' || p.category === category) && p.name.toLowerCase().includes(search.toLowerCase())
  ), [products, category, search]);

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm, category: categories[0]?.name || 'Kopi' }); setErrors({}); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ name: p.name, sku: p.sku, category: p.category, price: String(p.price), stock: String(p.stock), image: p.image, unit: p.unit });
    setErrors({}); setOpen(true);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Nama produk wajib diisi';
    if (Number(form.price) <= 0 || !form.price) e.price = 'Harga harus lebih dari 0';
    if (Number(form.stock) < 0 || form.stock === '') e.stock = 'Stok tidak boleh negatif';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate() || saving) return;
    if (!profile) {
      showError('Gagal menyimpan produk', new Error('TENANT_TIDAK_DITEMUKAN'));
      return;
    }
    setSaving(true);
    try {
      const categoryId = categories.find((c) => c.name === form.category)?.id ?? categories[0]?.id ?? null;
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category_id: categoryId,
        price: Number(form.price),
        stock: Number(form.stock),
        image: form.image,
        unit: form.unit,
      };
      const { error: saveError } = editing
        ? await supabase.from('products').update(payload).eq('id', editing.id)
        : await supabase.from('products').insert({ ...payload, tenant_id: profile.tenant_id });
      if (saveError) throw saveError;
      await refresh();
      setOpen(false);
      showToast({ type: 'success', title: editing ? 'Produk diperbarui' : 'Produk ditambahkan', message: `${payload.name} berhasil disimpan ke katalog.` });
    } catch (e) { showError('Gagal menyimpan produk', e); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error: deleteError } = await supabase.from('products').delete().eq('id', deleteTarget.id);
      if (deleteError) throw deleteError;
      await refresh();
      showToast({ type: 'success', title: 'Produk dihapus', message: `${deleteTarget.name} dihapus dari katalog.` });
      setDeleteTarget(null);
    } catch (e) { showError('Gagal menghapus produk', e); }
  };

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Katalog Produk</h2>
          <p className="mt-0.5 text-[11.5px] text-slate-400">{products.length} produk terdaftar · {categories.length} kategori aktif</p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px]"><Plus size={15} /> Tambah Produk</button>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF1F6] px-5 py-3.5">
          <div className="relative w-[260px] max-w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari produk…" className="input h-9 pl-9 text-[12px]" />
          </div>
          <div className="relative">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input h-9 appearance-none pr-8 text-[12px]">
              <option>Semua</option>{categories.map((c) => <option key={c.id}>{c.name}</option>)}
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-400"><Package size={13} /> {filtered.length} produk ditampilkan</span>
        </div>

        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400">
              <tr><th className="px-5 py-3">Produk</th><th className="px-3 py-3">SKU</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Harga</th><th className="px-3 py-3">Stok</th><th className="px-5 py-3 text-right">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {filtered.map((p, i) => (
                <motion.tr key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.3) }} className="transition hover:bg-[#FBFCFE]">
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-3"><img src={p.image} alt="" className="h-10 w-10 rounded-[10px] object-cover" /><div><div className="text-[12px] font-bold text-[#101C34]">{p.name}</div><div className="text-[10px] text-slate-400">per {p.unit}</div></div></div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px] font-medium text-slate-500">{p.sku}</td>
                  <td className="px-3 py-2.5"><span className="rounded-md bg-[#EAF1FF] px-2 py-1 text-[10.5px] font-semibold text-[var(--accent)]">{p.category}</span></td>
                  <td className="num px-3 py-2.5 text-[12px] font-bold text-[#101C34]">{rupiah(p.price)}</td>
                  <td className="px-3 py-2.5"><span className={`rounded-md px-2 py-1 text-[10.5px] font-bold ${p.stock <= 0 ? 'bg-red-50 text-red-600' : p.stock <= 10 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>{p.stock} {p.unit}</span></td>
                  <td className="px-5 py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button onClick={() => openEdit(p)} className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#E9EDF4] text-slate-500 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Pencil size={12.5} /></button>
                      <button onClick={() => setDeleteTarget(p)} className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#E9EDF4] text-slate-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"><Trash2 size={12.5} /></button>
                    </div>
                  </td>
                </motion.tr>
              ))}
              {!filtered.length && <tr><td colSpan={6} className="py-14 text-center text-[12px] text-slate-400">Tidak ada produk yang cocok.</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Produk' : 'Tambah Produk Baru'} subtitle="Lengkapi informasi produk dengan benar" footer={
        <div className="flex justify-end gap-2"><button onClick={() => setOpen(false)} className="btn-ghost px-4">Batal</button><button onClick={handleSubmit} disabled={saving} className="btn-primary px-4 disabled:opacity-60">{saving ? 'Menyimpan…' : 'Simpan Produk'}</button></div>
      }>
        <div className="space-y-4">
          <div>
            <label className="form-label">Nama Produk <span className="text-red-500">*</span></label>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Contoh: Kopi Susu Gula Aren" className={`input ${errors.name ? 'border-red-300' : ''}`} />
            {errors.name && <p className="form-error">{errors.name}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="form-label">SKU / Kode</label><input value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="Otomatis jika kosong" className="input" /></div>
            <div><label className="form-label">Kategori</label><div className="relative"><select value={form.category} onChange={(e) => set('category', e.target.value)} className="input appearance-none pr-8">{[...categories.map((c) => c.name), 'Lainnya'].filter((v, i, a) => a.indexOf(v) === i).map((c) => <option key={c}>{c}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></div></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="form-label">Harga (Rp) <span className="text-red-500">*</span></label><input type="number" min={0} value={form.price} onChange={(e) => set('price', e.target.value)} disabled={profile?.role === 'employee' && !!editing} title={profile?.role === 'employee' && editing ? 'Hanya pemilik yang dapat mengubah harga produk' : undefined} placeholder="18000" className={`input ${errors.price ? 'border-red-300' : ''} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500`} />{errors.price && <p className="form-error">{errors.price}</p>}{profile?.role === 'employee' && editing && <p className="mt-1 text-[10.5px] text-slate-400">Harga hanya dapat diubah oleh pemilik.</p>}</div>
            <div><label className="form-label">Stok <span className="text-red-500">*</span></label><input type="number" min={0} value={form.stock} onChange={(e) => set('stock', e.target.value)} placeholder="50" className={`input ${errors.stock ? 'border-red-300' : ''}`} />{errors.stock && <p className="form-error">{errors.stock}</p>}</div>
            <div><label className="form-label">Satuan</label><input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="pcs" className="input" /></div>
          </div>
          <div>
            <label className="form-label">Gambar Produk</label>
            <div className="grid grid-cols-7 gap-2">
              {IMAGES.map((im) => (
                <button key={im.url} type="button" onClick={() => set('image', im.url)} title={im.label} className={`relative overflow-hidden rounded-[9px] ring-2 transition ${form.image === im.url ? 'ring-[var(--accent)]' : 'ring-transparent hover:ring-slate-200'}`}>
                  <img src={im.url} alt={im.label} className="h-11 w-full object-cover" />
                  {form.image === im.url && <span className="absolute inset-0 flex items-center justify-center bg-[var(--accent)]/25 text-white">✓</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus Produk?" width={400} footer={
        <div className="flex justify-end gap-2"><button onClick={() => setDeleteTarget(null)} className="btn-ghost px-4">Batal</button><button onClick={handleDelete} className="rounded-[10px] bg-red-600 px-4 py-2.5 text-[12px] font-bold text-white hover:bg-red-700">Ya, Hapus</button></div>
      }>
        <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-red-50 text-red-600"><AlertTriangle size={19} /></span><p className="text-[12.5px] leading-relaxed text-slate-600">Produk <b className="text-[#101C34]">{deleteTarget?.name}</b> akan dihapus permanen dari katalog. Tindakan ini tidak dapat dibatalkan.</p></div>
      </Modal>
    </div>
  );
}
