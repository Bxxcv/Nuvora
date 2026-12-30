import { useState } from 'react';
import { X, Mail, KeyRound, ShieldCheck, UserPlus, Save, Receipt, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ErrorBanner from './ErrorBanner';
import { cleanText, isValidEmail, normalizeEmail } from '../lib/validation';
import type { AppError, Employee } from '../types/merchant';

interface EmployeeModalProps {
  open: boolean;
  editingEmployee: Employee | null;
  saving: boolean;
  error: AppError | null;
  onClose: () => void;
  onSubmit: (payload: {
    id?: string;
    nama: string;
    email: string;
    access_mode: 'invite' | 'password';
    initial_password?: string;
    supervisor_absensi: boolean;
    status_aktif: boolean;
    kasir_access: boolean;
    purchase_access: boolean;
  }) => void;
  onUpgradeClick?: () => void;
}

export default function EmployeeModal({
  open,
  editingEmployee,
  saving,
  error,
  onClose,
  onSubmit,
  onUpgradeClick,
}: EmployeeModalProps) {
  const [nama, setNama] = useState(editingEmployee?.nama ?? '');
  const [email, setEmail] = useState(editingEmployee?.email ?? '');
  const [accessMode, setAccessMode] = useState<'invite' | 'password'>(
    editingEmployee?.access_mode || 'invite'
  );
  const [initialPassword, setInitialPassword] = useState('');
  const [supervisorAbsensi, setSupervisorAbsensi] = useState(
    editingEmployee?.supervisor_absensi ?? false
  );
  const [kasirAccess, setKasirAccess] = useState(
    editingEmployee?.kasir_access ?? false
  );
  const [purchaseAccess, setPurchaseAccess] = useState(
    editingEmployee?.purchase_access ?? false
  );
  const [statusAktif, setStatusAktif] = useState(editingEmployee?.status_aktif ?? true);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = cleanText(nama);
    const cleanEmail = normalizeEmail(email);

    if (!cleanName) {
      setLocalError('Nama lengkap wajib diisi. Lengkapi kolom Nama Lengkap lalu simpan.');
      return;
    }
    if (!cleanEmail) {
      setLocalError('Email karyawan wajib diisi. Lengkapi alamat email lalu simpan.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setLocalError('Format email belum valid. Gunakan format nama@domain.com lalu simpan.');
      return;
    }
    if (!editingEmployee && accessMode === 'password') {
      if (initialPassword.length < 6) {
        setLocalError('Kata sandi awal minimal 6 karakter. Perpanjang kata sandi lalu simpan.');
        return;
      }
      if (initialPassword.length > 128) {
        setLocalError('Kata sandi awal maksimal 128 karakter. Pendekkan kata sandi lalu simpan.');
        return;
      }
    }

    onSubmit({
      id: editingEmployee?.id,
      nama: cleanName,
      email: cleanEmail,
      access_mode: accessMode,
      initial_password: accessMode === 'password' ? initialPassword : undefined,
      supervisor_absensi: supervisorAbsensi,
      status_aktif: statusAktif,
      kasir_access: kasirAccess,
      purchase_access: purchaseAccess,
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B1536]/40 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EBF1FF] text-[#013EFB]">
                  {editingEmployee ? (
                    <Save className="h-5 w-5" strokeWidth={1.75} />
                  ) : (
                    <UserPlus className="h-5 w-5" strokeWidth={1.75} />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B1536]">
                    {editingEmployee ? 'Ubah Data & Izin Karyawan' : 'Tambah Karyawan Baru'}
                  </h3>
                  <p className="text-xs text-[#526082]">
                    {editingEmployee
                      ? 'Perbarui identitas, status aktif, atau izin Supervisor Absensi & Akses Kasir.'
                      : 'Undang kasir atau staf baru ke outlet Anda.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup formulir karyawan"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {error && <ErrorBanner error={error} onUpgrade={onUpgradeClick} />}

              {localError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {localError}
                </div>
              )}

              <div>
                <label htmlFor="employee-name" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="employee-name"
                  name="nama"
                  type="text"
                  value={nama}
                  required
                  maxLength={100}
                  autoComplete="name"
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                />
              </div>

              <div>
                <label htmlFor="employee-email" className="block text-xs font-semibold uppercase tracking-wide text-[#526082] mb-1.5">
                  Alamat Email Karyawan
                </label>
                <input
                  id="employee-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  value={email}
                  required
                  disabled={Boolean(editingEmployee)}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="raka@usahaku.id"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                />
                {editingEmployee && (
                  <p className="mt-1.5 text-[11px] text-[#526082]">
                    Alamat email akun tidak dapat diubah dari Panel Merchant.
                  </p>
                )}
              </div>

              {!editingEmployee && (
                <div className="space-y-2.5">
                  <div className="space-y-2.5">
                  <p id="access-mode-label" className="block text-xs font-semibold uppercase tracking-wide text-[#526082]">
                    Metode Pemberian Akses
                  </p>
                  <div role="group" aria-labelledby="access-mode-label" className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      aria-pressed={accessMode === 'invite'}
                      onClick={() => setAccessMode('invite')}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                        accessMode === 'invite'
                          ? 'border-[#013EFB] bg-[#EBF1FF]/80 text-[#013EFB]'
                          : 'border-slate-200 bg-white text-[#526082] hover:bg-slate-50'
                      }`}
                    >
                      <Mail className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span>Kirim Undangan</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={accessMode === 'password'}
                      onClick={() => setAccessMode('password')}
                      className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-semibold transition-all cursor-pointer ${
                        accessMode === 'password'
                          ? 'border-[#013EFB] bg-[#EBF1FF]/80 text-[#013EFB]'
                          : 'border-slate-200 bg-white text-[#526082] hover:bg-slate-50'
                      }`}
                    >
                      <KeyRound className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span>Kata Sandi Awal</span>
                    </button>
                  </div>

                  {accessMode === 'password' && (
                    <div className="pt-1">
                      <label htmlFor="employee-password" className="sr-only">
                        Kata Sandi Awal
                      </label>
                      <input
                        id="employee-password"
                        name="initial_password"
                        type="password"
                        autoComplete="new-password"
                        minLength={6}
                        maxLength={128}
                        value={initialPassword}
                        onChange={(e) => setInitialPassword(e.target.value)}
                        placeholder="Minimal 6 karakter kata sandi awal"
                        aria-describedby="employee-password-help"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#013EFB]/12 transition-all"
                      />
                      <p id="employee-password-help" className="mt-1.5 text-[11px] text-[#526082]">
                        6–128 karakter. Minta karyawan mengganti kata sandi setelah login pertama.
                      </p>
                    </div>
                  )}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-blue-100 bg-[#F5F8FF] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-[#013EFB] mt-0.5 shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-sm font-semibold text-[#0B1536]">Supervisor Absensi</p>
                      <p className="text-xs text-[#526082]">
                        Izinkan karyawan memantau check-in & keterlambatan tim di outlet.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={supervisorAbsensi}
                    onClick={() => setSupervisorAbsensi((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      supervisorAbsensi ? 'bg-[#013EFB]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        supervisorAbsensi ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Receipt className="h-5 w-5 text-[#013EFB] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#0B1536]">Akses Kasir</p>
                      <p className="text-xs text-[#526082]">
                        Izinkan karyawan membuka Kasir (transaksi & penjualan) di aplikasi operasional.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={kasirAccess}
                    onClick={() => setKasirAccess((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      kasirAccess ? 'bg-[#013EFB]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        kasirAccess ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Wallet className="h-5 w-5 text-[#013EFB] mt-0.5 shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-sm font-semibold text-[#0B1536]">Akses Pengeluaran & Pembelian</p>
                      <p className="text-xs text-[#526082]">
                        Izinkan mencatat dan melihat catatan keuangan sendiri hari ini di POS. Hanya tersedia untuk Paket Pro.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Akses Pengeluaran dan Pembelian"
                    aria-checked={purchaseAccess}
                    onClick={() => setPurchaseAccess((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      purchaseAccess ? 'bg-[#013EFB]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        purchaseAccess ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="h-px bg-blue-100/80" />

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B1536]">Status Karyawan Aktif</p>
                    <p className="text-xs text-[#526082]">
                      Karyawan nonaktif tidak dapat masuk ke aplikasi operasional.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={statusAktif}
                    onClick={() => setStatusAktif((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      statusAktif ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        statusAktif ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#526082] hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#013EFB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0032CC] transition-all cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? 'Menyimpan...'
                    : editingEmployee
                    ? 'Simpan Perubahan'
                    : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
