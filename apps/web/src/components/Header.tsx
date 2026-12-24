import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, MessageCircle, Search, Store, UserCheck, Wifi, WifiOff } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { NuvoraMascotAvatar } from './NuvoraLogo';

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const navigate = useNavigate();
  const { settings, connection, profile, session, signOut } = usePos();
  const [now, setNow] = useState(() => new Date());
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const wibParts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(now).map((part) => [part.type, part.value])
  );
  const dayNames: Record<string, string> = { Sun: 'Min', Mon: 'Sen', Tue: 'Sel', Wed: 'Rab', Thu: 'Kam', Fri: 'Jum', Sat: 'Sab' };
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const formattedDate = `${dayNames[wibParts.weekday] || ''}, ${wibParts.day} ${monthNames[Number(wibParts.month) - 1] || ''} ${wibParts.year}`;
  const formattedTime = `${wibParts.hour}:${wibParts.minute}`;
  const displayName = settings.cashier_name || session?.user.email?.split('@')[0] || 'Pengguna';
  const roleLabel = profile?.role === 'owner' ? 'Pemilik' : 'Karyawan';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          aria-label="Buka navigasi"
          onClick={onMenuClick}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 xl:hidden"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>

        <form
          onSubmit={(e) => { e.preventDefault(); const q = query.trim(); navigate(q ? `/produk?q=${encodeURIComponent(q)}` : '/produk'); }}
          className="relative min-w-0 flex-1 sm:max-w-md"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari produk atau SKU…"
            aria-label="Cari produk"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-10 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white"
          />
        </form>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <div className="hidden items-center gap-2 text-[11px] tabular-nums text-slate-400 lg:flex">
          <span>{formattedDate}</span>
          <span className="text-slate-300">•</span>
          <span>{formattedTime} WIB</span>
        </div>

        <span
          title={connection === 'online' ? 'Terhubung ke server' : 'Tidak ada koneksi internet'}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold ${
            connection === 'online' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {connection === 'online' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{connection === 'online' ? 'Online' : 'Offline'}</span>
        </span>

        <Link
          to="/chat-layanan"
          aria-label="Chat Layanan"
          title="Chat Layanan"
          className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-blue-700"
        >
          <MessageCircle className="h-[19px] w-[19px]" />
        </Link>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            aria-label="Menu profil"
            className="flex h-10 items-center gap-2 rounded-lg px-1.5 text-left transition hover:bg-slate-50 sm:gap-2.5 sm:px-2"
          >
            <NuvoraMascotAvatar size={32} className="rounded-full ring-2 ring-white" />
            <div className="hidden text-left sm:block">
              <p className="max-w-[120px] truncate text-xs font-bold leading-tight text-slate-900">{displayName}</p>
              <p className="text-[10px] font-medium text-slate-400">{roleLabel}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 animate-pop-in">
              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
                <NuvoraMascotAvatar size={38} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                  <p className="truncate text-xs font-medium text-blue-600">{roleLabel} · {settings.outlet_name}</p>
                </div>
              </div>
              <div className="mt-2 space-y-1 px-2 py-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Store className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{settings.outlet_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate">{session?.user.email}</span>
                </div>
              </div>
              <div className="my-1.5 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => { setProfileOpen(false); void signOut(); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
