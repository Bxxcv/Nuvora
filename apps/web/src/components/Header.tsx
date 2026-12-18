import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Store, UserCheck, Wifi, WifiOff } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { NuvoraMascotAvatar } from './NuvoraLogo';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Ringkasan Bisnis',
  '/kasir': 'Terminal Kasir',
  '/transaksi': 'Riwayat Transaksi',
  '/produk': 'Katalog Produk',
  '/stok': 'Manajemen Stok',
  '/pelanggan': 'Daftar Pelanggan UMKM',
  '/laporan': 'Laporan Penjualan',
  '/pengaturan': 'Pengaturan Outlet',
};

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const location = useLocation();
  const { settings, connection, profile, session, signOut } = usePos();
  const [now, setNow] = useState(() => new Date());
  const [profileOpen, setProfileOpen] = useState(false);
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

  const formattedDate = now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const formattedTime = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const displayName = settings.cashier_name || session?.user.email?.split('@')[0] || 'Pengguna';
  const roleLabel = profile?.role === 'owner' ? 'Pemilik' : 'Karyawan';
  const title = PAGE_TITLES[location.pathname] || PAGE_TITLES['/'];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white px-3 sm:px-4 xl:px-6">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
        <button
          type="button"
          aria-label="Buka navigasi"
          onClick={onMenuClick}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 xl:hidden"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>

        <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-2.5 py-1.5 sm:px-3">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B132B] text-white">
            <Store className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="max-w-[120px] truncate text-xs font-bold text-slate-900 sm:max-w-[190px]">{settings.outlet_name}</p>
            <p className="hidden truncate text-[11px] font-medium text-slate-500 sm:block">Outlet Nuvora</p>
          </div>
        </div>

        <div className="hidden h-6 w-px bg-slate-200 lg:block" />

        <div className="hidden min-w-0 lg:block">
          <h1 className="truncate text-sm font-bold text-slate-900">{title}</h1>
          <p className="text-[11px] tabular-nums text-slate-500">{formattedDate} • {formattedTime} WIB</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <span
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold sm:px-3 ${
            connection === 'online'
              ? 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          <span className="relative flex h-2.5 w-2.5">
            {connection === 'online' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${connection === 'online' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          </span>
          {connection === 'online' ? <Wifi className="hidden h-3.5 w-3.5 text-emerald-600 sm:block" /> : <WifiOff className="hidden h-3.5 w-3.5 text-amber-600 sm:block" />}
          <span className="hidden sm:inline">{connection === 'online' ? 'Online' : 'Offline'}</span>
        </span>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            aria-label="Menu profil"
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white pl-1.5 pr-2 transition hover:border-slate-300 hover:bg-slate-50 sm:gap-2.5 sm:pr-3"
          >
            <NuvoraMascotAvatar size={28} className="rounded-lg" />
            <div className="hidden text-left sm:block">
              <p className="max-w-[120px] truncate text-xs font-bold leading-tight text-slate-900">{displayName}</p>
              <p className="text-[10px] font-medium text-slate-500">{roleLabel}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 animate-pop-in">
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <NuvoraMascotAvatar size={40} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                  <p className="truncate text-xs font-medium text-blue-600">{roleLabel}</p>
                </div>
              </div>
              <div className="mt-2 space-y-1 px-2 py-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate">{session?.user.email}</span>
                </div>
              </div>
              <div className="my-1.5 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => { setProfileOpen(false); void signOut(); }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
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
