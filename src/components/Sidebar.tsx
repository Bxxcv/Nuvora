import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, ScanLine, ReceiptText, Package, Boxes, Users, BarChart3, Settings2, HelpCircle, Wifi, WifiOff, X, ArrowRight } from 'lucide-react';
import Logo from './Logo';
import { usePos } from '../contexts/PosContext';

const NAV = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/kasir', label: 'Kasir', icon: ScanLine },
  { to: '/transaksi', label: 'Transaksi', icon: ReceiptText },
  { to: '/produk', label: 'Produk', icon: Package },
  { to: '/stok', label: 'Stok', icon: Boxes },
  { to: '/pelanggan', label: 'Pelanggan', icon: Users },
  { to: '/laporan', label: 'Laporan', icon: BarChart3 },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings2 },
];

type SidebarProps = { mobileOpen: boolean; onClose: () => void };

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { connection, transactions } = usePos();
  const pending = transactions.filter((t) => t.status !== 'Tersinkronisasi').length;

  return (
    <aside aria-label="Navigasi utama" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined} className={`fixed inset-y-0 left-0 z-[70] flex h-dvh w-[min(84vw,300px)] shrink-0 flex-col bg-[#0C1B36] text-white shadow-[12px_0_40px_rgba(12,27,54,0.18)] transition-transform duration-300 ease-out xl:static xl:z-auto xl:h-full xl:w-[228px] xl:translate-x-0 xl:shadow-none ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[var(--accent)] opacity-[0.13] blur-3xl" />

      <div className="flex items-center gap-3 px-5 pb-7 pt-6">
        <div className="flex h-[42px] w-[42px] items-center justify-center rounded-[13px] bg-white/10 ring-1 ring-white/10">
          <Logo size={30} />
        </div>
        <div className="min-w-0 leading-tight">
          <div className="text-[17px] font-extrabold tracking-[-0.03em]">Nuvora<span className="text-[#5B9BFF]"> POS</span></div>
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">Point of Sale</div>
        </div>
        <button type="button" aria-label="Tutup navigasi" onClick={onClose} className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white/60 transition hover:bg-white/10 hover:text-white xl:hidden"><X size={18} /></button>
      </div>

      <div className="px-5 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">Menu Utama</div>
      <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {NAV.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div key={item.to} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * idx, duration: 0.35 }}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-[11px] px-3 py-[10px] text-[13.5px] font-medium transition-all duration-200 ${
                    isActive ? 'bg-[var(--accent)] text-white shadow-[0_6px_18px_rgba(37,99,235,0.32)]' : 'text-white/60 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#7FB2FF]" />}
                    <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                    {item.to === '/transaksi' && pending > 0 && (
                      <span className="ml-auto rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">{pending}</span>
                    )}
                  </>
                )}
              </NavLink>
            </motion.div>
          );
        })}
      </nav>

      <div className="px-3 pb-3">
        <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.05] p-3.5">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-white/85">
            <HelpCircle size={15} className="text-[#7FB2FF]" /> Butuh bantuan?
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/45">Panduan penggunaan kasir & sinkronisasi data.</p>
          <NavLink to="/pengaturan" className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7FB2FF] hover:text-white">
            Lihat pengaturan <ArrowRight size={12} aria-hidden="true" />
          </NavLink>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3.5">
        <div className="flex items-center gap-2 text-[11px] font-medium text-white/50">
          {connection === 'online' ? <Wifi size={13} className="text-emerald-400" /> : <WifiOff size={13} className="text-amber-400" />}
          {connection === 'online' ? 'Terhubung' : 'Mode Offline'}
        </div>
        <span className="text-[10px] text-white/30">v1.4.0</span>
      </div>
    </aside>
  );
}
