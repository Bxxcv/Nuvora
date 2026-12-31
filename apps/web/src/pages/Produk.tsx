import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronDown, Edit3, ImagePlus, PackagePlus, Pencil, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { AppError, supabase } from '../lib/api';
import { LOW_STOCK_THRESHOLD, digitsOnly, diskonLabel, formatRibuan, hitungItem, isProPlan, parseRibuan, rupiah } from '../lib/format';
import type { Product } from '../lib/types';
import Modal from '../components/Modal';
import ProductImage from '../components/ProductImage';

type Form = { name: string; sku: string; category: string; price: string; purchaseCost: string; discountType: 'percent' | 'nominal'; discount: string; stock: string; image: string; unit: string };
const emptyForm: Form = { name: '', sku: '', category: '', price: '', purchaseCost: '', discountType: 'percent', discount: '0', stock: '', image: '', unit: 'pcs' };
const MAX_PRICE = 999_999_999_999;
const MAX_STOCK = 1_000_000_000;
const PRODUK_LIMIT_GRATIS = 1000;

type DeletePreview = { action: string; sold: boolean; used_in_recipe: boolean };

function productImagePath(url: string): string | null {
  const marker = '/product-images/';
  const index = url.indexOf(marker);
  if (index < 0) return null;
  const path = url.slice(index + marker.length).split('?')[0];
  if (!path) return null;
  try { return decodeURIComponent(path); } catch { return path; }
}

export default function Produk() {
  const { products, categories, profile, access, refresh, createCategory, showToast, showError } = usePos();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [category, setCategory] = useState('Semua');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [productCosts, setProductCosts] = useState<Record<number, number>>({});
  const [costsLoaded, setCostsLoaded] = useState(false);
  const [costsLoadFailed, setCostsLoadFailed] = useState(false);
  const [purchaseCostDirty, setPurchaseCostDirty] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deletePreview, setDeletePreview] = useState<DeletePreview | null>(null);
  const [checkingDeleteId, setCheckingDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [savingPriceId, setSavingPriceId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isOwner = profile?.role === 'owner';
  const priceLocked = profile?.role === 'employee' && !!editing;

  useEffect(() => {
    let active = true;
    if (!isOwner) {
      return () => { active = false; };
    }
    void supabase.rpc('product_cost_list').then(({ data, error }) => {
      if (!active) return;
      if (error) {
        showError('Gagal memuat harga beli (modal)', error);
        setProductCosts({});
        setCostsLoadFailed(true);
      } else {
        const result = data as { can_manage?: boolean; costs?: { product_id: number; avg_cost: number }[] } | null;
        setProductCosts(Object.fromEntries((result?.costs ?? []).map((row) => [Number(row.product_id), Number(row.avg_cost)])));
        setCostsLoadFailed(false);
      }
      setCostsLoaded(true);
    });
    return () => { active = false; };
  }, [isOwner, showError]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) =>
      (category === 'Semua' || p.category === category) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    );
  }, [products, category, search]);

  const openAdd = () => {
    if (!isProPlan(access?.tenant?.plan) && products.length >= PRODUK_LIMIT_GRATIS) {
      showError('Batas produk paket Gratis tercapai', new AppError({
        code: 'SYS-00',
        what: 'Paket Gratis maksimal 1.000 produk',
        cause: 'Katalog sudah penuh sehingga produk baru tidak bisa ditambahkan',
        nextLabel: 'Upgrade ke Pro dari Panel Merchant, atau hapus produk yang tidak dipakai',
      }));
      return;
    }
    setEditing(null);
    setPurchaseCostDirty(false);
    setUploadedPath(null);
    setForm({ ...emptyForm, category: categories[0]?.name || '' });
    setErrors({});
    setAddingCategory(false);
    setNewCategory('');
    setCategoryError('');
    setOpen(true);
  };

  const openEdit = (p: Product) => {
    if (isOwner && (!costsLoaded || costsLoadFailed)) {
      showError('Gagal memuat harga beli (modal)', new Error('Harga beli belum berhasil dimuat. Muat ulang halaman sebelum mengubah produk.'));
      return;
    }
    setEditing(p);
    setPurchaseCostDirty(false);
    setUploadedPath(null);
    setForm({
      name: p.name,
      sku: p.sku,
      category: p.category,
      price: String(p.price),
      purchaseCost: isOwner && productCosts[p.id] != null ? String(Math.round(productCosts[p.id])) : '',
      discountType: p.discount_type === 'nominal' ? 'nominal' : 'percent',
      discount: p.discount_type === 'nominal' ? String(p.discount_nominal || 0) : String(p.discount_percent || 0),
      stock: String(p.stock),
      image: p.image,
      unit: p.unit,
    });
    setErrors({});
    setAddingCategory(false);
    setNewCategory('');
    setCategoryError('');
    setOpen(true);
  };

  const closeModal = () => {
    if (saving || uploading) return;
    if (uploadedPath) void supabase.storage.from('product-images').remove([uploadedPath]);
    setUploadedPath(null);
    setOpen(false);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    const name = form.name.trim();
    const price = Number(form.price);
    const purchaseCost = form.purchaseCost === '' ? null : Number(form.purchaseCost);
    const discountRaw = form.discount.trim();
    const discount = form.discountType === 'nominal'
      ? parseRibuan(discountRaw)
      : discountRaw === '' ? 0 : Number(discountRaw.replace(',', '.'));
    const stock = Number(form.stock);
    if (!name) e.name = 'Nama produk wajib diisi. Lengkapi kolom Nama Produk lalu simpan.';
    else if (name.length > 80) e.name = 'Nama produk maksimal 80 karakter. Pendekkan nama lalu simpan.';
    if (form.sku.trim().length > 40) e.sku = 'SKU maksimal 40 karakter. Pendekkan kode lalu simpan.';
    if (!form.category || !categories.some((c) => c.name === form.category)) e.category = 'Pilih kategori yang tersedia atau tambah kategori baru.';
    if (!form.price || !Number.isFinite(price) || price <= 0) e.price = 'Harga jual harus lebih dari 0. Isi angka harga lalu simpan.';
    else if (price > MAX_PRICE) e.price = 'Harga jual terlalu besar. Turunkan angka harga lalu simpan.';
    if (isOwner && form.purchaseCost !== '') {
      if (!Number.isInteger(purchaseCost) || purchaseCost == null || purchaseCost <= 0) e.purchaseCost = 'Harga beli harus bilangan bulat rupiah lebih dari 0. Kosongkan jika modal belum diisi.';
      else if (purchaseCost > MAX_PRICE) e.purchaseCost = 'Harga beli terlalu besar. Turunkan angka modal lalu simpan.';
    }
    if (form.discountType === 'nominal') {
      if (discountRaw !== '' && !/^\d+$/.test(discountRaw)) e.discount = 'Diskon nominal hanya boleh angka bulat. Perbaiki angka diskon lalu simpan.';
      else if (!Number.isFinite(discount) || discount < 0) e.discount = 'Diskon nominal tidak boleh negatif. Isi 0 atau angka positif lalu simpan.';
      else if (discount > MAX_PRICE) e.discount = 'Diskon nominal terlalu besar. Turunkan angka diskon lalu simpan.';
      else if (Number.isFinite(price) && price > 0 && discount > price) e.discount = 'Diskon tidak boleh melebihi harga jual. Turunkan diskon atau naikkan harga.';
    } else if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      e.discount = 'Diskon persen harus antara 0 sampai 100. Perbaiki angka diskon lalu simpan.';
    }
    if (form.stock === '' || !Number.isFinite(stock) || !Number.isInteger(stock) || stock < 0) e.stock = 'Stok harus bilangan bulat 0 atau lebih. Isi stok yang benar lalu simpan.';
    else if (stock > MAX_STOCK) e.stock = 'Stok terlalu besar. Turunkan jumlah stok lalu simpan.';
    if (form.unit.trim().length > 20) e.unit = 'Satuan maksimal 20 karakter. Pendekkan satuan lalu simpan.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate() || saving || uploading) return;
    if (isOwner && (!costsLoaded || costsLoadFailed)) {
      setErrors((current) => ({ ...current, purchaseCost: 'Harga beli belum berhasil dimuat. Muat ulang halaman sebelum menyimpan agar modal tidak berubah.' }));
      return;
    }
    if (!profile) {
      showError('Gagal menyimpan produk', new Error('TENANT_TIDAK_DITEMUKAN'));
      return;
    }
    setSaving(true);
    try {
      const category = categories.find((c) => c.name === form.category);
      if (!category) throw new Error('KATEGORI_TIDAK_DITEMUKAN');
      const discountRaw = form.discount.trim();
      const isNominal = form.discountType === 'nominal';
      const basePayload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category_id: category.id,
        price: Number(form.price),
        discount_type: form.discountType,
        discount_percent: isNominal ? 0 : discountRaw === '' ? 0 : Math.round(Number(discountRaw.replace(',', '.')) * 100) / 100,
        discount_nominal: isNominal ? parseRibuan(discountRaw) : 0,
        stock: Number(form.stock),
        image: form.image,
        unit: form.unit.trim() || 'pcs',
      };
      const payload = basePayload;
      const savedProduct = editing
        ? await supabase.from('products').update(payload).eq('id', editing.id).select('id').single()
        : await supabase.from('products').insert({ ...payload, tenant_id: profile.tenant_id }).select('id').single();
      if (savedProduct.error) throw savedProduct.error;
      if (isOwner && (purchaseCostDirty || (!editing && form.purchaseCost !== ''))) {
        const { error: costError } = await supabase.rpc('product_cost_set', {
          p_product_id: Number(savedProduct.data.id),
          p_avg_cost: form.purchaseCost === '' ? null : Number(form.purchaseCost),
        });
        if (costError) throw costError;
        const productId = Number(savedProduct.data.id);
        setProductCosts((current) => {
          const next = { ...current };
          if (form.purchaseCost === '') delete next[productId];
          else next[productId] = Number(form.purchaseCost);
          return next;
        });
      }
      setUploadedPath(null);
      await refresh(true);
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
      if (uploadedPath) void supabase.storage.from('product-images').remove([uploadedPath]);
      setUploadedPath(path);
      set('image', data.publicUrl);
      showToast({ type: 'success', title: 'Foto produk siap disimpan', message: 'Tekan Simpan Produk untuk menerapkan foto.' });
    } catch (err) {
      showError('Gagal mengunggah foto produk', err);
    } finally {
      setUploading(false);
    }
  };

  const openDelete = async (product: Product) => {
    if (checkingDeleteId != null || deleting) return;
    setCheckingDeleteId(product.id);
    try {
      const { data, error } = await supabase.rpc('product_delete_preview', { p_product_id: product.id });
      if (error) throw error;
      const preview = data as DeletePreview | null;
      if (preview?.action !== 'archive') throw new Error('PAYLOAD_TIDAK_VALID');
      setDeletePreview(preview);
      setDeleteTarget(product);
    } catch (e) {
      showError('Gagal memeriksa produk', e);
    } finally {
      setCheckingDeleteId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const { data, error } = await supabase.rpc('product_delete', { p_product_id: deleteTarget.id });
      if (error) throw error;
      const result = data as { action?: string; image?: string } | null;
      if (result?.action !== 'archive') throw new Error('PAYLOAD_TIDAK_VALID');
      const imagePath = result.image ? productImagePath(result.image) : null;
      let imageCleanupFailed = false;
      if (imagePath) {
        const { error: imageError } = await supabase.storage.from('product-images').remove([imagePath]);
        imageCleanupFailed = Boolean(imageError);
      }
      await refresh(true);
      setDeleteTarget(null);
      setDeletePreview(null);
      showToast({ type: 'success', title: 'Produk diarsipkan', message: `${deleteTarget.name} disembunyikan dari Kasir. Riwayat transaksi dan resep tetap utuh.` });
      if (imageCleanupFailed) {
        showError('Foto produk belum terhapus', new AppError({
          code: 'SYNC-03',
          what: 'Foto produk belum terhapus',
          cause: 'Produk sudah dihapus dari katalog, tetapi file foto gagal dibersihkan dari penyimpanan.',
          nextLabel: 'Muat ulang halaman lalu periksa katalog',
        }));
      }
    } catch (e) {
      showError('Gagal menghapus produk', e);
    } finally {
      setDeleting(false);
    }
  };

  const handleSavePrice = async (product: Product) => {
    const parsed = parseRibuan(priceDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast({ type: 'warning', title: 'Harga tidak valid', message: 'Harga jual harus lebih dari 0.' });
      return;
    }
    if (parsed > MAX_PRICE) {
      showToast({ type: 'warning', title: 'Harga terlalu besar', message: `Harga jual maksimal ${rupiah(MAX_PRICE)}.` });
      return;
    }
    if (parsed === product.price) { setEditingPriceId(null); return; }
    setSavingPriceId(product.id);
    try {
      const { error: updateError } = await supabase.from('products').update({ price: parsed }).eq('id', product.id);
      if (updateError) throw updateError;
      await refresh(true);
      setEditingPriceId(null);
      showToast({ type: 'success', title: 'Harga produk diperbarui', message: `${product.name} · ${rupiah(parsed)}` });
    } catch (e) { showError('Gagal mengubah harga produk', e); }
    finally { setSavingPriceId(null); }
  };

  const handleAddCategory = async () => {
    const name = newCategory.trim().replace(/\s+/g, ' ');
    if (!name) { setCategoryError('Nama kategori wajib diisi'); return; }
    if (name.length > 40) { setCategoryError('Nama kategori maksimal 40 karakter'); return; }
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) { setCategoryError('Kategori sudah ada'); return; }
    if (savingCategory) return;
    setSavingCategory(true);
    setCategoryError('');
    try {
      const created = await createCategory(name);
      setForm((f) => ({ ...f, category: created.name }));
      setNewCategory('');
      setAddingCategory(false);
      showToast({ type: 'success', title: 'Kategori ditambahkan', message: `Kategori ${created.name} siap dipakai.` });
    } catch (e) { showError('Gagal menambah kategori', e); }
    finally { setSavingCategory(false); }
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((prev) => (prev[k] ? { ...prev, [k]: '' } : prev));
  };
  const categoryOptions = categories.map((c) => c.name);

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
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="Cari produk"
                maxLength={80}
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
            <table className="w-full min-w-[840px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Produk</th>
                  <th className="pb-3 pr-4">SKU</th>
                  <th className="pb-3 pr-4">Kategori</th>
                  <th className="pb-3 pr-4 text-right">Harga Jual</th>
                  <th className="pb-3 pr-4 text-center">Diskon</th>
                  <th className="pb-3 pr-4 text-center">Stok</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((product) => {
                  const isEditing = editingPriceId === product.id;
                  const discountLine = hitungItem(product, 1);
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
                              type="text"
                              inputMode="numeric"
                              enterKeyHint="done"
                              autoComplete="off"
                              value={formatRibuan(priceDraft)}
                              onChange={(e) => setPriceDraft(digitsOnly(e.target.value).replace(/^0+(?=\d)/, ''))}
                              onKeyDown={(e) => { if (e.key === 'Enter') void handleSavePrice(product); if (e.key === 'Escape') setEditingPriceId(null); }}
                              aria-label={`Harga jual ${product.name}`}
                              className="font-mono-num h-8 w-28 rounded-lg border border-blue-400 px-2 text-right text-xs font-bold outline-none"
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
                        {discountLine.discount > 0 ? (
                          <span className="font-mono-num inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-600">{diskonLabel(product)}</span>
                        ) : (
                          <span className="text-slate-300">-</span>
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
                          <button type="button" disabled={checkingDeleteId === product.id} onClick={() => void openDelete(product)} title="Hapus produk" aria-label={`Hapus ${product.name}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">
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
        onClose={closeModal}
        title={editing ? 'Edit Produk' : 'Tambah Produk UMKM Baru'}
        subtitle="Produk akan langsung muncul di terminal Kasir."
        width={600}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeModal} disabled={saving || uploading} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="submit" form="product-form" disabled={saving || uploading} className="btn-primary px-4 disabled:opacity-60">{uploading ? 'Mengunggah foto…' : saving ? 'Menyimpan…' : 'Simpan Produk'}</button>
          </div>
        }
      >
        <form id="product-form" noValidate onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }} className="space-y-4">
          <div>
            <label className="form-label" htmlFor="product-name">Nama Produk <span className="text-rose-500">*</span></label>
            <input id="product-name" name="name" type="text" required autoComplete="off" autoCapitalize="words" enterKeyHint="next" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Contoh: Kopi Susu Gula Aren" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'product-name-error' : undefined} className={`input ${errors.name ? 'border-rose-300' : ''}`} />
            {errors.name && <p id="product-name-error" role="alert" className="form-error">{errors.name}</p>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="form-label" htmlFor="product-category">Kategori</label>
                <button
                  type="button"
                  onClick={() => { setAddingCategory((v) => !v); setCategoryError(''); }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 transition hover:text-blue-800"
                >
                  <Plus className="h-3 w-3" /> Tambah Kategori
                </button>
              </div>
              {addingCategory ? (
                <div>
                  <div className="flex gap-1.5">
                    <input
                      id="new-category"
                      name="new_category"
                      value={newCategory}
                      onChange={(e) => { setNewCategory(e.target.value); setCategoryError(''); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleAddCategory(); } if (e.key === 'Escape') setAddingCategory(false); }}
                      type="text"
                      autoComplete="off"
                      autoCapitalize="words"
                      enterKeyHint="done"
                      placeholder="Nama kategori baru"
                      maxLength={40}
                      aria-label="Nama kategori baru"
                      aria-invalid={Boolean(categoryError)}
                      aria-describedby={categoryError ? 'new-category-error' : undefined}
                      className={`input h-9 min-w-0 flex-1 text-xs ${categoryError ? 'border-rose-300' : ''}`}
                      autoFocus
                    />
                    <button type="button" disabled={savingCategory} onClick={() => void handleAddCategory()} className="btn-primary shrink-0 px-3 text-[11px] disabled:opacity-60">
                      {savingCategory ? 'Menyimpan…' : 'Simpan'}
                    </button>
                    <button type="button" onClick={() => setAddingCategory(false)} className="btn-ghost shrink-0 px-2 text-[11px]">Batal</button>
                  </div>
                  {categoryError && <p id="new-category-error" role="alert" className="form-error">{categoryError}</p>}
                </div>
              ) : (
                <div className="relative">
                  <select id="product-category" name="category" value={form.category} onChange={(e) => set('category', e.target.value)} aria-invalid={Boolean(errors.category)} className={`input appearance-none pr-8 ${errors.category ? 'border-rose-300' : ''}`}>
                    {!categoryOptions.length && <option value="">Belum ada kategori</option>}
                    {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              )}
              {errors.category && <p role="alert" className="form-error">{errors.category}</p>}
            </div>
            <div>
              <label className="form-label" htmlFor="product-sku">SKU / Kode</label>
              <input id="product-sku" name="sku" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next" value={form.sku} onChange={(e) => set('sku', e.target.value)} maxLength={40} placeholder="Otomatis jika kosong" aria-invalid={Boolean(errors.sku)} aria-describedby={errors.sku ? 'product-sku-error' : undefined} className={`input ${errors.sku ? 'border-rose-300' : ''}`} />
              {errors.sku && <p id="product-sku-error" role="alert" className="form-error">{errors.sku}</p>}
            </div>
          </div>
          <div className={`grid grid-cols-1 gap-3 ${isOwner ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <div>
              <label className="form-label" htmlFor="product-price">Harga Jual (Rupiah) <span className="text-rose-500">*</span></label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                <input
                  id="product-price"
                  name="price"
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="next"
                  autoComplete="off"
                  value={formatRibuan(form.price)}
                  onChange={(e) => set('price', digitsOnly(e.target.value).replace(/^0+(?=\d)/, ''))}
                  disabled={priceLocked}
                  title={priceLocked ? 'Hanya pemilik yang dapat mengubah harga produk' : undefined}
                  placeholder="18.000"
                  aria-invalid={Boolean(errors.price)}
                  aria-describedby={errors.price ? 'product-price-error' : priceLocked ? 'product-price-help' : undefined}
                  className={`input input-prefix font-mono-num disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${errors.price ? 'border-rose-300' : ''}`}
                />
              </div>
              {errors.price && <p id="product-price-error" role="alert" className="form-error">{errors.price}</p>}
              {priceLocked && <p id="product-price-help" className="mt-1 text-[10.5px] text-slate-400">Harga dan diskon hanya dapat diubah oleh pemilik.</p>}
            </div>
            {isOwner && (
              <div>
                <label className="form-label" htmlFor="product-purchase-cost">Harga beli (modal)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                  <input
                    id="product-purchase-cost"
                    name="purchase_cost"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="next"
                    autoComplete="off"
                    value={formatRibuan(form.purchaseCost)}
                    onChange={(e) => { setPurchaseCostDirty(true); set('purchaseCost', digitsOnly(e.target.value).replace(/^0+(?=\d)/, '')); }}
                    placeholder="Belum diisi"
                    aria-invalid={Boolean(errors.purchaseCost)}
                    aria-describedby={errors.purchaseCost ? 'product-purchase-cost-error' : 'product-purchase-cost-help'}
                    className={`input input-prefix font-mono-num ${errors.purchaseCost ? 'border-rose-300' : ''}`}
                  />
                </div>
                {errors.purchaseCost
                  ? <p id="product-purchase-cost-error" role="alert" className="form-error">{errors.purchaseCost}</p>
                  : form.purchaseCost !== '' && Number(form.price) < Number(form.purchaseCost)
                    ? <p id="product-purchase-cost-help" className="mt-1 text-[10.5px] font-semibold text-amber-700">Harga jual di bawah modal.</p>
                    : <p id="product-purchase-cost-help" className="mt-1 text-[10.5px] text-slate-400">Kosong = modal belum diisi.</p>}
              </div>
            )}
            <div>
              <label className="form-label" htmlFor="product-discount">Diskon Produk</label>
              <div className="flex items-stretch gap-1.5">
                <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Tipe diskon produk">
                  <button
                    type="button"
                    disabled={priceLocked}
                    aria-pressed={form.discountType === 'percent'}
                    onClick={() => { setForm((f) => ({ ...f, discountType: 'percent', discount: '0' })); setErrors((e) => ({ ...e, discount: '' })); }}
                    className={`rounded-lg px-2.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${form.discountType === 'percent' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}`}
                  >
                    Persen
                  </button>
                  <button
                    type="button"
                    disabled={priceLocked}
                    aria-pressed={form.discountType === 'nominal'}
                    onClick={() => { setForm((f) => ({ ...f, discountType: 'nominal', discount: '0' })); setErrors((e) => ({ ...e, discount: '' })); }}
                    className={`rounded-lg px-2.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${form.discountType === 'nominal' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}`}
                  >
                    Rupiah
                  </button>
                </div>
                <div className="relative min-w-0 flex-1">
                  {form.discountType === 'nominal' && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>}
                  <input
                    id="product-discount"
                    name="discount"
                    type="text"
                    inputMode={form.discountType === 'nominal' ? 'numeric' : 'decimal'}
                    enterKeyHint="next"
                    autoComplete="off"
                    maxLength={20}
                    value={form.discountType === 'nominal' ? formatRibuan(form.discount) : form.discount}
                    onChange={(e) => {
                      if (form.discountType === 'nominal') {
                        set('discount', digitsOnly(e.target.value).replace(/^0+(?=\d)/, ''));
                        return;
                      }
                      const cleaned = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
                      const [whole, ...decimals] = cleaned.split('.');
                      set('discount', decimals.length ? `${whole}.${decimals.join('').slice(0, 2)}` : whole);
                    }}
                    disabled={priceLocked}
                    placeholder="0"
                    aria-label={form.discountType === 'nominal' ? 'Diskon produk dalam rupiah per unit' : 'Diskon produk dalam persen'}
                    aria-invalid={Boolean(errors.discount)}
                    aria-describedby={errors.discount ? 'product-discount-error' : 'product-discount-help'}
                    className={`input font-mono-num ${form.discountType === 'nominal' ? 'input-prefix' : 'pr-8'} disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${errors.discount ? 'border-rose-300' : ''}`}
                  />
                  {form.discountType === 'percent' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>}
                </div>
              </div>
              {errors.discount ? <p id="product-discount-error" role="alert" className="form-error">{errors.discount}</p> : <p id="product-discount-help" className="mt-1 text-[10.5px] text-slate-400">0 = tanpa diskon. Diskon {form.discountType === 'nominal' ? 'rupiah per unit' : 'persen'} otomatis diterapkan saat produk dipilih di Kasir.</p>}
            </div>
            <div>
              <label className="form-label" htmlFor="product-stock">Stok <span className="text-rose-500">*</span></label>
              <input id="product-stock" name="stock" type="number" inputMode="numeric" min={0} max={MAX_STOCK} step={1} enterKeyHint="next" autoComplete="off" value={form.stock} onChange={(e) => set('stock', e.target.value)} placeholder="50" aria-invalid={Boolean(errors.stock)} aria-describedby={errors.stock ? 'product-stock-error' : undefined} className={`input font-mono-num ${errors.stock ? 'border-rose-300' : ''}`} />
              {errors.stock && <p id="product-stock-error" role="alert" className="form-error">{errors.stock}</p>}
            </div>
            <div>
              <label className="form-label" htmlFor="product-unit">Satuan</label>
              <input id="product-unit" name="unit" type="text" autoComplete="off" autoCapitalize="none" enterKeyHint="done" value={form.unit} onChange={(e) => set('unit', e.target.value)} maxLength={20} placeholder="pcs" aria-invalid={Boolean(errors.unit)} aria-describedby={errors.unit ? 'product-unit-error' : undefined} className={`input ${errors.unit ? 'border-rose-300' : ''}`} />
              {errors.unit && <p id="product-unit-error" role="alert" className="form-error">{errors.unit}</p>}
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
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Pilih foto produk" className="hidden" onChange={(e) => void handlePhotoChange(e)} />
                  <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-[11.5px] disabled:opacity-60">
                    <ImagePlus className="h-3.5 w-3.5" /> {uploading ? 'Mengunggah…' : form.image ? 'Ganti Foto' : 'Pilih Foto'}
                  </button>
                  {form.image && (
                    <button type="button" disabled={uploading} onClick={() => { if (uploadedPath) void supabase.storage.from('product-images').remove([uploadedPath]); setUploadedPath(null); set('image', ''); }} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60">
                      <Trash2 className="h-3.5 w-3.5" /> Hapus Foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!deleteTarget && !!deletePreview}
        onClose={() => { if (!deleting) { setDeleteTarget(null); setDeletePreview(null); } }}
        title="Arsipkan Produk?"
        width={420}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" disabled={deleting} onClick={() => { setDeleteTarget(null); setDeletePreview(null); }} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="button" disabled={deleting} onClick={() => void handleDelete()} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60">
              {deleting ? 'Memproses…' : 'Ya, Arsipkan'}
            </button>
          </div>
        }
      >
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><AlertTriangle className="h-5 w-5" /></span>
          <div className="space-y-2 text-xs leading-relaxed text-slate-600">
            <p>Produk <b className="text-slate-900">{deleteTarget?.name}</b> akan <b>diarsipkan</b>, bukan dihapus permanen.</p>
            <p>Produk hilang dari layar Kasir, tetapi laporan, transaksi, dan resep lama tetap utuh. Foto produk akan dibersihkan. Penjualan offline yang masih antre tetap diterima dan ditandai.</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
