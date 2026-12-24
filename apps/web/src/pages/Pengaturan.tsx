import { useState } from 'react';
import { motion } from 'framer-motion';
import { Store, ReceiptText, Palette, Save, CheckCircle2, Info } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { cleanText, formatPhoneID, isValidPhoneID } from '../lib/validation';
import type { Settings } from '../lib/types';

const ACCENTS = [
  { color: '#2563EB', name: 'Biru Nuvora' },
  { color: '#0E9F6E', name: 'Emerald' },
  { color: '#7C3AED', name: 'Violet' },
  { color: '#EA580C', name: 'Oranye' },
  { color: '#0F766E', name: 'Teal' },
];

export default function Pengaturan() {
  const { settings, saveSettings, showError } = usePos();
  const [form, setForm] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof Settings, v: string | number | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (saving) return;
    const outletName = cleanText(form.outlet_name);
    if (!outletName) { setError('Nama outlet wajib diisi agar tampil di struk. Isi kolom Nama Outlet lalu simpan kembali.'); return; }
    if (outletName.length > 120) { setError('Nama outlet maksimal 120 karakter. Pendekkan nama lalu simpan kembali.'); return; }
    if (form.address.trim().length > 200) { setError('Alamat maksimal 200 karakter. Pendekkan alamat lalu simpan kembali.'); return; }
    if (form.phone.trim() && !isValidPhoneID(form.phone)) { setError('Nomor telepon harus 8–15 digit angka (boleh diawali 08 atau +62). Periksa kembali nomor lalu simpan.'); return; }
    if (form.cashier_name.trim().length > 60) { setError('Nama kasir maksimal 60 karakter. Pendekkan nama lalu simpan kembali.'); return; }
    if (form.receipt_header.trim().length > 160) { setError('Header struk maksimal 160 karakter. Pendekkan teks lalu simpan kembali.'); return; }
    if (form.receipt_footer.trim().length > 300) { setError('Pesan kaki struk maksimal 300 karakter. Pendekkan teks lalu simpan kembali.'); return; }
    if (saving) return;
    setError(''); setSaving(true);
    try {
      const patch = {
        outlet_name: outletName, address: form.address.trim(), phone: form.phone.trim() ? formatPhoneID(form.phone) : '',
        cashier_name: cleanText(form.cashier_name) || 'Kasir',
        receipt_header: form.receipt_header.trim(),
        receipt_footer: form.receipt_footer.trim(),
        receipt_show_logo: form.receipt_show_logo,
        receipt_show_address: form.receipt_show_address,
        receipt_show_phone: form.receipt_show_phone,
        receipt_show_cashier: form.receipt_show_cashier,
        receipt_show_customer: form.receipt_show_customer,
        receipt_show_footer: form.receipt_show_footer,
        receipt_show_powered_by: form.receipt_show_powered_by,
        accent: form.accent,
      };
      await saveSettings(patch);
      setForm((f) => ({ ...f, ...patch }));
    } catch (e) { showError('Gagal menyimpan pengaturan', e); }
    finally { setSaving(false); }
  };

  const changeAccent = async (color: string) => {
    const previous = form.accent;
    set('accent', color);
    try { await saveSettings({ accent: color }); }
    catch (e) { set('accent', previous); showError('Gagal menyimpan warna aksen', e); }
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Pengaturan Aplikasi</h2><p className="mt-0.5 text-[11.5px] text-slate-400">Sesuaikan informasi outlet, struk, dan warna tampilan</p></div>
        <button type="submit" form="settings-form" disabled={saving} className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px] disabled:opacity-60"><Save size={15} /> {saving ? 'Menyimpan…' : 'Simpan Perubahan'}</button>
      </motion.div>

      {error && <motion.div role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex items-center gap-2 rounded-[12px] border border-red-100 bg-red-50 px-4 py-2.5 text-[11.5px] font-semibold text-red-600"><Info size={14} className="shrink-0" /> {error}</motion.div>}

      <form id="settings-form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#EAF1FF] text-[var(--accent)]"><Store size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Informasi Outlet</h3><p className="text-[10.5px] text-slate-400">Ditampilkan pada header dan struk</p></div></div>
          <div className="mt-4 space-y-3.5">
            <div><label className="form-label" htmlFor="outlet-name">Nama Outlet</label><input id="outlet-name" name="outlet_name" type="text" required autoComplete="organization" autoCapitalize="words" placeholder="Contoh: Warung Bu Sari" value={form.outlet_name} onChange={(e) => set('outlet_name', e.target.value)} maxLength={120} aria-invalid={Boolean(error && error.startsWith('Nama outlet'))} className="input" /></div>
            <div><label className="form-label" htmlFor="outlet-address">Alamat</label><input id="outlet-address" name="address" type="text" autoComplete="street-address" placeholder="Contoh: Jl. Merdeka No. 10" value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={200} className="input" /></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label className="form-label" htmlFor="outlet-phone">No. Telepon</label><input id="outlet-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812-xxxx-xxxx" value={formatPhoneID(form.phone)} onChange={(e) => set('phone', formatPhoneID(e.target.value))} maxLength={19} aria-invalid={Boolean(error && error.startsWith('Nomor telepon'))} aria-describedby="outlet-phone-help" className="input" /><p id="outlet-phone-help" className="mt-1 text-[10px] text-slate-400">8–15 digit angka (boleh diawali 08 atau +62).</p></div><div><label className="form-label" htmlFor="cashier-name">Nama Kasir</label><input id="cashier-name" name="cashier_name" type="text" autoComplete="name" autoCapitalize="words" placeholder="Contoh: Sari" value={form.cashier_name} onChange={(e) => set('cashier_name', e.target.value)} maxLength={60} className="input" /></div></div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-violet-50 text-violet-600"><ReceiptText size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Struk</h3><p className="text-[10.5px] text-slate-400">Atur teks header, kaki, dan bagian struk yang ditampilkan</p></div></div>
          <div className="mt-4 space-y-3.5">
            <div><label className="form-label" htmlFor="receipt-header">Header Struk</label><input id="receipt-header" name="receipt_header" type="text" placeholder="Contoh: Terima kasih telah berbelanja" value={form.receipt_header} onChange={(e) => set('receipt_header', e.target.value)} maxLength={160} className="input" /><p className="mt-1 text-[10px] text-slate-400">Teks kecil di bagian paling atas struk (opsional, maks. 160 karakter).</p></div>
            <div><label className="form-label" htmlFor="receipt-footer">Pesan Kaki Struk</label><textarea id="receipt-footer" name="receipt_footer" rows={2} maxLength={300} autoCapitalize="sentences" value={form.receipt_footer} onChange={(e) => set('receipt_footer', e.target.value)} className="input resize-none py-2.5" /></div>
            <div>
              <div className="form-label">Tampilkan di Struk</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {([
                  ['receipt_show_logo', 'Logo usaha'],
                  ['receipt_show_address', 'Alamat outlet'],
                  ['receipt_show_phone', 'Nomor telepon'],
                  ['receipt_show_cashier', 'Nama kasir'],
                  ['receipt_show_customer', 'Nama pelanggan'],
                  ['receipt_show_footer', 'Pesan kaki struk'],
                  ['receipt_show_powered_by', 'Powered by Nuvora POS'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={form[key]}
                    onClick={() => set(key, !form[key])}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-left transition hover:border-violet-200 hover:bg-violet-50/40"
                  >
                    <span className="text-[11.5px] font-semibold text-slate-700">{label}</span>
                    <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${form[key] ? 'bg-violet-600' : 'bg-slate-300'}`}>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${form[key] ? 'left-[18px]' : 'left-0.5'}`} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="card p-5 xl:col-span-2">
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-amber-50 text-amber-600"><Palette size={17} /></span><div><h3 className="text-[13.5px] font-bold text-[#101C34]">Warna Aksen</h3><p className="text-[10.5px] text-slate-400">Klik warna untuk langsung menyimpan dan menerapkan ke antarmuka</p></div></div>
          <div className="mt-5 flex flex-wrap gap-3">
            {ACCENTS.map((a) => (
              <button key={a.color} type="button" onClick={() => void changeAccent(a.color)} aria-label={`Pilih warna ${a.name}`} aria-pressed={form.accent === a.color} className="group flex flex-col items-center gap-2">
                <span className={`flex h-11 w-11 items-center justify-center rounded-[13px] ring-2 ring-offset-2 transition ${form.accent === a.color ? 'ring-[var(--accent)]' : 'ring-transparent group-hover:ring-slate-200'}`} style={{ background: a.color }}>{form.accent === a.color && <CheckCircle2 size={18} className="text-white" />}</span>
                <span className="text-[10px] font-medium text-slate-500">{a.name}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </form>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.42 }} className="mt-4 flex items-center gap-2 rounded-[12px] border border-[#E9EDF4] bg-white px-4 py-3 text-[11px] text-slate-500">
        <Info size={14} className="text-[var(--accent)]" /> Nuvora POS — pengaturan dan data tersimpan di server untuk usaha Anda.
      </motion.div>
    </div>
  );
}
