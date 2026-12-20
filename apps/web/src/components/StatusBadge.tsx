import { CheckCircle2, Clock, HardDrive, RefreshCw } from 'lucide-react';

export default function StatusBadge({ status, compact = false }: { status: string; compact?: boolean }) {
  const map: Record<string, { cls: string; icon: typeof CheckCircle2; label: string }> = {
    'Tersimpan Lokal': { cls: 'bg-amber-50 text-amber-700 border-amber-100', icon: HardDrive, label: 'Tersimpan Lokal' },
    'Menunggu Sinkronisasi': { cls: 'bg-blue-50 text-blue-700 border-blue-100', icon: RefreshCw, label: 'Menunggu Sinkronisasi' },
    'Menunggu Verifikasi QRIS': { cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock, label: 'Menunggu Verifikasi QRIS' },
    'Tersinkronisasi': { cls: 'bg-emerald-50 text-emerald-700 border-emerald-100', icon: CheckCircle2, label: 'Tersinkronisasi' },
  };
  const s = map[status] || map['Tersinkronisasi'];
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-semibold ${s.cls}`}>
      <Icon size={11.5} className={status === 'Menunggu Sinkronisasi' ? 'animate-spin' : ''} />
      {compact ? s.label.split(' ')[0] : s.label}
    </span>
  );
}
