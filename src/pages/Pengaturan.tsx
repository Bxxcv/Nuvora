import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Store, ReceiptText, Palette, Wifi, WifiOff, Save, RefreshCw, HardDrive, CheckCircle2, Cloud, Info, RotateCcw } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import type { Settings } from '../lib/types';

const ACCENTS = [
  { color: '#2563EB', name: 'Biru Nuvora' },
  { color: '#0E9F6E', name: 'Emerald' },
  { color: '#7C3AED', name: 'Violet' },
  { color: '#EA580C', name: 'Oranye' },
  { color: '#0F766E', name: 'Teal' },
];

export default function Pengaturan() {
  const { settings, saveSettings, connection, toggleConnection, syncPending, transactions, showToast } = usePos();
  const [form, setForm] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setForm(settings); }, [settings]);
  const set = (k: keyof Settings, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  const pending = transactions.filter((t) => t.status !== 'Tersinkronisasi').length;

  const submit = async () => {
    const tax = Number(form.tax_rate);
    if (tax < 0 || tax > 100 || Number.isNaN(tax)) { setError('Pajak harus antara 0–100%'); return; }
    if (!form.outlet_name.trim()) { setError('Nama outlet wajib diisi'); return; }
    setError(''); setSaving(true);
    try {
      await saveSettings({
        outlet_name: form.outlet_name.trim(), address: form.address, phone: form.phone,
        cashier_name: form.cashier_name, tax_rate: tax, receipt_footer: form.receipt_footer, accent: form.accent,
      });
    } catch (e) { showToast({ type: 'error', title: 'Gagal menyimpan', message: e instanceof Error ? e.message : undefined }); }
    finally { setSaving(false); }
  };

  const changeAccent = async (color: string) => {
    set('accent', color);
    try { await saveSettings({ accent: color }); } catch { /* keep local */ }
  };

  const reset = async () => {
    try {
      await saveSettings({ outlet_name: 'Nuvora Coffee & Mart', address: 'Jl. Melati Raya No. 24, Bandung', phone: '022-1234-5678', tax_rate: 11, receipt_footer: 'Terima kasih telah berbelanja di Nuvora 🙏', cashier_name: 'Ayu Rahmawati', accent: '#2563EB' });
    } catch { /* noop */ }
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Pengaturan Aplikasi</h2><p className="mt-0.5 text-[11.5px] text-slate-400">Sesuaikan preferensi outlet, pajak, tampilan, dan simulasi koneksi</p></div>
        <button onClick={submit} disabled={saving} className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px] disabled:opacity-60"><Save size={15} /> {saving ? 'Menyimpan…' : 'Simpan Perubahan'}</button>
      </motion.div>

      {error && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex items-center gap-2 rounded-[12px] border border-red-100 bg-red-50 px-4 py-2.5 text-[11.5px] font-semibold text-red-600"><Info size={14} /> {error}</motion.div>}

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#EAF1FF] text-[var(--accent)]"><Store size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Informasi Outlet</h3><p className="text-[10.5px] text-slate-400">Ditampilkan pada header dan struk</p></div></div>
          <div className="mt-4 space-y-3.5">
            <div><label className="form-label">Nama Outlet</label><input value={form.outlet_name} onChange={(e) => set('outlet_name', e.target.value)} className="input" /></div>
            <div><label className="form-label">Alamat</label><input value={form.address} onChange={(e) => set('address', e.target.value)} className="input" /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="form-label">No. Telepon</label><input value={form.phone} onChange={(e) => set('phone', e.target.value)} className="input" /></div><div><label className="form-label">Nama Kasir</label><input value={form.cashier_name} onChange={(e) => set('cashier_name', e.target.value)} className="input" /></div></div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-violet-50 text-violet-600"><ReceiptText size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Pajak & Struk</h3><p className="text-[10.5px] text-slate-400">Perhitungan otomatis di halaman kasir</p></div></div>
          <div className="mt-4 space-y-3.5">
            <div><label className="form-label">Tarif Pajak / PPN (%)</label><input type="number" min={0} max={100} value={form.tax_rate} onChange={(e) => set('tax_rate', Number(e.target.value))} className="input" /><p className="mt-1 text-[10.5px] text-slate-400">Dihitung dari subtotal setelah diskon.</p></div>
            <div><label className="form-label">Pesan Kaki Struk</label><textarea rows={3} value={form.receipt_footer} onChange={(e) => set('receipt_footer', e.target.value)} className="input resize-none py-2.5" /></div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-amber-50 text-amber-600"><Palette size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Warna Aksen</h3><p className="text-[10.5px] text-slate-400">Ubah warna utama antarmuka</p></div></div>
          <div className="mt-5 flex flex-wrap gap-3">
            {ACCENTS.map((a) => (
              <button key={a.color} onClick={() => changeAccent(a.color)} className="group flex flex-col items-center gap-2">
                <span className={`flex h-11 w-11 items-center justify-center rounded-[13px] ring-2 ring-offset-2 transition ${form.accent === a.color ? 'ring-[var(--accent)]' : 'ring-transparent group-hover:ring-slate-200'}`} style={{ background: a.color }}>{form.accent === a.color && <CheckCircle2 size={18} className="text-white" />}</span>
                <span className="text-[10px] font-medium text-slate-500">{a.name}</span>
              </button>
            ))}
          </div>
          <button onClick={reset} className="mt-5 flex items-center gap-1.5 rounded-[10px] border border-[#E9EDF4] px-3 py-2 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-50"><RotateCcw size={13} /> Kembalikan ke pengaturan awal</button>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className={`flex h-9 w-9 items-center justify-center rounded-[11px] ${connection === 'online' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{connection === 'online' ? <Wifi size={17} /> : <WifiOff size={17} />}</span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Koneksi & Sinkronisasi</h3><p className="text-[10.5px] text-slate-400">Simulasi kondisi jaringan kasir</p></div></div>

          <div className="mt-4 flex items-center justify-between rounded-[13px] border border-[#E9EDF4] bg-[#FBFCFE] p-3.5">
            <div className="flex items-center gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-[11px] ${connection === 'online' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>{connection === 'online' ? <Cloud size={17} /> : <HardDrive size={17} />}</span>
              <div><div className="text-[12px] font-bold text-[#101C34]">{connection === 'online' ? 'Online' : 'Offline'}</div><div className="text-[10.5px] text-slate-400">{connection === 'online' ? 'Transaksi langsung disinkronkan' : 'Transaksi disimpan di perangkat lokal'}</div></div>
            </div>
            <button onClick={toggleConnection} className={`relative h-6 w-11 rounded-full transition ${connection === 'online' ? 'bg-[var(--accent)]' : 'bg-slate-300'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${connection === 'online' ? 'left-[22px]' : 'left-0.5'}`} /></button>
          </div>

          <div className="mt-4 space-y-2">
            {[
              { icon: HardDrive, label: 'Tersimpan Lokal', desc: 'Dibuat saat kasir sedang offline', cls: 'bg-amber-50 text-amber-600' },
              { icon: RefreshCw, label: 'Menunggu Sinkronisasi', desc: 'Antrean saat koneksi kembali pulih', cls: 'bg-blue-50 text-[var(--accent)]' },
              { icon: CheckCircle2, label: 'Tersinkronisasi', desc: 'Data berhasil tersimpan di server', cls: 'bg-emerald-50 text-emerald-600' },
            ].map((s) => { const Icon = s.icon; return (
              <div key={s.label} className="flex items-center gap-3 rounded-[11px] border border-[#F1F4F8] p-2.5"><span className={`flex h-8 w-8 items-center justify-center rounded-[9px] ${s.cls}`}><Icon size={15} /></span><div><div className="text-[11.5px] font-bold text-[#101C34]">{s.label}</div><div className="text-[10px] text-slate-400">{s.desc}</div></div></div>
            ); })}
          </div>

          <button onClick={() => { if (connection === 'offline') { showToast({ type: 'warning', title: 'Sedang offline', message: 'Aktifkan koneksi Online untuk menyinkronkan.' }); return; } void syncPending(); }} className="btn-ghost mt-4 flex w-full items-center justify-center gap-2 py-2.5 text-[11.5px]"><RefreshCw size={14} /> Sinkronkan Sekarang ({pending} tertunda)</button>
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.42 }} className="mt-4 flex items-center gap-2 rounded-[12px] border border-[#E9EDF4] bg-white px-4 py-3 text-[11px] text-slate-500">
        <Info size={14} className="text-[var(--accent)]" /> Nuvora POS berjalan dalam <b className="mx-1 text-[#101C34]">Mode Demo</b> — seluruh data adalah dummy untuk simulasi antarmuka. Tidak ada pembayaran atau autentikasi sungguhan.
      </motion.div>
    </div>
  );
}
