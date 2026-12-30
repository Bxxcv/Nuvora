import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Search,
  ShieldCheck,
  Edit3,
  Mail,
  Power,
  PowerOff,
  Crown,
  Users,
  ArrowUpRight,
  Receipt,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch, ApiRequestError } from '../lib/api';
import { isProPlan, formatRelativeDate } from '../lib/format';
import { KaryawanSkeleton } from '../components/Skeletons';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import EmployeeModal from '../components/EmployeeModal';
import ConfirmDialog from '../components/ConfirmDialog';
import UpgradeModal from '../components/UpgradeModal';
import type { AppError, Employee, PackageInfo } from '../types/merchant';

type ConfirmState =
  | {
      kind: 'deactivate';
      employee: Employee;
    }
  | {
      kind: 'revoke_supervisor';
      payload: {
        id: string;
        nama: string;
        email: string;
        status_aktif: boolean;
        supervisor_absensi: boolean;
      };
    }
  | {
      kind: 'revoke_kasir';
      payload: {
        id: string;
        nama: string;
        email: string;
        status_aktif: boolean;
      };
    }
  | null;

export default function KaryawanPage() {
  const navigate = useNavigate();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [packageInfo, setPackageInfo] = useState<PackageInfo>({
    nama_paket: 'Gratis',
    pengguna_terpakai: 0,
    aktif_terpakai: 0,
    batas_pengguna: 6,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [successMsg, setSuccessMsg] = useState<{ title: string; message: string } | null>(null);

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive' | 'supervisor'>('all');

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<AppError | null>(null);

  // Confirm Dialog
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Upgrade Modal
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await apiFetch<{ employees: Employee[]; packageInfo: PackageInfo }>(
        '/api/v2/panel/employees'
      );
      setError(null);
      setEmployees(res.employees || []);
      setPackageInfo(res.packageInfo);
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
      else
        setError({
          code: 'SYNC-01',
          title: 'Gagal Memuat Data Karyawan',
          message: 'Tidak dapat menyinkronkan daftar karyawan dengan server.',
          action: 'Klik Coba Lagi untuk memuat ulang.',
        });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchEmployees(), 0);
    return () => window.clearTimeout(timer);
  }, [fetchEmployees]);

  const isPro = isProPlan(packageInfo.nama_paket);
  const usedUsers = packageInfo.aktif_terpakai ?? packageInfo.pengguna_terpakai;
  const isQuotaFull =
    !isPro &&
    packageInfo.batas_pengguna != null &&
    usedUsers >= packageInfo.batas_pengguna;

  const openAddModal = () => {
    setError(null);
    setModalError(null);
    if (isQuotaFull) {
      setError({
        code: 'QUOTA-01',
        title: 'Kuota Pengguna Paket Penuh',
        message: `Paket Gratis Anda telah mencapai batas ${usedUsers}/${packageInfo.batas_pengguna} pengguna aktif.`,
        action:
          'Hubungi admin Nuvora untuk upgrade ke Paket Pro (tanpa batas pengguna) atau nonaktifkan karyawan yang tidak terpakai.',
      });
      return;
    }
    setEditingEmployee(null);
    setModalOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setModalError(null);
    setEditingEmployee(emp);
    setModalOpen(true);
  };

  const executeSaveEmployee = async (payload: {
    id?: string;
    nama: string;
    email: string;
    access_mode: 'invite' | 'password';
    initial_password?: string;
    supervisor_absensi: boolean;
    status_aktif: boolean;
    kasir_access: boolean;
    purchase_access: boolean;
  }) => {
    setSaving(true);
    setModalError(null);
    try {
      if (payload.id) {
        const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setModalOpen(false);
        setConfirmState(null);
        await fetchEmployees();
        setSuccessMsg({
          title: 'Perubahan Karyawan Disimpan',
          message: res.message,
        });
      } else {
        const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setModalOpen(false);
        await fetchEmployees();
        setSuccessMsg({
          title: 'Karyawan Berhasil Ditambahkan',
          message: res.message,
        });
      }
    } catch (err) {
      if (err instanceof ApiRequestError) setModalError(err.appError);
    } finally {
      setSaving(false);
    }
  };

  const handleModalSubmit = (payload: {
    id?: string;
    nama: string;
    email: string;
    access_mode: 'invite' | 'password';
    initial_password?: string;
    supervisor_absensi: boolean;
    status_aktif: boolean;
    kasir_access: boolean;
    purchase_access: boolean;
  }) => {
    // Confirm before revoking Akses Kasir permission!
    if (editingEmployee && editingEmployee.kasir_access === true && payload.kasir_access === false) {
      setConfirmState({
        kind: 'revoke_kasir',
        payload: {
          id: editingEmployee.id,
          nama: payload.nama,
          email: payload.email,
          status_aktif: payload.status_aktif,
        },
      });
      return;
    }

    // Confirm before revoking Supervisor Absensi permission!
    if (
      editingEmployee &&
      editingEmployee.supervisor_absensi === true &&
      payload.supervisor_absensi === false
    ) {
      setConfirmState({
        kind: 'revoke_supervisor',
        payload: {
          id: editingEmployee.id,
          nama: payload.nama,
          email: payload.email,
          status_aktif: payload.status_aktif,
          supervisor_absensi: false,
        },
      });
      return;
    }

    // Confirm before deactivating active employee inside edit modal too
    if (editingEmployee && editingEmployee.status_aktif === true && payload.status_aktif === false) {
      setConfirmState({
        kind: 'deactivate',
        employee: {
          ...editingEmployee,
          nama: payload.nama,
          email: payload.email,
          supervisor_absensi: payload.supervisor_absensi,
        },
      });
      return;
    }

    executeSaveEmployee(payload);
  };

  const handleToggleActiveClick = async (emp: Employee) => {
    if (emp.status_aktif) {
      // Must confirm before deactivating
      setConfirmState({ kind: 'deactivate', employee: emp });
      return;
    }

    // Re-activating directly
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
        method: 'PUT',
        body: JSON.stringify({ id: emp.id, status_aktif: true }),
      });
      await fetchEmployees();
      setSuccessMsg({
        title: 'Karyawan Diaktifkan Kembali',
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
    }
  };

  const handleResendInvite = async (emp: Employee) => {
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
        method: 'PUT',
        body: JSON.stringify({ id: emp.id, action: 'resend_invite' }),
      });
      await fetchEmployees();
      setSuccessMsg({
        title: 'Undangan / Reset Akses Terkirim',
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setError(null);
    try {
      if (confirmState.kind === 'deactivate') {
        const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
          method: 'PUT',
          body: JSON.stringify({
            id: confirmState.employee.id,
            nama: confirmState.employee.nama,
            email: confirmState.employee.email,
            supervisor_absensi: confirmState.employee.supervisor_absensi,
            status_aktif: false,
          }),
        });
        setModalOpen(false);
        setConfirmState(null);
        await fetchEmployees();
        setSuccessMsg({
          title: 'Karyawan Dinonaktifkan',
          message: res.message,
        });
      } else if (confirmState.kind === 'revoke_supervisor') {
        const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
          method: 'PUT',
          body: JSON.stringify(confirmState.payload),
        });
        setModalOpen(false);
        setConfirmState(null);
        await fetchEmployees();
        setSuccessMsg({
          title: 'Izin Supervisor Dicabut',
          message: res.message,
        });
      } else if (confirmState.kind === 'revoke_kasir') {
        const res = await apiFetch<{ message: string }>('/api/v2/panel/employees', {
          method: 'PUT',
          body: JSON.stringify({ id: confirmState.payload.id, kasir_access: false }),
        });
        setModalOpen(false);
        setConfirmState(null);
        await fetchEmployees();
        setSuccessMsg({
          title: 'Izin Akses Kasir Dicabut',
          message: res.message,
        });
      }
    } catch (err) {
      if (err instanceof ApiRequestError) setError(err.appError);
    } finally {
      setConfirmBusy(false);
    }
  };

  const filteredEmployees = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || emp.nama.toLowerCase().includes(q) || emp.email.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (filterStatus === 'active') return emp.status_aktif;
    if (filterStatus === 'inactive') return !emp.status_aktif;
    if (filterStatus === 'supervisor') return emp.supervisor_absensi;
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-lg nuvora-skeleton" />
        <KaryawanSkeleton />
      </div>
    );
  }

  const quotaPct =
    packageInfo.batas_pengguna == null
      ? 0
      : Math.min(
          100,
          Math.round(
            (usedUsers / Math.max(1, packageInfo.batas_pengguna)) * 100
          )
        );

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B1536]">
            Karyawan & Izin Akses
          </h1>
          <p className="mt-1 text-sm text-[#526082]">
            Kelola akun tim, status aktif, undangan ulang, dan izin Supervisor Absensi & Akses Kasir.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            isQuotaFull
              ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              : 'bg-[#013EFB] text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC]'
          }`}
        >
          <UserPlus className="h-4.5 w-4.5" strokeWidth={1.75} />
          Tambah Karyawan
        </button>
      </motion.div>

      {error && (
        <ErrorBanner
          error={error}
          onRetry={fetchEmployees}
          onUpgrade={() => setUpgradeOpen(true)}
          onDismiss={() => setError(null)}
        />
      )}

      {successMsg && (
        <SuccessBanner
          title={successMsg.title}
          message={successMsg.message}
          nextLabel="Selanjutnya"
          onNext={() => {
            setSuccessMsg(null);
            navigate('/pengaturan');
          }}
          onDismiss={() => setSuccessMsg(null)}
        />
      )}

      {/* Quota Card */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className={`rounded-3xl border p-5 sm:p-6 shadow-xs ${
          isQuotaFull
            ? 'border-amber-200 bg-linear-to-r from-amber-50/90 to-white'
            : 'border-blue-100 bg-white'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                isPro ? 'bg-emerald-100 text-emerald-800' : 'bg-[#EBF1FF] text-[#013EFB]'
              }`}>
                <Crown className="h-3.5 w-3.5" strokeWidth={1.75} />
                {isPro ? 'Akun Premium • Pro Aktif' : 'Paket Gratis • Belum Berlangganan'}
              </span>
              <span className="text-sm font-bold text-[#0B1536]">
                Kuota Pengguna:{' '}
                {packageInfo.batas_pengguna == null
                  ? `${usedUsers} akun aktif (Tanpa batas)`
                  : `${usedUsers} / ${packageInfo.batas_pengguna} akun aktif`}{' '}
                (termasuk Pemilik)
              </span>
              {isQuotaFull && (
                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  Kuota Penuh
                </span>
              )}
            </div>

            <div className="h-2.5 w-full max-w-md overflow-hidden rounded-full bg-slate-100 mt-2">
              <div
                style={{ width: `${quotaPct}%` }}
                className={`h-full rounded-full transition-all duration-500 ${
                  isQuotaFull ? 'bg-amber-500' : isPro ? 'bg-emerald-600' : 'bg-[#013EFB]'
                }`}
              />
            </div>

            <p className="text-xs text-[#526082]">
              {isQuotaFull
                ? 'Batas Paket Gratis (6 akun aktif: pemilik + 5 karyawan) sudah penuh. Karyawan nonaktif tidak dihitung. Hubungi admin Nuvora untuk upgrade ke Pro atau nonaktifkan karyawan yang tidak terpakai.'
                : packageInfo.batas_pengguna == null
                ? `Akun Premium (Paket Pro) mendukung pengguna tanpa batas. Saat ini ${usedUsers} akun aktif (termasuk akun Pemilik).`
                : `Tersisa ${
                    Math.max(0, packageInfo.batas_pengguna - usedUsers)
                  } slot pengguna aktif pada Paket Gratis (termasuk akun Pemilik; karyawan nonaktif tidak dihitung).`}
            </p>
          </div>

          {!isPro && (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#013EFB] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#0032CC] transition-all cursor-pointer shrink-0"
            >
              Lihat Fitur Paket Pro
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </motion.div>

      {/* Main List / Empty State */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-3xl border border-blue-100/90 bg-white p-5 sm:p-6 shadow-xs"
      >
        {employees.length === 0 ? (
          <div className="py-14 text-center max-w-md mx-auto">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#EBF1FF] text-[#013EFB]">
              <Users className="h-8 w-8" strokeWidth={1.6} />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#0B1536]">
              Belum ada karyawan
            </h3>
            <p className="mt-2 text-sm text-[#526082] leading-relaxed">
              Tambahkan kasir atau supervisor outlet Anda untuk mulai mengatur akses dan memantau
              absensi harian.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#013EFB] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#013EFB]/25 hover:bg-[#0032CC] transition-all cursor-pointer"
            >
              <UserPlus className="h-4.5 w-4.5" strokeWidth={1.75} />
              Tambah Karyawan Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Search & Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  name="search_employee"
                  inputMode="search"
                  enterKeyHint="search"
                  spellCheck={false}
                  value={search}
                  maxLength={100}
                  autoComplete="off"
                  aria-label="Cari nama atau email karyawan"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau email karyawan..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'active', label: 'Aktif' },
                  { key: 'inactive', label: 'Nonaktif' },
                  { key: 'supervisor', label: 'Supervisor Absensi' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterStatus(tab.key as typeof filterStatus)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      filterStatus === tab.key
                        ? 'bg-[#013EFB] text-white'
                        : 'bg-[#F3F7FF] text-[#526082] hover:text-[#0B1536]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-[#526082]">
                Tidak ada karyawan yang cocok dengan filter pencarian Anda.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredEmployees.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-blue-100/80 bg-[#F9FBFF] p-4 hover:border-[#013EFB]/30 hover:bg-white transition-all"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-bold ${
                          emp.status_aktif
                            ? 'bg-[#EBF1FF] text-[#013EFB]'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {emp.nama
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase())
                          .join('')}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1536] truncate">
                            {emp.nama}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              emp.status_aktif
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {emp.status_aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {emp.supervisor_absensi && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#013EFB]">
                              <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                              Supervisor Absensi
                            </span>
                          )}
                          {emp.kasir_access && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#013EFB]">
                              <Receipt className="h-3 w-3" />
                              Akses Kasir
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#526082] truncate">
                          {emp.email} • {emp.invite_status} ({formatRelativeDate(emp.last_invited_at)})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(emp)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0B1536] hover:border-[#013EFB]/40 hover:text-[#013EFB] transition-colors cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleResendInvite(emp)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-100 bg-[#F5F8FF] px-3 py-2 text-xs font-semibold text-[#013EFB] hover:bg-[#EBF1FF] transition-colors cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Kirim Ulang / Reset
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActiveClick(emp)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          emp.status_aktif
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {emp.status_aktif ? (
                          <>
                            <PowerOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                            Nonaktifkan
                          </>
                        ) : (
                          <>
                            <Power className="h-3.5 w-3.5" strokeWidth={1.75} />
                            Aktifkan
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </motion.div>

      <EmployeeModal
        key={`${editingEmployee?.id ?? 'new'}-${modalOpen ? 'open' : 'closed'}`}
        open={modalOpen}
        editingEmployee={editingEmployee}
        saving={saving}
        error={modalError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
        onUpgradeClick={() => {
          setModalOpen(false);
          setUpgradeOpen(true);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        tone={confirmState?.kind === 'deactivate' ? 'danger' : 'warning'}
        loading={confirmBusy}
        title={
          confirmState?.kind === 'deactivate'
            ? `Nonaktifkan ${confirmState.employee.nama}?`
            : confirmState?.kind === 'revoke_kasir'
            ? `Cabut Izin Akses Kasir?`
            : `Cabut Izin Supervisor Absensi?`
        }
        description={
          confirmState?.kind === 'deactivate'
            ? `Setelah dinonaktifkan, ${confirmState.employee.nama} tidak lagi dapat mengakses sistem operasional maupun absensi outlet sampai diaktifkan kembali.`
            : confirmState?.kind === 'revoke_kasir'
            ? `Apakah Anda yakin ingin mencabut izin Akses Kasir dari ${confirmState.payload.nama}? Karyawan ini tidak lagi bisa membuka Kasir (transaksi & penjualan) di aplikasi operasional.`
            : `Apakah Anda yakin ingin mencabut status Supervisor Absensi dari ${confirmState?.payload.nama}? Karyawan ini tidak lagi bisa memantau absensi tim.`
        }
        confirmLabel={
          confirmState?.kind === 'deactivate' ? 'Ya, Nonaktifkan' : 'Ya, Cabut Izin'
        }
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmAction}
      />

      <UpgradeModal
        open={upgradeOpen}
        currentPlan={packageInfo.nama_paket}
        onClose={() => setUpgradeOpen(false)}
      />
    </div>
  );
}
