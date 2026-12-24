import { useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCheck,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Modal } from "./Modal";
import { api } from "../lib/api";
type LeadForm = {
  name: string;
  email: string;
  business_name: string;
  phone: string;
  business_type: string;
  message: string;
  request_type: string;
};
type LeadResult = LeadForm & {
  id: string;
  access_key: string;
  created_at: string;
};
export function LeadModal({
  type,
  onClose,
}: {
  type: "question" | "privacy";
  onClose: () => void;
}) {
  const [form, setForm] = useState<LeadForm>({
    name: "",
    email: "",
    business_name: "",
    phone: "",
    business_type: "",
    message: "",
    request_type: type,
  });
  const [result, setResult] = useState<LeadResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  const update = (key: keyof LeadForm, value: string) => {
    setError("");
    setForm((prev) => ({ ...prev, [key]: value }));
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const businessName = form.business_name.trim();
    const phone = form.phone.trim();
    const businessType = form.business_type.trim();
    const message = form.message.trim();
    if (name.length < 2 || name.length > 80) {
      setError("Nama lengkap wajib diisi 2–80 karakter. Perbaiki isian lalu coba lagi. (SYS-00)");
      return;
    }
    if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Email bisnis harus berformat email yang valid, maksimal 150 karakter. Perbaiki isian lalu coba lagi. (SYS-00)");
      return;
    }
    if (businessName.length < 2 || businessName.length > 120) {
      setError("Nama bisnis wajib diisi 2–120 karakter. Perbaiki isian lalu coba lagi. (SYS-00)");
      return;
    }
    if (phone && !/^[+0-9 ()-]{8,20}$/.test(phone)) {
      setError("Nomor WhatsApp belum valid. Gunakan 8–20 karakter angka, spasi, atau tanda +, lalu coba lagi. (SYS-00)");
      return;
    }
    if (!businessType) {
      setError("Jenis bisnis wajib dipilih. Pilih salah satu lalu coba lagi. (SYS-00)");
      return;
    }
    if (message.length < 2 || message.length > 1500) {
      setError("Pertanyaan atau kebutuhan wajib diisi 2–1.500 karakter. Perbaiki isian lalu coba lagi. (SYS-00)");
      return;
    }
    if (!consent) {
      setError("Persetujuan penyimpanan data belum dicentang. Centang kotak persetujuan untuk melanjutkan. (SYS-00)");
      return;
    }
    const payload: LeadForm = {
      ...form,
      name,
      email,
      business_name: businessName,
      phone,
      business_type: businessType,
      message,
    };
    setBusy(true);
    try {
      const body =
        result && editing
          ? { ...payload, id: result.id, access_key: result.access_key }
          : payload;
      const saved = await api<LeadResult>("/api/v2/landing/leads", {
        method: result && editing ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      setResult(saved);
      setEditing(false);
      const refreshed = await api<LeadResult>(
        `/api/v2/landing/leads?id=${saved.id}&access_key=${saved.access_key}`,
      );
      setResult(refreshed);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!result) return;
    setDeleting(true);
    setError("");
    try {
      await api("/api/v2/landing/leads", {
        method: "DELETE",
        body: JSON.stringify({ id: result.id, access_key: result.access_key }),
      });
      await api(
        `/api/v2/landing/leads?id=${result.id}&access_key=${result.access_key}`,
      ).catch(() => null);
      setDeleted(true);
      setResult(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDeleting(false);
    }
  };
  const title = deleted
    ? "Permintaan telah dihapus."
    : result && !editing
      ? "Permintaan sudah tersimpan."
      : "Yuk, ngobrol tentang bisnis Anda.";
  return (
    <Modal title={title} onClose={onClose}>
      {error && (
        <div id="lead-form-error" className="form-error" role="alert">
          {error}
        </div>
      )}
      {deleted ? (
        <div className="lead-success" role="status">
          <span className="success-symbol">
            <Check size={28} />
          </span>
          <p>Permintaan dan data kontak Anda telah dihapus dari database.</p>
          <button type="button" className="button primary" onClick={onClose}>
            Kembali ke Nuvora
          </button>
        </div>
      ) : result && !editing ? (
        <div className="lead-success" role="status">
          <span className="success-symbol">
            <CheckCheck size={30} />
          </span>
          <h3>Terima kasih, {result.name.split(" ")[0]}!</h3>
          <p>
            Permintaan untuk <strong>{result.business_name}</strong> berhasil
            tersimpan. Ini adalah pencatatan permintaan kontak, bukan aktivasi
            akun otomatis.
          </p>
          <div className="confirmation-card">
            <span>NOMOR REFERENSI</span>
            <b>NV-{result.id.slice(0, 8).toUpperCase()}</b>
            <span>{result.email}</span>
          </div>
          <p className="confirmation-note">
            Belum ada email otomatis yang dikirim. Simpan nomor referensi Anda;
            data dapat diubah atau dihapus sebelum dialog ini ditutup.
          </p>
          <div className="confirmation-actions">
            <button type="button" className="button outline" onClick={() => { setEditing(true); setError(""); }}>
              <Pencil size={14} />
              Ubah data
            </button>
            <button type="button" className="button primary" onClick={onClose}>
              Selesai <Check size={15} />
            </button>
          </div>
          {confirmDelete ? (
            <div className="delete-confirm">
              <p>Hapus permintaan ini secara permanen?</p>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                type="button"
                className="danger-text"
                onClick={remove}
                disabled={deleting}
              >
                {deleting ? "Menghapus…" : "Ya, hapus permintaan"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="delete-request"
              onClick={() => { setError(""); setConfirmDelete(true); }}
            >
              <Trash2 size={12} />
              Hapus permintaan saya
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="form-intro">
            Sampaikan kebutuhan atau pertanyaan Anda. Detailnya akan tersimpan
            sebagai permintaan kontak. Untuk membuat akun usaha, daftar melalui
            Panel Merchant.
          </p>
          <form onSubmit={submit} className="lead-form" noValidate>
            <div className="form-row">
              <label htmlFor="lead-name">
                Nama lengkap <span>*</span>
                <input
                  id="lead-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  enterKeyHint="next"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lead-form-error" : undefined}
                  placeholder="Nama Anda"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label htmlFor="lead-email">
                Email bisnis <span>*</span>
                <input
                  id="lead-email"
                  name="email"
                  required
                  type="email"
                  inputMode="email"
                  maxLength={150}
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lead-form-error" : undefined}
                  placeholder="nama@bisnis.com"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </label>
            </div>
            <div className="form-row">
              <label htmlFor="lead-business-name">
                Nama bisnis <span>*</span>
                <input
                  id="lead-business-name"
                  name="business_name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="organization"
                  enterKeyHint="next"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lead-form-error" : undefined}
                  placeholder="Nama bisnis Anda"
                  value={form.business_name}
                  onChange={(e) => update("business_name", e.target.value)}
                />
              </label>
              <label htmlFor="lead-phone">
                Nomor WhatsApp <small>(opsional)</small>
                <input
                  id="lead-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  autoComplete="tel"
                  enterKeyHint="next"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lead-form-error" : undefined}
                  placeholder="08xx xxxx xxxx"
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                />
              </label>
            </div>
            <div className="form-row">
              <label htmlFor="lead-business-type">
                Jenis bisnis <span>*</span>
                <select
                  id="lead-business-type"
                  name="business_type"
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "lead-form-error" : undefined}
                  value={form.business_type}
                  onChange={(e) => update("business_type", e.target.value)}
                >
                  <option value="">Pilih jenis bisnis</option>
                  <option>Coffee shop</option>
                  <option>Restoran</option>
                  <option>Retail & toko</option>
                  <option>Salon & barbershop</option>
                  <option>Jasa & lainnya</option>
                </select>
              </label>
            </div>
            <label htmlFor="lead-message">
              Pertanyaan atau kebutuhan Anda <small>*</small>
              <textarea
                id="lead-message"
                name="message"
                rows={3}
                required
                minLength={2}
                maxLength={1500}
                autoComplete="off"
                enterKeyHint="done"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "lead-form-error" : undefined}
                placeholder="Misalnya, jumlah outlet atau kebutuhan khusus bisnis Anda…"
                value={form.message}
                onChange={(e) => update("message", e.target.value)}
              />
            </label>
            <label className="consent" htmlFor="lead-consent">
              <input
                id="lead-consent"
                name="consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => { setConsent(e.target.checked); setError(""); }}
                aria-describedby={error ? "lead-form-error" : undefined}
                required
              />
              <span>
                Saya setuju data di atas disimpan untuk mencatat permintaan
                saya. Data dapat diubah atau dihapus di halaman konfirmasi.
              </span>
            </label>
            <button type="submit" className="button primary form-submit" disabled={busy}>
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <ArrowUpRight size={17} />
              )}{" "}
              {busy
                ? "Menyimpan permintaan…"
                : editing
                  ? "Simpan perubahan"
                  : "Kirim pertanyaan"}
            </button>
            {editing && (
              <button
                type="button"
                className="text-button cancel-edit"
                onClick={() => {
                  setEditing(false);
                  if (result) setForm(result);
                }}
              >
                Batal mengubah
              </button>
            )}
            <span className="form-privacy">
              <ShieldCheck size={13} />
              Formulir ini hanya untuk pertanyaan. Pendaftaran akun dilakukan di Panel Merchant.
            </span>
          </form>
        </>
      )}
    </Modal>
  );
}
