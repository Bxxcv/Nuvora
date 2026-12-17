import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Boxes, AlertTriangle, PackageCheck, Wallet, Search, Plus, RotateCcw, Check } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { AppError, supabase } from '../lib/api';
import { angka, rupiah } from '../lib/format';
import type { Product } from '../lib/types';

export default function Stok() {
  const { products, refresh, showToast, showError } = usePos();
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const filtered = useMemo(() => products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) && (!onlyLow || p.stock <= 10)
  ).sort((a, b) => a.stock - b.stock), [products, search, onlyLow]);

  const totalStok = products.reduce((s, p) => s + p.stock, 0);
  const lowCount = products.filter((p) => p.stock <= 10).length;
  const outCount = products.filter((p) => p.stock <= 0).length;
  const nilai = products.reduce((s, p) => s + p.stock * p.price, 0);

  const cards = [
    { label: 'Total SKU', value: angka(products.length), icon: Boxes, tint: 'bg-blue-50 text-[var(--accent)]', sub: 'produk terdaftar' },
    { label: 'Total Stok', value: `${angka(totalStok)} unit`, icon: PackageCheck, tint: 'bg-emerald-50 text-emerald-600', sub: 'seluruh gudang' },
    { label: 'Stok Menipis', value: `${lowCount} produk`, icon: AlertTriangle, tint: 'bg-amber-50 text-amber-600', sub: `${outCount} produk habis` },
    { label: 'Nilai Persediaan', value: rupiah(nilai), icon: Wallet, tint: 'bg-violet-50 text-violet-600', sub: 'estimasi modal' },
  ];

  const restock = async (p: Product) => {
    const add = Number(amounts[p.id] || 0);
    if (!add || add <= 0) { showError('Jumlah stok tidak valid', new AppError({ code: 'SYS-00', what: 'Jumlah stok tidak valid', cause: 'Masukkan jumlah stok lebih dari 0.', nextLabel: 'Isi jumlah stok' })); return; }
    setBusy(p.id);
    try {
      const { error: updateError } = await supabase.from('products').update({ stock: p.stock + add }).eq('id', p.id);
      if (updateError) throw updateError;
      await refresh();
      setAmounts((a) => ({ ...a, [p.id]: '' }));
      showToast({ type: 'success', title: 'Stok diperbarui', message: `${p.name} +${add} ${p.unit} → ${p.stock + add} ${p.unit}.` });
    } catch (e) { showError('Gagal memperbarui stok', e); }
    finally { setBusy(null); }
  };

  const quickRestock = async (p: Product, add: number) => {
    setBusy(p.id);
    try {
      const { error: updateError } = await supabase.from('products').update({ stock: p.stock + add }).eq('id', p.id);
      if (updateError) throw updateError;
      await refresh();
      showToast({ type: 'success', title: 'Stok ditambahkan', message: `${p.name} +${add} ${p.unit}.` });
    } catch (e) { showError('Gagal menambah stok', e); }
    finally { setBusy(null); }
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Manajemen Stok</h2><p className="mt-0.5 text-[11.5px] text-slate-400">Pantau ketersediaan barang dan lakukan penambahan stok</p></div>
        <button onClick={() => setOnlyLow((v) => !v)} className={`flex items-center gap-2 rounded-[11px] border px-3.5 py-2.5 text-[11.5px] font-semibold transition ${onlyLow ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-[#E9EDF4] bg-white text-slate-600 hover:bg-slate-50'}`}>
          <AlertTriangle size={14} /> {onlyLow ? 'Menampilkan stok menipis' : 'Hanya stok menipis'}
        </button>
      </motion.div>

      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map((c, i) => { const Icon = c.icon; return (
          <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card flex items-center gap-3.5 p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${c.tint}`}><Icon size={20} /></div>
            <div><div className="text-[11px] font-medium text-slate-500">{c.label}</div><div className="num mt-0.5 text-[18px] font-extrabold tracking-[-0.03em] text-[#101C34]">{c.value}</div><div className="text-[10px] text-slate-400">{c.sub}</div></div>
          </motion.div>
        ); })}
      </div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF1F6] px-5 py-3.5">
          <div><h3 className="text-[14px] font-bold text-[#101C34]">Daftar Stok Produk</h3><p className="mt-0.5 text-[11px] text-slate-400">Diurutkan dari stok paling sedikit</p></div>
          <div className="relative ml-auto w-[240px] max-w-full">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari produk…" className="input h-9 pl-9 text-[12px]" />
          </div>
        </div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[880px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400">
              <tr><th className="px-5 py-3">Produk</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Level Stok</th><th className="px-3 py-3">Stok</th><th className="px-3 py-3">Nilai</th><th className="px-5 py-3 text-right">Tambah Stok</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {filtered.map((p, i) => {
                const pct = Math.min(100, (p.stock / 60) * 100);
                return (
                  <motion.tr key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.025, 0.3) }} className="transition hover:bg-[#FBFCFE]">
                    <td className="px-5 py-2.5"><div className="flex items-center gap-3"><img src={p.image} alt="" className="h-9 w-9 rounded-[9px] object-cover" /><div><div className="text-[11.5px] font-bold text-[#101C34]">{p.name}</div><div className="text-[10px] text-slate-400">{p.sku}</div></div></div></td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-500">{p.category}</td>
                    <td className="px-3 py-2.5"><div className="h-1.5 w-[130px] overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${p.stock <= 0 ? 'bg-red-400' : p.stock <= 10 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} /></div><div className="mt-1 text-[9.5px] text-slate-400">{p.stock <= 0 ? 'Habis' : p.stock <= 10 ? 'Menipis' : 'Aman'}</div></td>
                    <td className="px-3 py-2.5"><span className={`rounded-md px-2 py-1 text-[11px] font-bold ${p.stock <= 0 ? 'bg-red-50 text-red-600' : p.stock <= 10 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>{p.stock} {p.unit}</span></td>
                    <td className="num px-3 py-2.5 text-[11.5px] font-semibold text-slate-600">{rupiah(p.stock * p.price)}</td>
                    <td className="px-5 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button disabled={busy === p.id} onClick={() => quickRestock(p, 20)} title="+20 cepat" className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E9EDF4] text-slate-500 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"><RotateCcw size={13} /></button>
                        <input type="number" min={1} value={amounts[p.id] || ''} onChange={(e) => setAmounts((a) => ({ ...a, [p.id]: e.target.value }))} placeholder="+ jumlah" className="no-spinner input h-8 w-[82px] text-center text-[11px]" />
                        <button disabled={busy === p.id} onClick={() => restock(p)} className="flex h-8 items-center gap-1 rounded-[8px] bg-[var(--accent)] px-2.5 text-[10.5px] font-bold text-white transition hover:brightness-110 disabled:opacity-50">{busy === p.id ? <Check size={12} /> : <Plus size={12} />} Tambah</button>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
              {!filtered.length && <tr><td colSpan={6} className="py-14 text-center text-[12px] text-slate-400">Tidak ada produk yang cocok.</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
