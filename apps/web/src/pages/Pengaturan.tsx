import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { Store, ReceiptText, Palette, Save, CheckCircle2, Info, Lock, Upload, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { cleanText, formatPhoneID, isValidPhoneID } from '../lib/validation';
import { supabase } from '../lib/api';
import { isProPlan } from '../lib/format';
import { validateLogoFile } from '../lib/logoUpload';
import type { Settings } from '../lib/types';

const ACCENTS = [
  { color: '#2563EB', name: 'Biru Nuvora' },
  { color: '#0E9F6E', name: 'Emerald' },
  { color: '#7C3AED', name: 'Violet' },
  { color: '#EA580C', name: 'Oranye' },
  { color: '#0F766E', name: 'Teal' },
];

export default function Pengaturan() {
  const { settings, saveSettings, showError, access, profile } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const canManageLogo = profile?.role === 'owner';
  const [form, setForm] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');
  const settingsScrollRef = useRef<HTMLDivElement>(null);
  const scrollBeforeFilePicker = useRef<{ document: number; container: number } | null>(null);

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
      const basePatch = {
        outlet_name: outletName, address: form.address.trim(), phone: form.phone.trim() ? formatPhoneID(form.phone) : '',
        cashier_name: cleanText(form.cashier_name) || 'Kasir',
        accent: form.accent,
      };
      const patch = isPro ? {
        ...basePatch,
        receipt_header: form.receipt_header.trim(),
        receipt_footer: form.receipt_footer.trim(),
        receipt_logo_url: form.receipt_logo_url,
        receipt_show_logo: form.receipt_show_logo,
        receipt_show_address: form.receipt_show_address,
        receipt_show_phone: form.receipt_show_phone,
        receipt_show_cashier: form.receipt_show_cashier,
        receipt_show_customer: form.receipt_show_customer,
        receipt_show_footer: form.receipt_show_footer,
        receipt_show_powered_by: form.receipt_show_powered_by,
      } : basePatch;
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

  const storagePath = (url: string) => {
    const marker = '/receipt-logos/';
    const idx = url.indexOf(marker);
    return idx >= 0 ? decodeURIComponent(url.slice(idx + marker.length).split('?')[0]) : '';
  };

  const uploadLogo = async (file: File) => {
    if (!profile) {
      setError('Profil usaha belum siap. [SYS-00] Muat ulang halaman lalu coba lagi.');
      return;
    }
    if (!canManageLogo) {
      setError('Unggah logo struk hanya bisa dilakukan oleh pemilik usaha. Minta pemilik masuk untuk mengunggah logo. [SYS-00]');
      return;
    }
    if (!isPro) {
      setError('Logo usaha adalah Fitur Pro. [PRO-01] Upgrade ke Paket Pro untuk mengunggah logo.');
      return;
    }
    const check = validateLogoFile(file);
    if (!check.ok) {
      setError(`${check.message} [${check.code}]`);
      return;
    }
    setError('');
    setUploadingLogo(true);
    const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const path = `${profile.tenant_id}/receipt-logo-${Date.now()}.${ext}`;
    let uploaded = false;
    try {
      const { error: uploadError } = await supabase.storage.from('receipt-logos').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploaded = true;
      const { data } = supabase.storage.from('receipt-logos').getPublicUrl(path);
      await saveSettings({ receipt_logo_url: data.publicUrl });
      setForm((f) => ({ ...f, receipt_logo_url: data.publicUrl }));
      const oldPath = storagePath(form.receipt_logo_url);
      if (oldPath && oldPath !== path) void supabase.storage.from('receipt-logos').remove([oldPath]);
    } catch (e) {
      if (uploaded) void supabase.storage.from('receipt-logos').remove([path]);
      const raw = e instanceof Error ? e.message.toLowerCase() : '';
      if (raw.includes('row-level security') || raw.includes('permission denied') || raw.includes('42501')) {
        setError('Logo gagal diunggah karena akun atau paket usaha tidak diizinkan. Pastikan Anda masuk sebagai pemilik pada Paket Pro, lalu muat ulang halaman. [SYS-00]');
      } else {
        showError('Gagal mengunggah logo struk', e);
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const removeLogo = async () => {
    if (uploadingLogo) return;
    if (!isPro) {
      setError('Logo usaha adalah Fitur Pro. [PRO-01] Upgrade ke Paket Pro untuk menghapus logo.');
      return;
    }
    setUploadingLogo(true);
    try {
      await saveSettings({ receipt_logo_url: '' });
      setForm((f) => ({ ...f, receipt_logo_url: '' }));
      const oldPath = storagePath(form.receipt_logo_url);
      if (oldPath) void supabase.storage.from('receipt-logos').remove([oldPath]);
    } catch (e) {
      showError('Gagal menghapus logo struk', e);
    } finally {
      setUploadingLogo(false);
    }
  };

  const restorePickerScroll = () => {
    const savedScroll = scrollBeforeFilePicker.current;
    scrollBeforeFilePicker.current = null;
    if (!savedScroll) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedScroll.document, behavior: 'auto' });
      settingsScrollRef.current?.scrollTo({ top: savedScroll.container, behavior: 'auto' });
    });
  };

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    restorePickerScroll();
    if (file) void uploadLogo(file);
  };

  return (
    <div ref={settingsScrollRef} className="scroll-thin min-h-0 h-full overscroll-contain overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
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
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F6] pb-4"><span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-violet-50 text-violet-600"><ReceiptText size={17} /></span><div><h3 className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#101C34]">Struk {!isPro && <Lock size={12} className="text-amber-600" />}</h3><p className="text-[10.5px] text-slate-400">{isPro ? 'Atur logo, teks header, kaki, dan bagian struk' : 'Struk standar dengan watermark Nuvora'}</p></div></div>
          {!isPro && (
            <div className="mt-4 flex items-start gap-2 rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">
              <Lock size={14} className="mt-0.5 shrink-0" />
              <p><b>Fitur Pro:</b> logo usaha dan custom struk (header, footer, pilihan bagian) hanya tersedia di Paket Pro. Paket Gratis memakai struk standar dengan watermark Nuvora.</p>
            </div>
          )}
          <div className={`mt-4 space-y-3.5 ${isPro ? '' : 'pointer-events-none opacity-55'}`} aria-disabled={!isPro}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="form-label">Logo Usaha</div>
                {!isPro && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"><Lock size={10} /> Fitur Pro</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                {form.receipt_logo_url ? (
                  <img src={form.receipt_logo_url} alt="Pratinjau logo usaha" className="h-14 w-14 rounded-lg bg-white object-contain ring-1 ring-slate-200" />
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-white text-[10px] text-slate-400 ring-1 ring-slate-200">Belum ada</span>
                )}
                {isPro && canManageLogo ? (
                  <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11.5px] font-semibold text-slate-700 transition hover:border-violet-300 ${uploadingLogo ? 'opacity-60' : ''}`}>
                    <Upload size={14} /> {uploadingLogo ? 'Mengunggah…' : form.receipt_logo_url ? 'Ganti Logo' : 'Unggah Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      tabIndex={-1}
                      className="fixed left-0 top-0 h-px w-px opacity-0"
                      disabled={uploadingLogo}
                      onClick={() => {
                        scrollBeforeFilePicker.current = { document: window.scrollY, container: settingsScrollRef.current?.scrollTop ?? 0 };
                        window.addEventListener('focus', restorePickerScroll, { once: true });
                      }}
                      onChange={handleLogoFileChange}
                    />
                  </label>
                ) : !isPro ? (
                  <div className="min-w-0 flex-1 rounded-xl border border-dashed border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-snug text-amber-800">
                    <b>Fitur Pro.</b> Upgrade ke Paket Pro untuk mengunggah logo usaha PNG, JPG, atau WebP maksimal 2 MB agar tampil di struk.
                  </div>
                ) : (
                  <div className="min-w-0 flex-1 rounded-xl border border-dashed border-slate-200 bg-white px-3 py-2 text-[11px] leading-snug text-slate-600">
                    Unggah atau hapus logo hanya dapat dilakukan oleh pemilik usaha.
                  </div>
                )}
                {isPro && canManageLogo && form.receipt_logo_url && (
                  <button type="button" onClick={() => void removeLogo()} disabled={uploadingLogo} className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"><X size={14} /> Hapus</button>
                )}
                <p className="w-full text-[10px] text-slate-400">PNG, JPG, atau WebP maksimal 2 MB. Pratinjau di atas dan tampil di bagian atas struk.</p>
              </div>
            </div>
            <div><label className="form-label" htmlFor="receipt-header">Header Struk</label><input id="receipt-header" name="receipt_header" type="text" disabled={!isPro} placeholder="Contoh: Terima kasih telah berbelanja" value={form.receipt_header} onChange={(e) => set('receipt_header', e.target.value)} maxLength={160} className="input" /><p className="mt-1 text-[10px] text-slate-400">Teks kecil di bagian paling atas struk (opsional, maks. 160 karakter).</p></div>
            <div><label className="form-label" htmlFor="receipt-footer">Pesan Kaki Struk</label><textarea id="receipt-footer" name="receipt_footer" disabled={!isPro} rows={2} maxLength={300} autoCapitalize="sentences" value={form.receipt_footer} onChange={(e) => set('receipt_footer', e.target.value)} className="input resize-none py-2.5" /></div>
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
                    disabled={!isPro}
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
