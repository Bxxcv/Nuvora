import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Search } from 'lucide-react';
import supabase from '../lib/supabase';
import { apiFetch } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';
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

  const stateStyle: Record<RecapRow['state'], { label: string; cls: string }> = {
    selesai: { label: 'Selesai', cls: 'bg-emerald-50 text-emerald-700' },
    berjalan: { label: 'Berjalan', cls: 'bg-blue-50 text-blue-700' },
    belum: { label: 'Belum Check-in', cls: 'bg-amber-50 text-amber-700' },
    dibatalkan: { label: 'Dibatalkan', cls: 'bg-slate-100 text-slate-500' },
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Absensi Tim</h1>
        <p className="mt-1 text-sm text-[#526082]">Jadwal shift dan kehadiran karyawan dari aplikasi Ruang Karyawan.</p>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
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
                  <th className="py-2 text-right font-semibold">Status</th>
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
                      <td className="py-2.5 text-right">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}>{meta.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
