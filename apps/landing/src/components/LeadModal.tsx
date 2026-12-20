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
import type { Plan } from "../types";
type LeadForm = {
  name: string;
  email: string;
  business_name: string;
  phone: string;
  business_type: string;
  plan: string;
  message: string;
  request_type: string;
};
type LeadResult = LeadForm & {
  id: string;
  access_key: string;
  created_at: string;
};
export function LeadModal({
  plan,
  type,
  plans,
  onClose,
}: {
  plan: string;
  type: string;
  plans: Plan[];
  onClose: () => void;
}) {
  const [form, setForm] = useState<LeadForm>({
    name: "",
    email: "",
    business_name: "",
    phone: "",
    business_type: "",
    plan,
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
  const update = (key: keyof LeadForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || !form.business_name.trim()) {
      setError("Nama dan nama bisnis wajib diisi. Lengkapi isian lalu coba lagi. (SYS-00)");
      return;
    }
    if (form.phone && !/^[+0-9 ()-]{8,20}$/.test(form.phone)) {
      setError("Nomor WhatsApp belum valid. Gunakan 8–20 karakter angka, spasi, atau tanda +, lalu coba lagi. (SYS-00)");
      return;
    }
    if (!consent) {
      setError("Persetujuan penyimpanan data belum dicentang. Centang kotak persetujuan untuk melanjutkan. (SYS-00)");
      return;
    }
    setBusy(true);
    try {
      const body =
        result && editing
          ? { ...form, id: result.id, access_key: result.access_key }
          : form;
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
      ? "Langkah pertama, sudah beres."
      : type === "signup"
        ? "Mulai cerita baru bisnis Anda."
        : "Yuk, ngobrol tentang bisnis Anda.";
  return (
    <Modal title={title} onClose={onClose}>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {deleted ? (
        <div className="lead-success">
          <span className="success-symbol">
            <Check size={28} />
          </span>
          <p>Permintaan dan data kontak Anda telah dihapus dari database.</p>
          <button className="button primary" onClick={onClose}>
            Kembali ke Nuvora
          </button>
        </div>
      ) : result && !editing ? (
        <div className="lead-success">
          <span className="success-symbol">
            <CheckCheck size={30} />
          </span>
          <h3>Terima kasih, {result.name.split(" ")[0]}!</h3>
          <p>
            Permintaan untuk <strong>{result.business_name}</strong> berhasil
            tersimpan. Ini adalah pencatatan minat, bukan aktivasi akun
            otomatis.
          </p>
          <div className="confirmation-card">
            <span>NOMOR REFERENSI</span>
            <b>NV-{result.id.slice(0, 8).toUpperCase()}</b>
            <span>{result.email}</span>
            {result.plan && <small>Pilihan paket: {result.plan}</small>}
          </div>
          <p className="confirmation-note">
            Belum ada email otomatis yang dikirim. Simpan nomor referensi Anda;
            data dapat diubah atau dihapus sebelum dialog ini ditutup.
          </p>
          <div className="confirmation-actions">
            <button className="button outline" onClick={() => setEditing(true)}>
              <Pencil size={14} />
              Ubah data
            </button>
            <button className="button primary" onClick={onClose}>
              Selesai <Check size={15} />
            </button>
          </div>
          {confirmDelete ? (
            <div className="delete-confirm">
              <p>Hapus permintaan ini secara permanen?</p>
              <button
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                className="danger-text"
                onClick={remove}
                disabled={deleting}
              >
                {deleting ? "Menghapus…" : "Ya, hapus permintaan"}
              </button>
            </div>
          ) : (
            <button
              className="delete-request"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={12} />
              Hapus permintaan saya
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="form-intro">
            {type === "signup"
              ? "Catat minat akun gratis Nuvora. Ceritakan sedikit tentang bisnis Anda; ini pencatatan minat, bukan aktivasi akun otomatis."
              : "Sampaikan kebutuhan atau pertanyaan Anda. Detailnya akan tersimpan sebagai permintaan kontak."}
          </p>
          <form onSubmit={submit} className="lead-form">
            <div className="form-row">
              <label>
                Nama lengkap <span>*</span>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Nama Anda"
                  value={form.name}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Email bisnis <span>*</span>
                <input
                  required
                  type="email"
                  maxLength={150}
                  autoComplete="email"
                  placeholder="nama@bisnis.com"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Nama bisnis <span>*</span>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="organization"
                  placeholder="Nama bisnis Anda"
                  value={form.business_name}
                  onChange={(e) => update("business_name", e.target.value)}
                />
              </label>
              <label>
                Nomor WhatsApp <small>(opsional)</small>
                <input
                  type="tel"
                  maxLength={20}
                  autoComplete="tel"
                  placeholder="08xx xxxx xxxx"
                  value={form.phone}
                  onChange={(e) => update("phone", e.target.value)}
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Jenis bisnis <span>*</span>
                <select
                  required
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
              <label>
                Pilihan paket
                <select
                  value={form.plan}
                  onChange={(e) => update("plan", e.target.value)}
                >
                  <option value="">Bantu saya memilih</option>
                  {plan && !plans.some((p) => p.name === plan) && (
                    <option value={plan}>{plan}</option>
                  )}
                  {plans.map((p) => (
                    <option key={p.name}>{p.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              {type === "signup"
                ? "Ada yang ingin diceritakan?"
                : "Pertanyaan atau kebutuhan Anda"}{" "}
              <small>{type === "signup" ? "(opsional)" : "*"}</small>
              <textarea
                rows={3}
                required={type !== "signup"}
                maxLength={1500}
                placeholder="Misalnya, jumlah outlet atau kebutuhan khusus bisnis Anda…"
                value={form.message}
                onChange={(e) => update("message", e.target.value)}
              />
            </label>
            <label className="consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
              />
              <span>
                Saya setuju data di atas disimpan untuk mencatat permintaan
                saya. Data dapat diubah atau dihapus di halaman konfirmasi.
              </span>
            </label>
            <button className="button primary form-submit" disabled={busy}>
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <ArrowUpRight size={17} />
              )}{" "}
              {busy
                ? "Menyimpan permintaan…"
                : editing
                  ? "Simpan perubahan"
                  : type === "signup"
                    ? "Catat minat akun gratis"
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
              Tidak ada penagihan di formulir ini. Paket Gratis tanpa kartu kredit.
            </span>
          </form>
        </>
      )}
    </Modal>
  );
}
