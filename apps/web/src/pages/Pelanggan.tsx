import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Pencil, Trash2, Users, Crown, Star, AlertTriangle } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { angka, rupiah } from '../lib/format';
import { cleanText, formatPhoneID, isValidEmail, isValidPhoneID, normalizeEmail } from '../lib/validation';
import type { Customer } from '../lib/types';
import Modal from '../components/Modal';

type Form = { name: string; phone: string; email: string; tier: string };
const empty: Form = { name: '', phone: '', email: '', tier: 'Reguler' };

export default function Pelanggan() {
  const { customers, profile, refresh, showToast, showError } = usePos();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const filtered = useMemo(() => customers.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search)
  ), [customers, search]);

  const openAdd = () => { setEditing(null); setForm(empty); setErrors({}); setOpen(true); };
  const openEdit = (c: Customer) => { setEditing(c); setForm({ name: c.name, phone: c.phone || '', email: c.email || '', tier: c.tier || 'Reguler' }); setErrors({}); setOpen(true); };

  const submit = async () => {
    if (saving) return;
    const e: Record<string, string> = {};
    const name = cleanText(form.name);
    const phone = form.phone.trim();
    const email = normalizeEmail(form.email);
    if (!name) e.name = 'Nama pelanggan wajib diisi. Isi kolom Nama Lengkap lalu simpan.';
    else if (name.length > 80) e.name = 'Nama pelanggan maksimal 80 karakter. Pendekkan nama lalu simpan.';
    if (phone && !isValidPhoneID(phone)) e.phone = 'Nomor telepon harus 8–15 digit angka (boleh diawali 08 atau +62). Periksa kembali nomor tersebut.';
    if (email && !isValidEmail(email)) e.email = 'Format email belum valid. Gunakan format nama@domain.com atau kosongkan kolom Email.';
    if (!['Reguler', 'Silver', 'Gold'].includes(form.tier)) e.tier = 'Pilih tier keanggotaan yang tersedia.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      if (!profile) throw new Error('TENANT_TIDAK_DITEMUKAN');
      const payload = { name, phone, email, tier: form.tier };
      const { error: saveError } = editing
        ? await supabase.from('customers').update(payload).eq('id', editing.id)
        : await supabase.from('customers').insert({ ...payload, tenant_id: profile.tenant_id });
      if (saveError) throw saveError;
      await refresh(true); setOpen(false);
      showToast({ type: 'success', title: editing ? 'Pelanggan diperbarui' : 'Pelanggan ditambahkan', message: `${payload.name} berhasil disimpan.` });
    } catch (err) { showError('Gagal menyimpan pelanggan', err); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    try {
      const { error: deleteError } = await supabase.from('customers').delete().eq('id', deleteTarget.id);
      if (deleteError) throw deleteError;
      await refresh(true); showToast({ type: 'success', title: 'Pelanggan dihapus', message: `${deleteTarget.name} dihapus dari daftar.` }); setDeleteTarget(null);
    }
    catch (err) { showError('Gagal menghapus pelanggan', err); }
  };

  const set = (k: keyof Form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((prev) => (prev[k] ? { ...prev, [k]: '' } : prev));
  };
  const totalPoin = customers.reduce((s, c) => s + (c.points || 0), 0);

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-4 lg:p-6 xl:p-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#101C34]">Data Pelanggan</h2><p className="mt-0.5 text-[11.5px] text-slate-400">Kelola pelanggan tetap dan program loyalitas outlet</p></div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px]"><Plus size={15} /> Tambah Pelanggan</button>
      </motion.div>

      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total Pelanggan', value: angka(customers.length), icon: Users, tint: 'bg-blue-50 text-[var(--accent)]' },
          { label: 'Member Silver', value: angka(customers.filter((c) => c.tier === 'Silver').length), icon: Star, tint: 'bg-slate-100 text-slate-600' },
          { label: 'Member Gold', value: angka(customers.filter((c) => c.tier === 'Gold').length), icon: Crown, tint: 'bg-amber-50 text-amber-600' },
          { label: 'Total Poin', value: angka(totalPoin), icon: Star, tint: 'bg-violet-50 text-violet-600' },
        ].map((c, i) => { const Icon = c.icon; return (
          <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="card flex items-center gap-3.5 p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${c.tint}`}><Icon size={20} /></div>
            <div><div className="text-[11px] font-medium text-slate-500">{c.label}</div><div className="num mt-0.5 text-[19px] font-extrabold tracking-[-0.03em] text-[#101C34]">{c.value}</div></div>
          </motion.div>
        ); })}
      </div>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF1F6] px-5 py-3.5">
          <div><h3 className="text-[14px] font-bold text-[#101C34]">Daftar Pelanggan</h3><p className="mt-0.5 text-[11px] text-slate-400">{filtered.length} pelanggan ditampilkan</p></div>
          <div className="relative ml-auto w-[250px] max-w-full"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" inputMode="search" enterKeyHint="search" autoComplete="off" aria-label="Cari pelanggan" maxLength={80} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama / telepon…" className="input input-prefix h-9 text-[12px]" /></div>
        </div>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[800px] text-left">
            <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3">Pelanggan</th><th className="px-3 py-3">Kontak</th><th className="px-3 py-3">Tier</th><th className="px-3 py-3">Poin</th><th className="px-3 py-3">Total Belanja</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-[#F1F4F8]">
              {filtered.map((c, i) => (
                <motion.tr key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }} className="transition hover:bg-[#FBFCFE]">
                  <td className="px-5 py-3"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#0C1B36] text-[11px] font-bold text-white">{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div><div><div className="text-[12px] font-bold text-[#101C34]">{c.name}</div><div className="text-[10px] text-slate-400">Bergabung {c.joined_at ? new Date(c.joined_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : '-'}</div></div></div></td>
                  <td className="px-3 py-3"><div className="text-[11.5px] text-slate-600">{c.phone || '-'}</div><div className="text-[10px] text-slate-400">{c.email || '-'}</div></td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ${c.tier === 'Gold' ? 'bg-amber-50 text-amber-700' : c.tier === 'Silver' ? 'bg-slate-100 text-slate-600' : 'bg-[#EAF1FF] text-[var(--accent)]'}`}>{c.tier}</span></td>
                  <td className="num px-3 py-3 text-[11.5px] font-bold text-[#101C34]">{angka(c.points || 0)}</td>
                  <td className="num px-3 py-3 text-[11.5px] font-semibold text-slate-600">{rupiah(c.total_spent || 0)}</td>
                  <td className="px-5 py-3 text-right"><div className="inline-flex gap-1.5"><button type="button" aria-label={`Edit ${c.name}`} title="Edit pelanggan" onClick={() => openEdit(c)} className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#E9EDF4] text-slate-500 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"><Pencil size={12.5} /></button><button type="button" aria-label={`Hapus ${c.name}`} title="Hapus pelanggan" onClick={() => setDeleteTarget(c)} className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#E9EDF4] text-slate-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"><Trash2 size={12.5} /></button></div></td>
                </motion.tr>
              ))}
              {!filtered.length && <tr><td colSpan={6} className="py-14 text-center text-[12px] text-slate-400">{customers.length ? 'Tidak ada pelanggan yang cocok.' : 'Belum ada pelanggan. Tekan Tambah Pelanggan untuk mulai.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Pelanggan' : 'Tambah Pelanggan'} subtitle="Data pelanggan untuk keperluan struk & loyalitas" width={460} footer={<div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="btn-ghost px-4">Batal</button><button type="submit" form="customer-form" disabled={saving} className="btn-primary px-4 disabled:opacity-60">{saving ? 'Menyimpan…' : 'Simpan'}</button></div>}>
        <form id="customer-form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-4">
          <div><label className="form-label" htmlFor="customer-name">Nama Lengkap <span className="text-red-500">*</span></label><input id="customer-name" name="name" type="text" required autoComplete="name" autoCapitalize="words" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Contoh: Budi Santoso" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'customer-name-error' : undefined} className={`input ${errors.name ? 'border-red-300' : ''}`} />{errors.name && <p id="customer-name-error" role="alert" className="form-error">{errors.name}</p>}</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label className="form-label" htmlFor="customer-phone">No. Telepon</label><input id="customer-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={formatPhoneID(form.phone)} onChange={(e) => set('phone', formatPhoneID(e.target.value))} maxLength={19} placeholder="0812-xxxx-xxxx" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'customer-phone-error' : undefined} className={`input ${errors.phone ? 'border-red-300' : ''}`} />{errors.phone && <p id="customer-phone-error" role="alert" className="form-error">{errors.phone}</p>}</div><div><label className="form-label" htmlFor="customer-email">Email</label><input id="customer-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={254} placeholder="nama@email.com" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'customer-email-error' : undefined} className={`input ${errors.email ? 'border-red-300' : ''}`} />{errors.email && <p id="customer-email-error" role="alert" className="form-error">{errors.email}</p>}</div></div>
          <div><label className="form-label" htmlFor="customer-tier">Tier Keanggotaan</label><div className="relative"><select id="customer-tier" name="tier" value={form.tier} onChange={(e) => set('tier', e.target.value)} className="input appearance-none pr-8"><option>Reguler</option><option>Silver</option><option>Gold</option></select></div>{errors.tier && <p role="alert" className="form-error">{errors.tier}</p>}</div>
        </form>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus Pelanggan?" width={400} footer={<div className="flex justify-end gap-2"><button onClick={() => setDeleteTarget(null)} className="btn-ghost px-4">Batal</button><button onClick={remove} className="rounded-[10px] bg-red-600 px-4 py-2.5 text-[12px] font-bold text-white hover:bg-red-700">Ya, Hapus</button></div>}>
        <div className="flex gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-red-50 text-red-600"><AlertTriangle size={19} /></span><p className="text-[12.5px] leading-relaxed text-slate-600">Data <b className="text-[#101C34]">{deleteTarget?.name}</b> akan dihapus permanen dari daftar pelanggan. Riwayat transaksi lama tidak berubah.</p></div>
      </Modal>
    </div>
  );
}
