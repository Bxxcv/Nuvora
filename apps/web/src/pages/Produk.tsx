import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronDown, Edit3, ImagePlus, PackagePlus, Pencil, Search, Tag, Trash2, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { LOW_STOCK_THRESHOLD, rupiah } from '../lib/format';
import type { Product } from '../lib/types';
import Modal from '../components/Modal';
import ProductImage from '../components/ProductImage';

type Form = { name: string; sku: string; category: string; price: string; stock: string; image: string; unit: string };
const emptyForm: Form = { name: '', sku: '', category: '', price: '', stock: '', image: '', unit: 'pcs' };

export default function Produk() {
  const { products, categories, profile, refresh, showToast, showError } = usePos();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [category, setCategory] = useState('Semua');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [savingPriceId, setSavingPriceId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isOwner = profile?.role === 'owner';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) =>
      (category === 'Semua' || p.category === category) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    );
  }, [products, category, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, category: categories[0]?.name || 'Lainnya' });
    setErrors({});
    setOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ name: p.name, sku: p.sku, category: p.category, price: String(p.price), stock: String(p.stock), image: p.image, unit: p.unit });
    setErrors({});
    setOpen(true);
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


  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast({ type: 'warning', title: 'Format foto tidak didukung', message: 'Pilih file JPG, PNG, atau WebP.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast({ type: 'warning', title: 'Foto terlalu besar', message: 'Ukuran foto maksimal 2 MB.' });
      return;
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${profile.tenant_id}/${crypto.randomUUID()}.${ext}`;
    setUploading(true);
    try {
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('product-images').getPublicUrl(path);
      set('image', data.publicUrl);
      showToast({ type: 'success', title: 'Foto produk siap disimpan', message: 'Tekan Simpan Produk untuk menerapkan foto.' });
    } catch (err) {
      showError('Gagal mengunggah foto produk', err);
    } finally {
      setUploading(false);
    }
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

  const handleSavePrice = async (product: Product) => {
    const parsed = Number(priceDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast({ type: 'warning', title: 'Harga tidak valid', message: 'Harga jual harus lebih dari 0.' });
      return;
    }
    if (parsed === product.price) { setEditingPriceId(null); return; }
    setSavingPriceId(product.id);
    try {
      const { error: updateError } = await supabase.from('products').update({ price: parsed }).eq('id', product.id);
      if (updateError) throw updateError;
      await refresh();
      setEditingPriceId(null);
      showToast({ type: 'success', title: 'Harga produk diperbarui', message: `${product.name} · ${rupiah(parsed)}` });
    } catch (e) { showError('Gagal mengubah harga produk', e); }
    finally { setSavingPriceId(null); }
  };

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const categoryOptions = [...categories.map((c) => c.name), 'Lainnya'].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Katalog Produk UMKM</h2>
            <p className="mt-0.5 text-xs text-slate-500">{products.length} produk terdaftar · {categories.length} kategori aktif · kelola produk yang tampil di layar Kasir.</p>
          </div>
          <button type="button" onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700">
            <PackagePlus className="h-4 w-4" />
            <span>Tambah Produk Baru</span>
          </button>
        </div>

        <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '80ms' }}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-full sm:basis-[240px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama produk atau SKU..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs outline-none transition focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div className="scroll-thin flex max-w-full flex-wrap gap-1.5">
              {['Semua', ...categories.map((c) => c.name)].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    category === cat ? 'border-[#0B132B] bg-[#0B132B] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Produk</th>
                  <th className="pb-3 pr-4">SKU</th>
                  <th className="pb-3 pr-4">Kategori</th>
                  <th className="pb-3 pr-4 text-right">Harga Jual</th>
                  <th className="pb-3 pr-4 text-center">Stok</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((product) => {
                  const isEditing = editingPriceId === product.id;
                  return (
                    <tr key={product.id} className="transition hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <ProductImage src={product.image} alt={product.name} category={product.category} className="h-11 w-11 rounded-xl" iconClassName="text-[18px]" />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">{product.name}</p>
                            <p className="text-[11px] text-slate-400">Satuan: {product.unit}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono-num py-3 pr-4 font-semibold text-slate-500">{product.sku || '-'}</td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                          <Tag className="h-3 w-3 text-slate-400" />
                          {product.category}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              value={priceDraft}
                              onChange={(e) => setPriceDraft(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') void handleSavePrice(product); if (e.key === 'Escape') setEditingPriceId(null); }}
                              aria-label={`Harga jual ${product.name}`}
                              className="font-mono-num h-8 w-24 rounded-lg border border-blue-400 px-2 text-right text-xs font-bold outline-none"
                              autoFocus
                            />
                            <button type="button" disabled={savingPriceId === product.id} onClick={() => void handleSavePrice(product)} className="rounded-lg bg-emerald-600 p-1.5 text-white transition hover:bg-emerald-700 disabled:opacity-50" aria-label="Simpan harga">
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => setEditingPriceId(null)} className="rounded-lg bg-slate-100 p-1.5 text-slate-500 transition hover:bg-slate-200" aria-label="Batal ubah harga">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : isOwner ? (
                          <button
                            type="button"
                            onClick={() => { setEditingPriceId(product.id); setPriceDraft(String(product.price)); }}
                            title="Klik untuk ubah harga jual"
                            className="font-mono-num group inline-flex items-center gap-1.5 font-extrabold text-blue-700 hover:text-blue-900"
                          >
                            <span>{rupiah(product.price)}</span>
                            <Edit3 className="h-3 w-3 text-slate-300 transition group-hover:text-blue-600" />
                          </button>
                        ) : (
                          <span className="font-mono-num font-extrabold text-blue-700">{rupiah(product.price)}</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-center">
                        <span className={`font-mono-num inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          product.stock <= 0 ? 'bg-rose-100 text-rose-700' : product.stock <= LOW_STOCK_THRESHOLD ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {product.stock} {product.unit}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button type="button" onClick={() => openEdit(product)} title="Edit produk" aria-label={`Edit ${product.name}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-blue-300 hover:text-blue-700">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(product)} title="Hapus produk" aria-label={`Hapus ${product.name}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filtered.length && (
              <div className="py-12 text-center text-xs text-slate-400">Tidak ada produk yang cocok dengan filter.</div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Produk' : 'Tambah Produk UMKM Baru'}
        subtitle="Produk akan langsung muncul di terminal Kasir."
        width={600}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4">Batal</button>
            <button type="button" onClick={() => void handleSubmit()} disabled={saving} className="btn-primary px-4 disabled:opacity-60">{saving ? 'Menyimpan…' : 'Simpan Produk'}</button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="form-label">Nama Produk <span className="text-rose-500">*</span></label>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Contoh: Kopi Susu Gula Aren" className={`input ${errors.name ? 'border-rose-300' : ''}`} />
            {errors.name && <p className="form-error">{errors.name}</p>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="form-label">Kategori</label>
              <div className="relative">
                <select value={form.category} onChange={(e) => set('category', e.target.value)} className="input appearance-none pr-8">
                  {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
            <div>
              <label className="form-label">SKU / Kode</label>
              <input value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="Otomatis jika kosong" className="input" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="form-label">Harga Jual (Rp) <span className="text-rose-500">*</span></label>
              <input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                disabled={profile?.role === 'employee' && !!editing}
                title={profile?.role === 'employee' && editing ? 'Hanya pemilik yang dapat mengubah harga produk' : undefined}
                placeholder="18000"
                className={`input font-mono-num disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${errors.price ? 'border-rose-300' : ''}`}
              />
              {errors.price && <p className="form-error">{errors.price}</p>}
              {profile?.role === 'employee' && editing && <p className="mt-1 text-[10.5px] text-slate-400">Harga hanya dapat diubah oleh pemilik.</p>}
            </div>
            <div>
              <label className="form-label">Stok <span className="text-rose-500">*</span></label>
              <input type="number" min={0} value={form.stock} onChange={(e) => set('stock', e.target.value)} placeholder="50" className={`input font-mono-num ${errors.stock ? 'border-rose-300' : ''}`} />
              {errors.stock && <p className="form-error">{errors.stock}</p>}
            </div>
            <div>
              <label className="form-label">Satuan</label>
              <input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="pcs" className="input" />
            </div>
          </div>
          <div>
            <label className="form-label">Foto Produk</label>
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3">
              <ProductImage src={form.image} alt="Pratinjau foto produk" category={form.category} className="h-24 w-24 rounded-xl" iconClassName="text-4xl" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-700">Unggah foto produk dari perangkat</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">JPG, PNG, atau WebP maksimal 2 MB. Jika belum ada foto, kartu produk memakai icon kategori.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handlePhotoChange(e)} />
                  <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-[11.5px] disabled:opacity-60">
                    <ImagePlus className="h-3.5 w-3.5" /> {uploading ? 'Mengunggah…' : form.image ? 'Ganti Foto' : 'Pilih Foto'}
                  </button>
                  {form.image && (
                    <button type="button" disabled={uploading} onClick={() => set('image', '')} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60">
                      <Trash2 className="h-3.5 w-3.5" /> Hapus Foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Produk?"
        width={400}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="btn-ghost px-4">Batal</button>
            <button type="button" onClick={() => void handleDelete()} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700">Ya, Hapus</button>
          </div>
        }
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><AlertTriangle className="h-5 w-5" /></span>
          <p className="text-xs leading-relaxed text-slate-600">Produk <b className="text-slate-900">{deleteTarget?.name}</b> akan dihapus permanen dari katalog. Tindakan ini tidak dapat dibatalkan.</p>
        </div>
      </Modal>
    </div>
  );
}
