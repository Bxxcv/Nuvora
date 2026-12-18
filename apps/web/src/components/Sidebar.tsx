import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NuvoraLogo } from './NuvoraLogo';
import { usePos } from '../contexts/PosContext';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, hidden: false },
  { to: '/kasir', label: 'Kasir', icon: ShoppingCart, hidden: false },
  { to: '/transaksi', label: 'Transaksi', icon: Receipt, hidden: false },
  { to: '/produk', label: 'Produk', icon: Package, hidden: false },
  { to: '/stok', label: 'Stok', icon: Boxes, hidden: false },
  { to: '/pelanggan', label: 'Pelanggan', icon: Users, hidden: true },
  { to: '/laporan', label: 'Laporan', icon: BarChart3, hidden: false },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, hidden: true },
];

type SidebarProps = { mobileOpen: boolean; onClose: () => void };

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { connection, cart, products } = usePos();
  const [collapsed, setCollapsed] = useState(false);
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const lowStockCount = products.filter((p) => p.stock <= 10).length;

  return (
    <aside
      aria-label="Navigasi utama"
      role={mobileOpen ? 'dialog' : undefined}
      aria-modal={mobileOpen || undefined}
      className={`fixed inset-y-0 left-0 z-[70] flex h-dvh w-[min(84vw,280px)] shrink-0 flex-col bg-[#0B132B] text-slate-300 shadow-[12px_0_40px_rgba(11,19,43,0.25)] transition-all duration-300 ease-out xl:static xl:z-auto xl:h-full xl:translate-x-0 xl:shadow-none ${
        collapsed ? 'xl:w-[76px]' : 'xl:w-[232px]'
      } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
    >
      <div className={`flex h-16 shrink-0 items-center border-b border-white/10 ${collapsed ? 'xl:justify-center xl:px-2' : 'justify-between px-4'}`}>
        <NavLink to="/" onClick={onClose} className="flex min-w-0 items-center gap-3 text-left focus:outline-none">
          <NuvoraLogo size={28} color="#0044FF" withBadge />
          {(!collapsed || mobileOpen) && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[16px] font-extrabold tracking-tight text-white">Nuvora</span>
                <span className="rounded-md bg-blue-600/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">POS</span>
              </div>
              <p className="truncate text-[11px] font-medium text-slate-400">Kasir UMKM Modern</p>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white xl:hidden"
          aria-label="Tutup navigasi"
        >
          <X className="h-4 w-4" />
        </button>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white xl:inline-flex"
            title="Ciutkan sidebar"
            aria-label="Ciutkan sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden justify-center pt-3 xl:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title="Perluas sidebar"
            aria-label="Perluas sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {(!collapsed || mobileOpen) && (
          <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">Menu Utama</p>
        )}
        {NAV_ITEMS.filter((item) => !item.hidden).map((item) => {
          const Icon = item.icon;
          let badge: ReactNode = null;
          if (item.to === '/kasir' && cartItemCount > 0) {
            badge = <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1.5 text-[11px] font-bold text-white">{cartItemCount}</span>;
          } else if (item.to === '/stok' && lowStockCount > 0) {
            badge = <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500/90 px-1.5 text-[11px] font-bold text-white" title={`${lowStockCount} produk perlu restok`}>{lowStockCount}</span>;
          }
          const isCollapsedDesktop = collapsed && !mobileOpen;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              title={isCollapsedDesktop ? item.label : undefined}
              className={({ isActive }) =>
                `group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-950/50' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                } ${isCollapsedDesktop ? 'justify-center px-2' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-[18px] w-[18px] shrink-0 transition-transform ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-300'}`} />
                  {!isCollapsedDesktop && <span className="truncate">{item.label}</span>}
                  {!isCollapsedDesktop && badge}
                  {isCollapsedDesktop && badge && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-blue-400 ring-2 ring-[#0B132B]" />}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {collapsed && !mobileOpen ? (
          <div className="flex justify-center py-1" title={connection === 'online' ? 'Terhubung ke server' : 'Tidak ada koneksi internet'}>
            <span className={`h-2.5 w-2.5 rounded-full ${connection === 'online' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          </div>
        ) : (
          <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">Koneksi Server</span>
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${connection === 'online' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {connection === 'online' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {connection === 'online' ? 'Online' : 'Offline'}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {connection === 'online' ? 'Data usaha tersimpan aman di server.' : 'Transaksi tidak dapat diproses sampai koneksi pulih.'}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
