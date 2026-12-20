import { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import NuvoraLogo from './NuvoraLogo';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import type { AppNotification } from '../types';
import { timeAgo } from '../lib/format';
import { useToast } from './UI';

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { to: '/', label: 'Ringkasan', bi: 'bi-grid-1x2', perm: 'ringkasan' },
      { to: '/usaha', label: 'Usaha', bi: 'bi-shop', perm: 'usaha' },
      { to: '/pengguna', label: 'Pengguna', bi: 'bi-people', perm: 'pengguna' },
      { to: '/chat-layanan', label: 'Chat Layanan', bi: 'bi-chat-dots', perm: 'pengguna' },
      { to: '/langganan', label: 'Langganan & Tagihan', bi: 'bi-credit-card-2-front', perm: 'langganan' },
    ],
  },
  {
    label: 'Keuangan',
    items: [
      { to: '/komisi', label: 'Komisi Platform', bi: 'bi-pie-chart', pill: 'Lanjut', perm: 'komisi' },
      { to: '/laporan', label: 'Laporan', bi: 'bi-file-earmark-bar-graph', perm: 'laporan' },
    ],
  },
  {
    label: 'Operasional & Keamanan',
    items: [
      { to: '/audit-log', label: 'Audit Log', bi: 'bi-journal-text', perm: 'audit' },
      { to: '/kesehatan-sistem', label: 'Kesehatan Sistem', bi: 'bi-heart-pulse', perm: 'sistem' },
      { to: '/feature-flag', label: 'Flag & Pengumuman', bi: 'bi-flag', perm: 'flag' },
      { to: '/admin', label: 'Admin & Operator', bi: 'bi-shield-lock', perm: 'admin' },
      { to: '/notifikasi', label: 'Notifikasi', bi: 'bi-bell', perm: '' },
      { to: '/pengaturan', label: 'Pengaturan Platform', bi: 'bi-sliders2', perm: 'pengaturan' },
    ],
  },
];

export default function Layout() {
  const { admin, maintenanceMode, maintenanceMessage, logout, unreadNotifications, setUnreadNotifications, actorPayload } = useAuth();
  const can = (perm?: string) => {
    if (!perm) return true;
    if (admin?.role === 'Super Admin') return true;
    const perms = admin?.permissions || [];
    if (perm === 'laporan') return ['usaha', 'langganan', 'audit'].some((p) => perms.includes(p));
    return perms.includes(perm);
  };
  const visibleGroups = NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.perm)) }))
    .filter((group) => group.items.length > 0);
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<AppNotification[]>([]);

  const loadNotifs = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin-ops?resource=notifications');
      setRecentNotifs((res.notifications || []).slice(0, 6));
      setUnreadNotifications(res.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadNotifs();
    const interval = setInterval(loadNotifs, 45000);
    return () => clearInterval(interval);
  }, [loadNotifs]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDrawerOpen(false);
    setBellOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, [drawerOpen]);

  const handleMarkRead = async (id: number) => {
    try {
      await apiRequest('/api/admin-ops', {
        method: 'PUT',
        body: JSON.stringify({ type: 'notification', id, is_read: true }),
      });
      loadNotifs();
    } catch {
      // ignore
    }
  };

  const handleForceLogoutOthers = async () => {
    try {
      const res = await apiRequest('/api/auth', {
        method: 'POST',
        body: JSON.stringify({
          action: 'force_logout_others',
          admin_id: admin?.id,
          ...actorPayload(),
        }),
      });
      toast(`${res.revoked_count || 0} sesi admin lain berhasil dipaksa logout.`, 'success');
      setProfileOpen(false);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full min-h-0 bg-white border-r border-slate-200">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
        <NavLink to="/" className="flex items-center">
          <NuvoraLogo size="sm" subtitle="Super Admin" />
        </NavLink>
        <button
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Tutup menu"
        >
          <i className="bi bi-x-lg text-sm" />
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `relative group flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#EFF4FF] text-[#0047FF]'
                        : 'text-slate-600 hover:bg-slate-100/75 hover:text-slate-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#0047FF]" />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <i className={`bi ${item.bi} text-[14px] w-4 text-center shrink-0`} aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.pill && (
                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                          {item.pill}
                        </span>
                      )}
                      {item.to === '/notifikasi' && unreadNotifications > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0047FF] text-white tabular-nums">
                          {unreadNotifications}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200 shrink-0 bg-slate-50/70">
        <div className="flex items-start gap-2.5 text-[11px] text-slate-600">
          <i className="bi bi-shield-check text-emerald-600 text-sm mt-0.5 shrink-0" />
          <div className="leading-snug">
            <div className="font-bold text-slate-800">Audit Permanen Aktif</div>
            <div className="text-slate-500 mt-0.5">Kontak sensitif tersamar</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-[#F4F6F9] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-dvh">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex overflow-hidden overscroll-none">
          <div className="fixed inset-0 bg-slate-900/50 touch-none" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-dvh max-h-dvh z-10 shadow-2xl overflow-hidden">{SidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {maintenanceMode && (
          <div className="bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 border-b border-amber-500/40">
            <i className="bi bi-exclamation-triangle-fill shrink-0" />
            <span>
              MODE PEMELIHARAAN AKTIF — {maintenanceMessage || 'Sistem sedang dalam pemeliharaan terjadwal.'}
            </span>
          </div>
        )}

        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-50"
              aria-label="Buka navigasi"
            >
              <i className="bi bi-list text-lg" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 live-dot" />
                Nuvora Console
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-[11px] text-slate-500">Tanpa fitur diskon di panel Super Admin</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setBellOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center transition-colors"
                aria-label="Notifikasi"
              >
                <i className="bi bi-bell text-[15px]" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="animate-fade-up fixed left-4 right-4 top-[4.25rem] w-auto sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Notifikasi Terbaru</span>
                    <button
                      onClick={() => {
                        setBellOpen(false);
                        navigate('/notifikasi');
                      }}
                      className="text-xs font-semibold text-[#0047FF] hover:underline"
                    >
                      Lihat semua
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {recentNotifs.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">Belum ada notifikasi</div>
                    ) : (
                      recentNotifs.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            handleMarkRead(n.id);
                            setBellOpen(false);
                            if (n.related_route) navigate(n.related_route);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                            !n.is_read ? 'bg-[#EFF4FF]/60' : ''
                          }`}
                        >
                          <i
                            className={`bi mt-0.5 text-sm shrink-0 ${
                              n.severity === 'critical'
                                ? 'bi-exclamation-octagon-fill text-rose-600'
                                : n.severity === 'warning'
                                ? 'bi-exclamation-triangle-fill text-amber-500'
                                : 'bi-info-circle-fill text-[#0047FF]'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900 truncate">{n.title}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</div>
                            <div className="text-[10px] text-slate-400 mt-1">{timeAgo(n.created_at)}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setBellOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 pl-1.5 pr-2.5 py-1 transition-colors"
              >
                <div className="h-7 w-7 rounded-md bg-[#0B1324] text-white text-[11px] font-bold flex items-center justify-center font-mono">
                  {(admin?.name || 'SA').slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-bold text-slate-900 max-w-[130px] truncate">{admin?.name}</div>
                  <div className="text-[10px] text-slate-500">{admin?.role}</div>
                </div>
                <i className="bi bi-chevron-down text-[10px] text-slate-400" />
              </button>

              {profileOpen && (
                <div className="animate-fade-up absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-xl z-40 p-1.5">
                  <div className="px-3 py-2 border-b border-slate-100 mb-1">
                    <div className="text-xs font-bold text-slate-900">{admin?.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{admin?.email}</div>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/admin');
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <i className="bi bi-laptop text-slate-500" />
                    Riwayat Login & Sesi
                  </button>
                  <button
                    onClick={handleForceLogoutOthers}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                  >
                    <i className="bi bi-shield-exclamation" />
                    Paksa Logout Sesi Lain
                  </button>
                  <button
                    onClick={() => logout(false)}
                    className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 mt-0.5"
                  >
                    <i className="bi bi-box-arrow-right" />
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content with smooth route fade-up */}
        <main key={location.pathname} className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto animate-fade-up">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
