import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  MessageCircle,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NuvoraLogo } from './NuvoraLogo';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { isProPlan, LOW_STOCK_THRESHOLD } from '../lib/format';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart },
  { to: '/transaksi', label: 'Transaksi', icon: Receipt },
  { to: '/produk', label: 'Produk', icon: Package },
  { to: '/stok', label: 'Stok', icon: Boxes },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet },
  { to: '/pelanggan', label: 'Pelanggan', icon: Users },
  { to: '/laporan', label: 'Laporan', icon: BarChart3 },
  { to: '/chat-layanan', label: 'Chat Layanan', icon: MessageCircle },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

type SidebarProps = { mobileOpen: boolean; onClose: () => void };

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { connection, cart, products, flags, access, profile } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const [collapsed, setCollapsed] = useState(false);
  const [financeAccess, setFinanceAccess] = useState(false);
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const lowStockCount = products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).length;
  const ownerPanelEnabled = flags.panel_pemilik !== false;
  const visibleNavItems = NAV_ITEMS.filter((item) => ownerPanelEnabled || (item.to !== '/laporan' && item.to !== '/pengaturan'));
  const isCollapsedDesktop = collapsed && !mobileOpen;

  useEffect(() => {
    let active = true;
    if (!profile) {
      return () => { active = false; };
    }
    void supabase.rpc('current_user_has_purchase_access').then(({ data, error }) => {
      if (active) setFinanceAccess(!error && Boolean(data));
    });
    return () => { active = false; };
  }, [profile]);

  return (
    <aside
      aria-label="Navigasi utama"
      role={mobileOpen ? 'dialog' : undefined}
      aria-modal={mobileOpen || undefined}
      className={`fixed inset-y-0 left-0 z-[70] flex h-dvh w-[min(84vw,264px)] shrink-0 flex-col border-r border-slate-200 bg-white text-slate-600 transition-all duration-300 ease-out xl:static xl:z-auto xl:h-full xl:translate-x-0 ${
        collapsed ? 'xl:w-[76px]' : 'xl:w-[240px]'
      } ${mobileOpen ? 'translate-x-0 shadow-[12px_0_40px_rgba(15,23,42,0.12)]' : '-translate-x-full'}`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${isCollapsedDesktop ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <NavLink to="/" onClick={onClose} className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none">
          <NuvoraLogo size={30} color="#2563EB" withBadge />
          {!isCollapsedDesktop && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[17px] font-extrabold tracking-tight text-slate-900">Nuvora</span>
                <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-blue-700">POS</span>
              </div>
              <p className="truncate text-[10.5px] font-medium text-slate-400">Kasir UMKM Modern</p>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 xl:hidden"
          aria-label="Tutup navigasi"
        >
          <X className="h-4 w-4" />
        </button>
        {!isCollapsedDesktop && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 xl:inline-flex"
            title="Ciutkan sidebar"
            aria-label="Ciutkan sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {isCollapsedDesktop && (
        <div className="hidden justify-center pt-3 xl:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            title="Perluas sidebar"
            aria-label="Perluas sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {!isCollapsedDesktop && (
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Menu</p>
        )}
        {visibleNavItems.filter((item) => item.to !== '/keuangan' || profile?.role === 'owner' || financeAccess).map((item) => {
          const Icon = item.icon;
          let badge: ReactNode = null;
          if (item.to === '/kasir' && cartItemCount > 0) {
            badge = <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">{cartItemCount}</span>;
          } else if (item.to === '/stok' && lowStockCount > 0) {
            badge = <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700" title={`${lowStockCount} produk perlu restok`}>{lowStockCount}</span>;
          } else if (item.to === '/laporan' && !isPro) {
            badge = <span className="ml-auto rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-amber-700 ring-1 ring-amber-200">PRO</span>;
          }
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              title={isCollapsedDesktop ? item.label : item.to === '/laporan' && !isPro ? 'Laporan lengkap tersedia di Paket Pro' : undefined}
              className={({ isActive }) =>
                `group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors ${
                  isActive ? 'bg-blue-50 font-bold text-blue-700' : 'font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                } ${isCollapsedDesktop ? 'justify-center px-2' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}`} />
                  {!isCollapsedDesktop && <span className="truncate">{item.label}</span>}
                  {!isCollapsedDesktop && badge}
                  {isCollapsedDesktop && badge && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-white" />}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-slate-100 p-3">
        {isCollapsedDesktop ? (
          <div className="flex justify-center py-1" title={connection === 'online' ? 'Terhubung ke server' : 'Tidak ada koneksi internet'}>
            <span className={`h-2.5 w-2.5 rounded-full ${connection === 'online' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          </div>
        ) : (
          <>
            <div
              className="flex items-center justify-between gap-2 px-2 text-[10.5px]"
              title={isPro ? 'Akun Premium (Paket Pro) aktif' : 'Paket Gratis — belum berlangganan'}
            >
              <span className="font-medium text-slate-400">Status Akun</span>
              <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${isPro ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'}`}>
                {isPro ? 'Premium Aktif' : 'Belum Berlangganan'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-2 text-[10.5px]">
              <span className="font-medium text-slate-400">Koneksi Server</span>
              <span className={`inline-flex items-center gap-1 font-bold ${connection === 'online' ? 'text-emerald-600' : 'text-amber-600'}`}>
                {connection === 'online' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {connection === 'online' ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-blue-100">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <p className="text-xs font-bold text-slate-900">Butuh bantuan?</p>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">Tim support Nuvora siap bantu produk, transaksi, dan kendala aplikasi.</p>
              <NavLink to="/chat-layanan" onClick={onClose} className="mt-3 flex w-full items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-[11.5px] font-bold text-white transition hover:bg-blue-700">
                Chat Layanan
              </NavLink>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
