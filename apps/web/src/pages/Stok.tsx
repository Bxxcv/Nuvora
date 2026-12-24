import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Boxes, CheckCircle2, PackageCheck, Plus, Search, XCircle } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import ProductImage from '../components/ProductImage';
import { supabase } from '../lib/api';
import { LOW_STOCK_THRESHOLD, angka, makeIdempotencyKey, rupiah } from '../lib/format';
import type { Product } from '../lib/types';
import Modal from '../components/Modal';

export default function Stok() {
  const { products, refresh, showToast, showError } = usePos();
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'Semua' | 'Menipis' | 'Habis'>('Semua');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState('10');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const restockOpRef = useRef<{ key: string; signature: string } | null>(null);
  const MAX_STOCK = 2_147_483_647;

  const summary = useMemo(() => ({
    totalSku: products.length,
    safe: products.filter((p) => p.stock > LOW_STOCK_THRESHOLD).length,
    low: products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD).length,
    out: products.filter((p) => p.stock <= 0).length,
    totalUnit: products.reduce((s, p) => s + p.stock, 0),
    totalValue: products.reduce((s, p) => s + p.stock * p.price, 0),
  }), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        const matchMode = filterMode === 'Semua' ? true : filterMode === 'Menipis' ? p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD : p.stock <= 0;
        const matchQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
        return matchMode && matchQ;
      })
      .sort((a, b) => a.stock - b.stock);
  }, [products, filterMode, search]);

  const openRestock = (product: Product) => {
    restockOpRef.current = null;
    setSelectedProduct(product);
    setAdjustQty('10');
    setFormError('');
  };

  const closeRestock = () => {
    if (saving) return;
    restockOpRef.current = null;
    setSelectedProduct(null);
  };

  const handleSubmit = async () => {
    if (!selectedProduct || saving) return;
    const qty = Number(adjustQty);
    if (adjustQty === '' || !Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
      setFormError('Jumlah stok harus bilangan bulat lebih dari 0. Perbaiki angka lalu simpan kembali.');
      return;
    }
    if (selectedProduct.stock + qty > MAX_STOCK) {
      setFormError('Total stok melebihi batas maksimum. Kurangi jumlah penambahan lalu simpan kembali.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      const signature = `${selectedProduct.id}:${qty}`;
      if (!restockOpRef.current || restockOpRef.current.signature !== signature) {
        const key = makeIdempotencyKey();
        restockOpRef.current = { key, signature };
      }
      const { data, error: rpcError } = await supabase.rpc('restock_product', {
        idempotency_key: restockOpRef.current.key,
        product_id: selectedProduct.id,
        qty,
      });
      if (rpcError) throw rpcError;
      restockOpRef.current = null;
      const saved = data as { stock?: number | string } | null;
      const nextStock = Number(saved?.stock ?? selectedProduct.stock + qty);
      await refresh(true);
      showToast({ type: 'success', title: 'Stok berhasil ditambahkan', message: `${selectedProduct.name} +${qty} ${selectedProduct.unit} → ${nextStock} ${selectedProduct.unit}.` });
      setSelectedProduct(null);
    } catch (e) { showError('Gagal menambah stok', e); }
    finally { setSaving(false); }
  };

  const cards = [
    { label: 'Total SKU Aktif', value: summary.totalSku, suffix: ' Produk', icon: Boxes, tint: 'bg-blue-50 text-blue-600', valueClass: 'text-slate-900' },
    { label: 'Stok Aman', value: summary.safe, suffix: ' Produk', icon: CheckCircle2, tint: 'bg-emerald-50 text-emerald-600', valueClass: 'text-emerald-700' },
    { label: 'Stok Menipis', value: summary.low, suffix: ' Produk', icon: AlertTriangle, tint: 'bg-amber-50 text-amber-600', valueClass: 'text-amber-700' },
    { label: 'Stok Habis', value: summary.out, suffix: ' Produk', icon: XCircle, tint: 'bg-rose-50 text-rose-600', valueClass: 'text-rose-600' },
  ];

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6">
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c, i) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">{c.label}</span>
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${c.tint}`}><Icon className="h-4 w-4" /></div>
                </div>
                <p className={`num mt-2 text-2xl font-extrabold ${c.valueClass}`}>{angka(c.value)}{c.suffix}</p>
              </div>
            );
          })}
        </div>

        <div className="animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5" style={{ animationDelay: '240ms' }}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Pemantauan Stok Produk</h3>
              <p className="text-xs text-slate-500">{angka(summary.totalUnit)} unit persediaan · estimasi nilai {rupiah(summary.totalValue)}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['Semua', 'Menipis', 'Habis'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    filterMode === mode ? 'border-[#0B132B] bg-[#0B132B] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mb-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Cari produk di stok"
              maxLength={80}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang atau kode SKU..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4">Produk</th>
                  <th className="pb-3 pr-4">Kategori</th>
                  <th className="pb-3 pr-4 text-center">Stok Saat Ini</th>
                  <th className="pb-3 pr-4">Kondisi</th>
                  <th className="pb-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const status = product.stock <= 0 ? 'Habis' : product.stock <= LOW_STOCK_THRESHOLD ? 'Menipis' : 'Aman';
                  return (
                    <tr key={product.id} className="transition hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <ProductImage src={product.image} alt={product.name} category={product.category} className="h-10 w-10 rounded-lg" iconClassName="text-[16px]" />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">{product.name}</p>
                            <p className="font-mono-num text-[10px] text-slate-400">{product.sku || '-'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{product.category}</td>
                      <td className="font-mono-num py-3 pr-4 text-center font-extrabold text-slate-900">{product.stock} {product.unit}</td>
                      <td className="py-3 pr-4">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          status === 'Habis' ? 'bg-rose-100 text-rose-700' : status === 'Menipis' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button type="button" onClick={() => openRestock(product)} className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white">
                          <Plus className="h-3.5 w-3.5" />
                          <span>Restok</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filteredProducts.length && (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <PackageCheck className="h-8 w-8 text-slate-300" />
                <div className="mt-2 text-xs font-semibold text-slate-600">{products.length ? 'Tidak ada produk yang cocok.' : 'Belum ada produk. Tambahkan produk terlebih dahulu di halaman Produk.'}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={!!selectedProduct}
        onClose={closeRestock}
        title="Tambah Stok Produk"
        subtitle={selectedProduct ? `${selectedProduct.name} · stok saat ini ${selectedProduct.stock} ${selectedProduct.unit}` : undefined}
        width={450}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeRestock} disabled={saving} className="btn-ghost px-4 disabled:opacity-60">Batal</button>
            <button type="submit" form="restock-form" disabled={saving} className="btn-primary px-5 disabled:opacity-60">{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</button>
          </div>
        }
      >
        {selectedProduct && (
          <form id="restock-form" noValidate onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }} className="space-y-4">
            <div>
              <label className="form-label" htmlFor="restock-qty">Jumlah Penambahan ({selectedProduct.unit})</label>
              <input
                id="restock-qty"
                name="restock_qty"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_STOCK}
                step={1}
                enterKeyHint="done"
                autoComplete="off"
                value={adjustQty}
                onChange={(e) => { setAdjustQty(e.target.value); setFormError(''); }}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'restock-qty-error' : 'restock-qty-help'}
                className={`input font-mono-num font-bold ${formError ? 'border-rose-300' : ''}`}
                autoFocus
              />
              {formError ? (
                <p id="restock-qty-error" role="alert" className="form-error">{formError}</p>
              ) : (
                <p id="restock-qty-help" className="mt-1 text-[10.5px] text-slate-400">Masukkan bilangan bulat positif. Stok bertambah dan tercatat di ledger.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {[5, 10, 20, 50].map((qty) => (
                <button key={qty} type="button" onClick={() => { setAdjustQty(String(qty)); setFormError(''); }} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${adjustQty === String(qty) ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                  +{qty}
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
              Stok setelah ditambahkan: <b className="font-mono-num text-slate-900">{selectedProduct.stock + (Number(adjustQty) || 0)} {selectedProduct.unit}</b>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
