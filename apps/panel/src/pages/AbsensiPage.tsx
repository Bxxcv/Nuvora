import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Plus, Search, X } from 'lucide-react';
import supabase from '../lib/supabase';
import { apiFetch } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import type { AppError } from '../types/merchant';

interface ScheduleRow {
  id: string;
  employee_id: string;
  work_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string;
}

interface EventRow {
  schedule_id: string;
  event_type: 'check_in' | 'check_out';
  occurred_at: string;
}

interface RecapRow extends ScheduleRow {
  employee_name: string;
  checkIn: string | null;
  checkOut: string | null;
  state: 'dibatalkan' | 'selesai' | 'berjalan' | 'belum';
}

const PERIODS = [{ key: 7, label: '7 Hari' }, { key: 14, label: '14 Hari' }, { key: 30, label: '30 Hari' }];

function wibDate(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 3600 * 1000 - offsetDays * 86400000).toISOString().slice(0, 10);
}

function wibTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
}

export default function AbsensiPage() {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [days, setDays] = useState(7);
  const [search, setSearch] = useState('');
  const [employees, setEmployees] = useState<{ id: string; nama: string }[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleRow | null>(null);
  const [form, setForm] = useState({ employeeId: '', date: '', start: '08:00', end: '17:00', notes: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ScheduleRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const start = wibDate(days - 1);
    const [schRes, evRes, empRes] = await Promise.all([
      supabase
        .from('attendance_schedules')
        .select('id,employee_id,work_date,start_time,end_time,status,notes')
        .gte('work_date', start)
        .order('work_date', { ascending: false })
        .limit(300),
      supabase
        .from('attendance_events')
        .select('schedule_id,event_type,occurred_at')
        .gte('occurred_at', `${start}T00:00:00+07:00`)
        .limit(600),
      apiFetch<{ employees: { id: string; nama: string }[] }>('/api/v2/panel/employees').catch(() => ({ employees: [] })),
    ]);
    if (schRes.error || evRes.error) {
      setError({
        code: 'SYNC-03',
        title: 'Gagal Memuat Absensi',
        message: 'Data kehadiran tim tidak bisa dibaca dari server.',
        action: 'Klik Coba Lagi untuk memuat ulang.',
      });
    } else {
      setError(null);
      setSchedules((schRes.data || []) as ScheduleRow[]);
      setEvents((evRes.data || []) as EventRow[]);
      const map: Record<string, string> = {};
      for (const e of empRes.employees || []) map[e.id] = e.nama || 'Karyawan';
      setNames(map);
      const empRpc = await supabase.rpc('absensi_karyawan_list');
      setEmployees(((empRpc.data as { id: string; nama: string }[]) || []));
    }
    setLoading(false);
  }, [days]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const recap = useMemo<RecapRow[]>(() => {
    const bySchedule = new Map<string, { in?: string; out?: string }>();
    for (const e of events) {
      const entry = bySchedule.get(e.schedule_id) || {};
      if (e.event_type === 'check_in') entry.in = e.occurred_at;
      else entry.out = e.occurred_at;
      bySchedule.set(e.schedule_id, entry);
    }
    return schedules.map((s) => {
      const ev = bySchedule.get(s.id) || {};
      const state: RecapRow['state'] = s.status === 'dibatalkan' ? 'dibatalkan' : ev.out ? 'selesai' : ev.in ? 'berjalan' : 'belum';
      return { ...s, employee_name: names[s.employee_id] || 'Karyawan', checkIn: ev.in || null, checkOut: ev.out || null, state };
    });
  }, [schedules, events, names]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? recap.filter((r) => r.employee_name.toLowerCase().includes(q)) : recap;
  }, [recap, search]);

  const summary = useMemo(() => ({
    total: filtered.length,
    selesai: filtered.filter((r) => r.state === 'selesai').length,
    berjalan: filtered.filter((r) => r.state === 'berjalan').length,
    belum: filtered.filter((r) => r.state === 'belum').length,
  }), [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm({ employeeId: employees[0]?.id || '', date: wibDate(0), start: '08:00', end: '17:00', notes: '' });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (r: ScheduleRow) => {
    setEditing(r);
    setForm({ employeeId: r.employee_id, date: r.work_date, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5), notes: r.notes });
    setFormError(null);
    setFormOpen(true);
  };

  const save = async () => {
    if (saving) return;
    if (!form.employeeId) return setFormError('Pilih karyawan terlebih dahulu.');
    if (!form.date) return setFormError('Tanggal shift wajib diisi. Pilih tanggal lalu simpan kembali.');
    if (!form.start || !form.end) return setFormError('Jam mulai dan jam selesai wajib diisi. Lengkapi jam shift lalu simpan kembali.');
    if (form.end <= form.start) return setFormError('Jam selesai harus setelah jam mulai. Perbaiki jam shift lalu simpan kembali.');
    setSaving(true);
    setFormError(null);
    const { error: rpcError } = await supabase.rpc('absensi_jadwal_simpan', {
      p_employee_id: form.employeeId,
      p_work_date: form.date,
      p_start_time: `${form.start}:00`,
      p_end_time: `${form.end}:00`,
      p_notes: form.notes,
      p_schedule_id: editing?.id ?? null,
    });
    setSaving(false);
    if (rpcError) {
      setFormError(rpcError.message);
      return;
    }
    setFormOpen(false);
    setSuccess(editing ? 'Jadwal shift diperbarui.' : 'Jadwal shift dibuat.');
    await load();
  };

  const confirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    const { error: rpcError } = await supabase.rpc('absensi_jadwal_batal', { p_schedule_id: cancelTarget.id });
    setCancelling(false);
    setCancelTarget(null);
    if (rpcError) {
      setError({ code: 'SYS-00', title: 'Gagal Membatalkan Jadwal', message: rpcError.message, action: 'Coba lagi atau hubungi pemilik.' });
      return;
    }
    setSuccess('Jadwal dibatalkan. Histori tetap tersimpan.');
    await load();
  };

  const stateStyle: Record<RecapRow['state'], { label: string; cls: string }> = {
    selesai: { label: 'Selesai', cls: 'bg-emerald-50 text-emerald-700' },
    berjalan: { label: 'Berjalan', cls: 'bg-blue-50 text-blue-700' },
    belum: { label: 'Belum Check-in', cls: 'bg-amber-50 text-amber-700' },
    dibatalkan: { label: 'Dibatalkan', cls: 'bg-slate-100 text-slate-500' },
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Absensi Tim</h1>
          <p className="mt-1 text-sm text-[#526082]">Jadwal shift dan kehadiran karyawan dari aplikasi Ruang Karyawan.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 transition hover:bg-[#0032CC] cursor-pointer">
          <Plus className="h-4 w-4" /> Buat Jadwal
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}
      {success && (
        <div className="mt-4">
          <SuccessBanner title="Berhasil" message={success} nextLabel="Tutup" onNext={() => setSuccess(null)} onDismiss={() => setSuccess(null)} />
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total Jadwal', value: summary.total, tone: 'text-[#0B1536]' },
          { label: 'Selesai', value: summary.selesai, tone: 'text-emerald-700' },
          { label: 'Berjalan', value: summary.berjalan, tone: 'text-blue-700' },
          { label: 'Belum Check-in', value: summary.belum, tone: 'text-amber-600' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">{card.label}</div>
            <div className={`mt-1 font-display text-2xl font-extrabold ${card.tone}`}>{loading ? '…' : card.value}</div>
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
              spellCheck={false}
              aria-label="Cari nama karyawan di jadwal"
              maxLength={80}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama karyawan…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#0B1536] transition-all focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12"
            />
          </div>
          <div className="flex gap-1.5">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setDays(p.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${days === p.key ? 'bg-[#013EFB] text-white' : 'bg-[#F3F7FF] text-[#526082] hover:text-[#0B1536]'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Memuat data absensi…</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <CalendarCheck className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">Belum ada jadwal shift</p>
              <p className="text-xs text-slate-400">Jadwal dibuat oleh team leader/supervisor di aplikasi Ruang Karyawan.</p>
            </div>
          ) : (
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Tanggal</th>
                  <th className="py-2 pr-3 font-semibold">Karyawan</th>
                  <th className="py-2 pr-3 font-semibold">Shift</th>
                  <th className="py-2 pr-3 font-semibold">Masuk</th>
                  <th className="py-2 pr-3 font-semibold">Keluar</th>
                  <th className="py-2 pr-3 text-right font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((r) => {
                  const meta = stateStyle[r.state];
                  return (
                    <tr key={r.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-2.5 pr-3 font-semibold text-[#0B1536]">{r.work_date}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{r.employee_name}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{r.start_time.slice(0, 5)} - {r.end_time.slice(0, 5)}</td>
                      <td className="py-2.5 pr-3 font-mono text-[13px]">{r.checkIn ? wibTime(r.checkIn) : '-'}</td>
                      <td className="py-2.5 pr-3 font-mono text-[13px]">{r.checkOut ? wibTime(r.checkOut) : '-'}</td>
                      <td className="py-2.5 pr-3 text-right">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}>{meta.label}</span>
                      </td>
                      <td className="py-2.5 text-right">
                        {r.status === 'aktif' && (
                          <>
                            <button type="button" onClick={() => openEdit(r)} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#013EFB] transition hover:bg-blue-50 cursor-pointer">
                              Ubah
                            </button>
                            <button type="button" onClick={() => setCancelTarget(r)} className="ml-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer">
                              Batal
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup form" onClick={() => setFormOpen(false)} className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-md rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B1536]">{editing ? 'Ubah Jadwal' : 'Buat Jadwal Shift'}</h2>
                <p className="mt-0.5 text-xs text-[#526082]">Jadwal tampil di aplikasi Ruang Karyawan.</p>
              </div>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && <div id="schedule-form-error" role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{formError}</div>}

            <form
              id="schedule-form"
              noValidate
              onSubmit={(e) => { e.preventDefault(); void save(); }}
              className="mt-4 space-y-3"
            >
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                Karyawan
                <select
                  name="employee_id"
                  required
                  value={form.employeeId}
                  onChange={(e) => { setForm((f) => ({ ...f, employeeId: e.target.value })); setFormError(null); }}
                  aria-invalid={Boolean(formError)}
                  aria-describedby={formError ? 'schedule-form-error' : undefined}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none"
                >
                  <option value="">Pilih karyawan</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.nama}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Tanggal
                  <input name="work_date" type="date" required value={form.date} onChange={(e) => { setForm((f) => ({ ...f, date: e.target.value })); setFormError(null); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-2 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Mulai
                  <input name="start_time" type="time" required value={form.start} onChange={(e) => { setForm((f) => ({ ...f, start: e.target.value })); setFormError(null); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-2 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                  Selesai
                  <input name="end_time" type="time" required value={form.end} onChange={(e) => { setForm((f) => ({ ...f, end: e.target.value })); setFormError(null); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-2 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
                </label>
              </div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                Catatan (opsional)
                <textarea name="notes" autoComplete="off" enterKeyHint="done" rows={2} value={form.notes} onChange={(e) => { setForm((f) => ({ ...f, notes: e.target.value })); setFormError(null); }} maxLength={500} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none" />
              </label>
            </form>

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
                Batal
              </button>
              <button type="submit" form="schedule-form" disabled={saving} className="flex-1 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0032CC] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Buat Jadwal'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan jadwal ini?"
        description={`Jadwal ${cancelTarget ? names[cancelTarget.employee_id] || 'karyawan' : ''} tanggal ${cancelTarget?.work_date || ''} akan dibatalkan. Histori tetap tersimpan.`}
        confirmLabel="Ya, Batalkan"
        tone="danger"
        loading={cancelling}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
