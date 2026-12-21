import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, ChevronDown, Cloud, CloudOff, RefreshCw, Settings2, UserRound, Wifi, WifiOff, Check, Menu } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { formatHariPanjang } from '../lib/format';

const TITLES: Record<string, { title: string; sub: string }> = {
  '/': { title: 'Ringkasan', sub: 'Pantau performa penjualan outlet hari ini' },
  '/kasir': { title: 'Kasir', sub: 'Buat transaksi penjualan baru' },
  '/transaksi': { title: 'Transaksi', sub: 'Riwayat dan status sinkronisasi transaksi' },
  '/produk': { title: 'Produk', sub: 'Kelola katalog produk outlet' },
  '/stok': { title: 'Stok', sub: 'Pantau ketersediaan dan lakukan restock' },
  '/pelanggan': { title: 'Pelanggan', sub: 'Data pelanggan dan poin loyalitas' },
  '/laporan': { title: 'Laporan', sub: 'Analisis penjualan dan metode pembayaran' },
  '/pengaturan': { title: 'Pengaturan', sub: 'Preferensi outlet, pajak, dan koneksi' },
};

export default function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const location = useLocation();
  const { settings, connection, toggleConnection, transactions, syncPending, showToast } = usePos();
  const [menu, setMenu] = useState(false);
  const [notif, setNotif] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const pending = transactions.filter((t) => t.status !== 'Tersinkronisasi').length;
  const info = TITLES[location.pathname] || TITLES['/'];

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) setNotif(false);
      if (menuRef.current && !menuRef.current.contains(target)) setMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="relative z-30 flex h-[68px] shrink-0 items-center justify-between gap-2 border-b border-[#E9EDF4] bg-white px-3 sm:h-[72px] sm:px-4 xl:px-7">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" aria-label="Buka navigasi" onClick={onMenuClick} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border border-[#E9EDF4] text-slate-600 transition hover:bg-slate-50 xl:hidden"><Menu size={18} /></button>
        <div className="min-w-0">
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
          <span className="max-w-[92px] truncate sm:max-w-[180px]">{settings.outlet_name}</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-500">{info.title}</span>
        </div>
        <h1 className="mt-0.5 truncate text-[19px] font-bold tracking-[-0.02em] text-[#101C34]">{info.title}</h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 xl:gap-3">
        <div className="mr-1 hidden text-right xl:block">
          <div className="text-[11px] font-semibold capitalize text-slate-600">{formatHariPanjang()}</div>
          <div className="text-[10px] text-slate-400">{info.sub}</div>
        </div>

        <button
          onClick={toggleConnection}
          aria-label={`Status koneksi ${connection === 'online' ? 'Online' : 'Offline'}. Klik untuk mengubah simulasi.`}
          title="Klik untuk menyimulasikan status koneksi"
          className={`flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all sm:gap-2 sm:px-3 ${
            connection === 'online'
              ? 'border-emerald-100 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
          }`}
        >
          {connection === 'online' ? <Wifi size={14} /> : <WifiOff size={14} />}
          <span className="hidden sm:inline">{connection === 'online' ? 'Online' : 'Offline'}</span>
          <span className={`ml-0.5 h-1.5 w-1.5 rounded-full ${connection === 'online' ? 'bg-emerald-500' : 'animate-pulse bg-amber-500'}`} />
        </button>

        <div className="relative" ref={notifRef}>
          <button
            onClick={() => { setNotif((v) => !v); setMenu(false); }}
            aria-label="Notifikasi" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border border-[#E9EDF4] text-slate-500 transition hover:bg-slate-50"
          >
            <Bell size={16} />
            {pending > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white" />}
          </button>
          <AnimatePresence>
            {notif && (
              <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} className="absolute right-0 top-12 w-[min(290px,calc(100vw-24px))] rounded-[16px] border border-[#E9EDF4] bg-white p-4 shadow-[0_18px_50px_rgba(16,28,52,0.14)]">
                <div className="text-[13px] font-bold text-[#101C34]">Notifikasi</div>
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2.5 rounded-xl bg-slate-50 p-3">
                    {connection === 'online' ? <Cloud size={16} className="mt-0.5 shrink-0 text-emerald-500" /> : <CloudOff size={16} className="mt-0.5 shrink-0 text-amber-500" />}
                    <div className="text-[11.5px] leading-relaxed text-slate-600">
                      <b className="text-slate-800">{connection === 'online' ? 'Koneksi aktif' : 'Mode offline'}</b><br />
                      {pending > 0 ? `${pending} transaksi menunggu sinkronisasi.` : 'Semua data sudah tersinkronisasi.'}
                    </div>
                  </div>
                  {pending > 0 && connection === 'online' && (
                    <button onClick={() => { void syncPending(); setNotif(false); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2 text-[11.5px] font-semibold text-white">
                      <RefreshCw size={13} /> Sinkronkan sekarang
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="hidden h-7 w-px bg-[#E9EDF4] sm:block" />

        <div className="relative" ref={menuRef}>
          <button onClick={() => { setMenu((v) => !v); setNotif(false); }} aria-label="Menu profil kasir" className="flex min-h-10 items-center gap-1.5 rounded-xl py-1 pl-1 pr-0.5 transition hover:bg-slate-50 sm:gap-2.5 sm:pr-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br sm:h-9 sm:w-9 sm:rounded-[11px] from-[#2563EB] to-[#0C1B36] text-[12px] font-bold text-white">AR</div>
            <div className="hidden text-left lg:block">
              <div className="text-[12px] font-bold leading-tight text-[#101C34]">{settings.cashier_name}</div>
              <div className="text-[10.5px] text-slate-400">Kasir · Shift Pagi</div>
            </div>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block" />
          </button>
          <AnimatePresence>
            {menu && (
              <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} className="absolute right-0 top-12 w-[min(230px,calc(100vw-24px))] rounded-[16px] border border-[#E9EDF4] bg-white p-2 shadow-[0_18px_50px_rgba(16,28,52,0.14)]">
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <div className="text-[12.5px] font-bold text-[#101C34]">{settings.cashier_name}</div>
                  <div className="text-[11px] text-slate-400">Kasir · {settings.outlet_name}</div>
                </div>
                <button onClick={() => { setMenu(false); showToast({ type: 'info', title: 'Mode Demo', message: 'Aplikasi ini berjalan dengan data dummy untuk simulasi UI.' }); }} className="mt-1 flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[12px] font-medium text-slate-600 hover:bg-slate-50">
                  <UserRound size={15} /> Profil Kasir
                </button>
                <Link to="/pengaturan" onClick={() => setMenu(false)} className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[12px] font-medium text-slate-600 hover:bg-slate-50">
                  <Settings2 size={15} /> Pengaturan
                </Link>
                <div className="mt-1 flex items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-[10.5px] text-slate-400">
                  <Check size={13} className="text-emerald-500" /> Sesi demo aktif
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
