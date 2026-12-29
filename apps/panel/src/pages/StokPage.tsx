import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, PackagePlus, Search, X } from 'lucide-react';
import supabase from '../lib/supabase';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import type { AppError } from '../types/merchant';

interface StockProduct {
  id: number;
  name: string;
  sku: string | null;
  stock: number;
  unit: string;
}

type StockFilter = 'all' | 'low' | 'out' | 'safe';

const LOW_STOCK = 10;
const MAX_STOCK = 1_000_000_000;

export default function StokPage() {
  const [products, setProducts] = useState<StockProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');

  const [target, setTarget] = useState<StockProduct | null>(null);
  const [qty, setQty] = useState('10');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const idempotencyRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from('products')
      .select('id,name,sku,stock,unit')
      .is('archived_at', null)
      .order('stock', { ascending: true });
    if (loadError) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Stok',
        message: 'Data stok tidak bisa dibaca dari server.',
        action: 'Klik Coba Lagi untuk memuat ulang.',
      });
    } else {
      setError(null);
      setProducts((data || []) as StockProduct[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const summary = useMemo(() => ({
    total: products.length,
    safe: products.filter((p) => p.stock > LOW_STOCK).length,
    low: products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length,
    out: products.filter((p) => p.stock <= 0).length,
  }), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch = !q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q);
      const matchFilter =
        filter === 'all' ||
        (filter === 'low' && p.stock > 0 && p.stock <= LOW_STOCK) ||
        (filter === 'out' && p.stock <= 0) ||
        (filter === 'safe' && p.stock > LOW_STOCK);
      return matchSearch && matchFilter;
    });
  }, [products, search, filter]);

  const openRestock = (product: StockProduct) => {
    setTarget(product);
    setQty('10');
    setFormError(null);
    idempotencyRef.current = crypto.randomUUID();
  };

  const submitRestock = async () => {
    if (!target || saving) return;
    const amount = Number(qty);
    if (qty === '' || !Number.isInteger(amount) || amount <= 0) {
      setFormError('Jumlah stok harus bilangan bulat lebih dari 0. Perbaiki angka lalu simpan kembali.');
      return;
    }
    if (target.stock + amount > MAX_STOCK) {
      setFormError('Total stok melebihi batas maksimum. Kurangi jumlah penambahan lalu simpan kembali.');
      return;
    }
    setSaving(true);
    setFormError(null);
    const { error: rpcError } = await supabase.rpc('restock_product', {
      idempotency_key: idempotencyRef.current,
      product_id: target.id,
      qty: amount,
    });
    setSaving(false);
    if (rpcError) {
      setFormError(rpcError.message);
      return;
    }
    setSuccess(`Stok ${target.name} ditambah ${amount} ${target.unit}.`);
    setTarget(null);
    idempotencyRef.current = null;
    await load();
  };

  const filterButtons: { key: StockFilter; label: string }[] = [
    { key: 'all', label: `Semua ${summary.total}` },
    { key: 'low', label: `Menipis ${summary.low}` },
    { key: 'out', label: `Habis ${summary.out}` },
    { key: 'safe', label: `Aman ${summary.safe}` },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Pemantauan Stok</h1>
        <p className="mt-1 text-sm text-[#526082]">Stok hanya berubah lewat ledger: penjualan, restok, dan opname tercatat dengan aktor dan alasannya.</p>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}
      {success && (
        <div className="mt-4">
          <SuccessBanner title="Stok Ditambahkan" message={success} nextLabel="Tutup" onNext={() => setSuccess(null)} onDismiss={() => setSuccess(null)} />
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total SKU', value: summary.total, tone: 'text-[#0B1536]' },
          { label: 'Aman', value: summary.safe, tone: 'text-emerald-700' },
          { label: 'Menipis', value: summary.low, tone: 'text-amber-600' },
          { label: 'Habis', value: summary.out, tone: 'text-rose-600' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">{card.label}</div>
            <div className={`mt-1 font-display text-2xl font-extrabold ${card.tone}`}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Cari produk di stok"
              maxLength={80}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau SKU…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#0B1536] transition-all focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filterButtons.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  filter === item.key ? 'bg-[#013EFB] text-white' : 'bg-[#F3F7FF] text-[#526082] hover:text-[#0B1536]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Memuat stok…</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Boxes className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">Tidak ada produk pada filter ini</p>
              <p className="text-xs text-slate-400">Ubah filter atau kata kunci pencarian.</p>
            </div>
          ) : (
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Produk</th>
                  <th className="py-2 pr-3 font-semibold">SKU</th>
                  <th className="py-2 pr-3 text-right font-semibold">Stok</th>
                  <th className="py-2 pr-3 font-semibold">Kondisi</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const condition = product.stock <= 0 ? 'Habis' : product.stock <= LOW_STOCK ? 'Menipis' : 'Aman';
                  const tone = product.stock <= 0 ? 'bg-rose-50 text-rose-700' : product.stock <= LOW_STOCK ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700';
                  return (
                    <tr key={product.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-2.5 pr-3 font-semibold text-[#0B1536]">{product.name}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{product.sku || '-'}</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[13px] font-semibold">
                        {product.stock} {product.unit}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tone}`}>{condition}</span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button type="button" onClick={() => openRestock(product)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#013EFB] hover:text-[#013EFB] cursor-pointer">
                          <PackagePlus className="h-3.5 w-3.5" /> Restok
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

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup form" onClick={() => setTarget(null)} className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-sm rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B1536]">Tambah Stok</h2>
                <p className="mt-0.5 text-xs text-[#526082]">{target.name} · stok sekarang {target.stock} {target.unit}</p>
              </div>
              <button type="button" onClick={() => setTarget(null)} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <div id="restock-error" role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{formError}</div>}

            <form
              id="panel-restock-form"
              noValidate
              onSubmit={(e) => { e.preventDefault(); void submitRestock(); }}
            >
              <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                Jumlah Penambahan ({target.unit})
                <input
                  name="restock_qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_STOCK}
                  step={1}
                  enterKeyHint="done"
                  autoComplete="off"
                  required
                  value={qty}
                  onChange={(e) => { setQty(e.target.value); setFormError(null); }}
                  aria-invalid={Boolean(formError)}
                  aria-describedby={formError ? 'restock-error' : 'restock-help'}
                  className={`mt-1.5 w-full rounded-xl border bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:bg-white focus:outline-none ${formError ? 'border-rose-300' : 'border-slate-200 focus:border-[#013EFB]'}`}
                  autoFocus
                />
              </label>
              <p id="restock-help" className="mt-1 text-[11px] text-[#526082]">Masukkan bilangan bulat positif. Stok bertambah lewat ledger dan tidak bisa diedit langsung.</p>
              <div className="mt-2 flex gap-1.5">
                {[5, 10, 20, 50].map((v) => (
                  <button key={v} type="button" onClick={() => { setQty(String(v)); setFormError(null); }} className="rounded-lg bg-[#F3F7FF] px-2.5 py-1 text-[11px] font-semibold text-[#526082] transition hover:text-[#013EFB] cursor-pointer">
                    +{v}
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setTarget(null)} disabled={saving} className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
                Batal
              </button>
              <button type="submit" form="panel-restock-form" disabled={saving} className="flex-1 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0032CC] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan…' : 'Tambah Stok'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
