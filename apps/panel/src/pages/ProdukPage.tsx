import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Package, Plus, Search, Trash2, X } from 'lucide-react';
import supabase from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { digitsOnly, formatIDR, formatRibuan, parseRibuan } from '../lib/format';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import type { AppError } from '../types/merchant';

interface Product {
  id: number;
  name: string;
  sku: string | null;
  price: number;
  stock: number;
  unit: string;
  category_id: number | null;
  discount_type: 'percent' | 'nominal' | null;
  discount_percent: number | null;
  discount_nominal: number | null;
}

interface Category {
  id: number;
  name: string;
}

interface ProductForm {
  name: string;
  sku: string;
  categoryId: string;
  price: string;
  purchaseCost: string;
  unit: string;
  stock: string;
  discountType: 'percent' | 'nominal';
  discount: string;
}

const emptyForm: ProductForm = { name: '', sku: '', categoryId: '', price: '', purchaseCost: '', unit: 'pcs', stock: '0', discountType: 'percent', discount: '0' };

export default function ProdukPage() {
  const { tenant } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [success, setSuccess] = useState<{ title: string; message: string } | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [canManageCost, setCanManageCost] = useState(false);
  const [productCosts, setProductCosts] = useState<Record<number, number>>({});
  const [purchaseCostDirty, setPurchaseCostDirty] = useState(false);

  const updateForm = (patch: Partial<ProductForm>) => {
    if ('purchaseCost' in patch) setPurchaseCostDirty(true);
    setForm((current) => ({ ...current, ...patch }));
    setFormError(null);
  };

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deletePreview, setDeletePreview] = useState<{ action: 'archive' | 'delete'; sold: boolean; used_in_recipe: boolean } | null>(null);
  const [checkingDeleteId, setCheckingDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [prodRes, catRes, costRes] = await Promise.all([
      supabase.from('products').select('id,name,sku,price,stock,unit,category_id,discount_type,discount_percent,discount_nominal').is('archived_at', null).order('name'),
      supabase.from('categories').select('id,name').order('name'),
      supabase.rpc('product_cost_list'),
    ]);
    if (prodRes.error || catRes.error || costRes.error) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Katalog',
        message: 'Daftar produk tidak bisa dibaca dari server.',
        action: 'Klik Coba Lagi untuk memuat ulang.',
      });
    } else {
      setError(null);
      setProducts((prodRes.data || []) as Product[]);
      setCategories((catRes.data || []) as Category[]);
      const costResult = costRes.data as { can_manage?: boolean; costs?: { product_id: number; avg_cost: number }[] } | null;
      setCanManageCost(Boolean(costResult?.can_manage));
      setProductCosts(Object.fromEntries((costResult?.costs ?? []).map((row) => [Number(row.product_id), Number(row.avg_cost)])));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q));
  }, [products, search]);

  const openAdd = () => {
    setEditing(null);
    setPurchaseCostDirty(false);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setPurchaseCostDirty(false);
    setForm({
      name: product.name,
      sku: product.sku || '',
      categoryId: product.category_id ? String(product.category_id) : '',
      price: String(product.price),
      purchaseCost: canManageCost && productCosts[product.id] != null ? String(Math.round(productCosts[product.id])) : '',
      unit: product.unit || 'pcs',
      stock: String(product.stock),
      discountType: product.discount_type === 'nominal' ? 'nominal' : 'percent',
      discount: product.discount_type === 'nominal' ? String(product.discount_nominal || 0) : String(product.discount_percent || 0),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (saving) return;
    const name = form.name.trim();
    const price = Number(form.price);
    const discountRaw = form.discount.trim();
    const isNominal = form.discountType === 'nominal';
    const discountNominal = parseRibuan(discountRaw);
    const discountPercent = discountRaw === '' ? 0 : Number(discountRaw.replace(',', '.'));
    const stock = Number(form.stock);
    if (!name) return setFormError('Nama produk wajib diisi. Lengkapi nama produk lalu simpan kembali.');
    if (name.length > 80) return setFormError('Nama produk maksimal 80 karakter. Pendekkan nama lalu simpan kembali.');
    if (form.sku.trim().length > 40) return setFormError('SKU maksimal 40 karakter. Pendekkan kode lalu simpan kembali.');
    if (!Number.isFinite(price) || !Number.isInteger(price) || price <= 0) return setFormError('Harga jual harus bilangan bulat rupiah lebih dari 0. Perbaiki harga lalu simpan kembali.');
    const purchaseCost = form.purchaseCost === '' ? null : Number(form.purchaseCost);
    if (canManageCost && form.purchaseCost !== '' &&
      (!Number.isInteger(purchaseCost) || purchaseCost == null || purchaseCost <= 0 || purchaseCost > 999999999999)) {
      return setFormError('Harga beli harus bilangan bulat rupiah lebih dari 0. Kosongkan jika modal belum diisi.');
    }
    if (form.unit.trim().length > 20) return setFormError('Satuan maksimal 20 karakter. Pendekkan satuan lalu simpan kembali.');
    if (!editing && (form.stock === '' || !Number.isFinite(stock) || !Number.isInteger(stock) || stock < 0)) return setFormError('Stok awal harus bilangan bulat 0 atau lebih. Perbaiki jumlah stok lalu simpan kembali.');
    if (isNominal) {
      if (discountRaw !== '' && !/^\d+$/.test(discountRaw)) return setFormError('Diskon nominal hanya boleh angka bulat. Perbaiki diskon lalu simpan kembali.');
      if (discountNominal > price) return setFormError('Diskon tidak boleh melebihi harga jual. Turunkan diskon atau naikkan harga.');
    } else if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      return setFormError('Diskon persen harus antara 0 sampai 100. Perbaiki diskon lalu simpan kembali.');
    }

    setSaving(true);
    setFormError(null);
    const payload = {
      name,
      sku: form.sku.trim(),
      category_id: form.categoryId ? Number(form.categoryId) : null,
      price,
      unit: form.unit.trim() || 'pcs',
      discount_type: form.discountType,
      discount_percent: isNominal ? 0 : Math.round(discountPercent * 100) / 100,
      discount_nominal: isNominal ? discountNominal : 0,
    };
    const res = editing
      ? await supabase.from('products').update(payload).eq('id', editing.id).select('id').single()
      : await supabase.from('products').insert({ ...payload, stock: Number(form.stock) || 0, tenant_id: tenant?.id }).select('id').single();
    if (res.error) {
      setSaving(false);
      setFormError(res.error.message);
      return;
    }
    if (canManageCost && (purchaseCostDirty || (!editing && form.purchaseCost !== ''))) {
      const { error: costError } = await supabase.rpc('product_cost_set', {
        p_product_id: Number(res.data.id),
        p_avg_cost: form.purchaseCost === '' ? null : Number(form.purchaseCost),
      });
      if (costError) {
        setSaving(false);
        setFormError('Produk tersimpan, tetapi harga beli gagal disimpan. Periksa izin dan koneksi lalu simpan modal kembali.');
        return;
      }
    }
    setSaving(false);
    setModalOpen(false);
    setSuccess({ title: editing ? 'Produk Diperbarui' : 'Produk Ditambahkan', message: `${name} berhasil disimpan ke katalog.` });
    await load();
  };

  const openDelete = async (product: Product) => {
    if (checkingDeleteId != null || deleting) return;
    setCheckingDeleteId(product.id);
    const { data, error: previewError } = await supabase.rpc('product_delete_preview', { p_product_id: product.id });
    setCheckingDeleteId(null);
    const preview = data as { action?: string; sold?: boolean; used_in_recipe?: boolean } | null;
    if (previewError || preview?.action !== 'archive') {
      setError({ code: 'SYS-00', title: 'Gagal Memeriksa Produk', message: previewError?.message || 'Status produk tidak bisa dibaca dari server.', action: 'Muat ulang halaman lalu coba lagi.' });
      return;
    }
    setDeletePreview({ action: 'archive', sold: Boolean(preview.sold), used_in_recipe: Boolean(preview.used_in_recipe) });
    setDeleteTarget(product);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const { data, error: delError } = await supabase.rpc('product_delete', { p_product_id: deleteTarget.id });
    const result = data as { action?: string; image?: string } | null;
    if (delError || result?.action !== 'archive') {
      setDeleting(false);
      setDeleteTarget(null);
      setDeletePreview(null);
      setError({ code: 'SYS-00', title: 'Gagal Menghapus Produk', message: delError?.message || 'Server tidak mengembalikan status penghapusan produk.', action: 'Coba lagi atau hubungi pemilik.' });
      return;
    }
    let imageCleanupFailed = false;
    if (result.image) {
      const marker = '/product-images/';
      const index = result.image.indexOf(marker);
      if (index >= 0) {
        const path = result.image.slice(index + marker.length).split('?')[0];
        if (path) {
          const { error: imageError } = await supabase.storage.from('product-images').remove([decodeURIComponent(path)]);
          imageCleanupFailed = Boolean(imageError);
        }
      }
    }
    setDeleting(false);
    setDeleteTarget(null);
    setDeletePreview(null);
    setSuccess({ title: 'Produk Diarsipkan', message: `${deleteTarget.name} disembunyikan dari Kasir. Riwayat transaksi dan resep tetap utuh.` });
    if (imageCleanupFailed) {
      setError({ code: 'SYNC-03', title: 'Foto Produk Belum Terhapus', message: 'Produk sudah diproses, tetapi file foto gagal dibersihkan dari penyimpanan.', action: 'Muat ulang halaman lalu periksa katalog.' });
    }
    await load();
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Katalog Produk</h1>
          <p className="mt-1 text-sm text-[#526082]">{products.length} produk terdaftar di outlet {tenant?.outlet_name || tenant?.business_name || '-'}.</p>
        </div>
        <button type="button" onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 transition hover:bg-[#0032CC] cursor-pointer">
          <Plus className="h-4 w-4" /> Tambah Produk
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}
      {success && (
        <div className="mt-4">
          <SuccessBanner title={success.title} message={success.message} nextLabel="Tutup" onNext={() => setSuccess(null)} onDismiss={() => setSuccess(null)} />
        </div>
      )}

      <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Cari produk di katalog"
            maxLength={80}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau SKU produk…"
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#0B1536] transition-all focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Memuat katalog…</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Package className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">{products.length === 0 ? 'Belum ada produk' : 'Produk tidak ditemukan'}</p>
              <p className="text-xs text-slate-400">{products.length === 0 ? 'Tambahkan produk pertama agar bisa berjualan di POS.' : 'Coba kata kunci lain.'}</p>
            </div>
          ) : (
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Produk</th>
                  <th className="py-2 pr-3 font-semibold">SKU</th>
                  <th className="py-2 pr-3 font-semibold">Kategori</th>
                  <th className="py-2 pr-3 text-right font-semibold">Harga</th>
                  <th className="py-2 pr-3 text-right font-semibold">Diskon</th>
                  <th className="py-2 pr-3 text-right font-semibold">Stok</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const discount = product.discount_type === 'nominal'
                    ? Math.min(product.price, Math.max(0, product.discount_nominal || 0))
                    : Math.round(product.price * Math.max(0, Math.min(100, product.discount_percent || 0)) / 100);
                  return (
                  <tr key={product.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 font-semibold text-[#0B1536]">{product.name}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{product.sku || '-'}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{categories.find((c) => c.id === product.category_id)?.name || '-'}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[13px]">{formatIDR(product.price)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[12px] text-rose-600">
                      {discount > 0 ? (product.discount_type === 'nominal' ? `-${formatIDR(discount)}` : `-${product.discount_percent}%`) : '-'}
                    </td>
                    <td className={`py-2.5 pr-3 text-right font-semibold ${product.stock <= 0 ? 'text-rose-600' : product.stock <= 10 ? 'text-amber-600' : 'text-emerald-700'}`}>
                      {product.stock} {product.unit}
                    </td>
                    <td className="py-2.5 text-right">
                      <button type="button" onClick={() => openEdit(product)} aria-label={`Ubah ${product.name}`} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-[#013EFB] cursor-pointer">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" disabled={checkingDeleteId === product.id} onClick={() => void openDelete(product)} aria-label={`Hapus ${product.name}`} className="ml-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup form" onClick={() => setModalOpen(false)} className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-md rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B1536]">{editing ? 'Ubah Produk' : 'Tambah Produk'}</h2>
                <p className="mt-0.5 text-xs text-[#526082]">{editing ? 'Perubahan stok dilakukan lewat menu Stok.' : 'Produk langsung tersedia di layar Kasir POS.'}</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{formError}</div>}

            <form
              id="panel-product-form"
              noValidate
              onSubmit={(e) => { e.preventDefault(); void submit(); }}
              className="mt-4 space-y-3"
            >
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                Nama Produk
                <input name="name" type="text" required autoComplete="off" enterKeyHint="next" maxLength={80} value={form.name} onChange={(e) => updateForm({ name: e.target.value })} placeholder="Contoh: Kopi Susu Gula Aren" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  SKU
                  <input name="sku" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next" maxLength={40} value={form.sku} onChange={(e) => updateForm({ sku: e.target.value })} placeholder="OPSIONAL" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Kategori
                  <select name="category_id" value={form.categoryId} onChange={(e) => updateForm({ categoryId: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none">
                    <option value="">Tanpa kategori</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={`grid grid-cols-2 gap-3 ${canManageCost ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
                <label className="col-span-1 block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Harga jual
                  <input name="price" type="text" inputMode="numeric" enterKeyHint="next" autoComplete="off" maxLength={20} value={formatRibuan(form.price)} onChange={(e) => updateForm({ price: digitsOnly(e.target.value).replace(/^0+(?=\d)/, '') })} placeholder="0" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
                {canManageCost && (
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                    Harga beli (modal)
                    <input name="purchase_cost" type="text" inputMode="numeric" enterKeyHint="next" autoComplete="off" maxLength={15} value={formatRibuan(form.purchaseCost)} onChange={(e) => updateForm({ purchaseCost: digitsOnly(e.target.value).replace(/^0+(?=\d)/, '') })} placeholder="Belum diisi" aria-describedby="panel-product-cost-help" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                    <span id="panel-product-cost-help" className={`mt-1 block text-[10px] normal-case ${form.purchaseCost !== '' && Number(form.price) < Number(form.purchaseCost) ? 'font-semibold text-amber-700' : 'text-slate-400'}`}>
                      {form.purchaseCost === '' ? 'Kosong = modal belum diisi.' : Number(form.price) < Number(form.purchaseCost) ? 'Harga jual di bawah modal.' : ' '}
                    </span>
                  </label>
                )}
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Satuan
                  <input name="unit" type="text" autoComplete="off" autoCapitalize="none" enterKeyHint="next" maxLength={20} value={form.unit} onChange={(e) => updateForm({ unit: e.target.value })} placeholder="pcs" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Stok Awal
                  <input name="stock" type="number" inputMode="numeric" min={0} max={1000000000} step={1} enterKeyHint="next" autoComplete="off" disabled={Boolean(editing)} value={form.stock} onChange={(e) => updateForm({ stock: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none disabled:opacity-50" />
                </label>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">Diskon Produk</span>
                <div className="mt-1.5 flex items-stretch gap-1.5">
                  <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-[#F8FAFF] p-0.5" role="group" aria-label="Tipe diskon produk">
                    <button
                      type="button"
                      aria-pressed={form.discountType === 'percent'}
                      onClick={() => updateForm({ discountType: 'percent', discount: '0' })}
                      className={`rounded-lg px-3 text-xs font-semibold transition cursor-pointer ${form.discountType === 'percent' ? 'bg-white text-[#013EFB] shadow-xs' : 'text-[#526082]'}`}
                    >
                      Persen
                    </button>
                    <button
                      type="button"
                      aria-pressed={form.discountType === 'nominal'}
                      onClick={() => updateForm({ discountType: 'nominal', discount: '0' })}
                      className={`rounded-lg px-3 text-xs font-semibold transition cursor-pointer ${form.discountType === 'nominal' ? 'bg-white text-[#013EFB] shadow-xs' : 'text-[#526082]'}`}
                    >
                      Rupiah
                    </button>
                  </div>
                  <div className="relative min-w-0 flex-1">
                    {form.discountType === 'nominal' && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>}
                    <input
                      type="text"
                      inputMode={form.discountType === 'nominal' ? 'numeric' : 'decimal'}
                      enterKeyHint="done"
                      autoComplete="off"
                      maxLength={20}
                      value={form.discountType === 'nominal' ? formatRibuan(form.discount) : form.discount}
                      onChange={(e) => {
                        if (form.discountType === 'nominal') {
                          updateForm({ discount: digitsOnly(e.target.value).replace(/^0+(?=\d)/, '') });
                          return;
                        }
                        const cleaned = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
                        const [whole, ...decimals] = cleaned.split('.');
                        updateForm({ discount: decimals.length ? `${whole}.${decimals.join('').slice(0, 2)}` : whole });
                      }}
                      placeholder="0"
                      aria-label={form.discountType === 'nominal' ? 'Diskon produk dalam rupiah per unit' : 'Diskon produk dalam persen'}
                      className={`w-full rounded-xl border border-slate-200 bg-[#F8FAFF] py-2.5 pr-3.5 text-sm font-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none ${form.discountType === 'nominal' ? 'pl-9' : 'pl-3.5'}`}
                    />
                    {form.discountType === 'percent' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>}
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-[#526082]">0 = tanpa diskon. Diskon {form.discountType === 'nominal' ? 'rupiah per unit' : 'persen'} berlaku saat produk dipilih di Kasir.</p>
              </div>
            </form>

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer">
                Batal
              </button>
              <button type="submit" form="panel-product-form" disabled={saving} className="flex-1 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0032CC] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Tambah Produk'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget) && Boolean(deletePreview)}
        title="Arsipkan produk ini?"
        description={`Produk ${deleteTarget?.name || ''} akan diarsipkan: hilang dari Kasir dan laporan lama tetap utuh. Foto produk ikut dibersihkan. Penjualan offline yang masih antre tetap diterima dan ditandai.`}
        confirmLabel="Ya, Arsipkan"
        tone="danger"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => { setDeleteTarget(null); setDeletePreview(null); }}
      />
    </div>
  );
}
