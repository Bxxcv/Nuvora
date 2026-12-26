import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Info, Lock, PackagePlus, Plus, Trash2, Wallet, X } from 'lucide-react';
import { apiFetch, ApiRequestError } from '../lib/api';
import { digitsOnly, formatIDR, formatRibuan, isProPlan, parseRibuan } from '../lib/format';
import ErrorBanner from '../components/ErrorBanner';
import SuccessBanner from '../components/SuccessBanner';
import ConfirmDialog from '../components/ConfirmDialog';
import UpgradeModal from '../components/UpgradeModal';
import { useAuth } from '../contexts/AuthContext';
import type {
  AppError,
  Expense,
  ExpenseCategory,
  FinanceOverview,
  FinanceProduct,
  Purchase,
} from '../types/merchant';

type Period = 'today' | 'yesterday' | '7' | '14' | 'all';
type Tab = 'expenses' | 'purchases';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'yesterday', label: 'Kemarin' },
  { key: '7', label: '7 Hari' },
  { key: '14', label: '14 Hari' },
  { key: 'all', label: 'Semua' },
];

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'gaji_lembur', label: 'Gaji / Lembur' },
  { value: 'servis_alat', label: 'Servis Alat' },
  { value: 'sewa', label: 'Sewa' },
  { value: 'lain', label: 'Lainnya' },
];

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  gaji_lembur: 'Gaji / Lembur',
  servis_alat: 'Servis Alat',
  sewa: 'Sewa',
  lain: 'Lainnya',
};

const inputClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-[#0B1536] focus:border-[#013EFB] focus:bg-white focus:outline-none';
const labelClass = 'block text-xs font-semibold uppercase tracking-wide text-[#526082]';

interface ExpenseFormState {
  expense_date: string;
  category: ExpenseCategory;
  description: string;
  paid_to: string;
  amount: string;
  note: string;
}

interface PurchaseFormState {
  purchase_date: string;
  product_id: string;
  qty: string;
  unit_cost: string;
  supplier: string;
  note: string;
}

function wibDate(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 3600 * 1000 - offsetDays * 86400000).toISOString().slice(0, 10);
}

function periodRange(period: Period): { from: string; to: string } {
  const to = wibDate(0);
  if (period === 'all') return { from: '2000-01-01', to };
  if (period === 'today') return { from: to, to };
  if (period === 'yesterday') {
    const yesterday = wibDate(1);
    return { from: yesterday, to: yesterday };
  }
  return { from: wibDate(period === '7' ? 6 : 13), to };
}

function emptyExpenseForm(): ExpenseFormState {
  return { expense_date: wibDate(0), category: 'lain', description: '', paid_to: '', amount: '', note: '' };
}

function emptyPurchaseForm(): PurchaseFormState {
  return { purchase_date: wibDate(0), product_id: '', qty: '', unit_cost: '', supplier: '', note: '' };
}

function validationError(title: string, message: string, action: string): AppError {
  return { code: 'VAL-01', title, message, action };
}

function formatDate(iso: string): string {
  if (!iso) return '-';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function FormErrorBox({ error }: { error: AppError }) {
  return (
    <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{error.title}</span>
        <span className="rounded-full bg-rose-200 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">{error.code}</span>
      </div>
      <p className="mt-1 leading-relaxed">{error.message}</p>
      <p className="mt-1 leading-relaxed text-rose-700">{error.action}</p>
    </div>
  );
}

export default function KeuanganPage() {
  const { tenant } = useAuth();
  const isPro = isProPlan(tenant?.plan_name);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [tab, setTab] = useState<Tab>('expenses');
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState>(emptyExpenseForm);
  const [expenseFormError, setExpenseFormError] = useState<AppError | null>(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const expenseKeyRef = useRef<string | null>(null);

  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState<PurchaseFormState>(emptyPurchaseForm);
  const [purchaseFormError, setPurchaseFormError] = useState<AppError | null>(null);
  const [savingPurchase, setSavingPurchase] = useState(false);
  const purchaseKeyRef = useRef<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteKeyRef = useRef<{ id: number; key: string } | null>(null);

  const load = useCallback(async () => {
    if (!isPro) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { from, to } = periodRange(period);
    try {
      const res = await apiFetch<FinanceOverview>(
        `/api/v2/panel/finance?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      );
      setData(res);
      setError(null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.appError);
      } else {
        setError({
          code: 'SYNC-01',
          title: 'Gagal Memuat Data Keuangan',
          message: 'Koneksi ke server Nuvora terputus saat mengambil data keuangan.',
          action: 'Periksa jaringan lalu klik Coba Lagi.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [period, isPro]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const range = useMemo(() => periodRange(period), [period]);

  const expenses = useMemo(() => {
    const list = data?.expenses ?? [];
    if (period === 'all') return list;
    return list.filter((item) => item.expense_date >= range.from && item.expense_date <= range.to);
  }, [data, period, range]);

  const purchases = useMemo(() => {
    const list = data?.purchases ?? [];
    if (period === 'all') return list;
    return list.filter((item) => item.purchase_date >= range.from && item.purchase_date <= range.to);
  }, [data, period, range]);

  const products = useMemo<FinanceProduct[]>(() => data?.products ?? [], [data]);
  const unitByProductId = useMemo(
    () => new Map(products.map((product) => [product.id, product.unit])),
    [products]
  );

  const selectedProduct = useMemo(
    () => products.find((product) => String(product.id) === purchaseForm.product_id) || null,
    [products, purchaseForm.product_id]
  );

  const purchaseTotal = useMemo(() => {
    const qty = parseRibuan(purchaseForm.qty);
    const cost = parseRibuan(purchaseForm.unit_cost);
    return qty > 0 && cost > 0 ? qty * cost : 0;
  }, [purchaseForm.qty, purchaseForm.unit_cost]);

  const openExpenseModal = () => {
    setExpenseForm(emptyExpenseForm());
    setExpenseFormError(null);
    expenseKeyRef.current = crypto.randomUUID();
    setExpenseOpen(true);
  };

  const closeExpenseModal = () => {
    if (savingExpense) return;
    setExpenseOpen(false);
    setExpenseFormError(null);
  };

  const openPurchaseModal = () => {
    setPurchaseForm(emptyPurchaseForm());
    setPurchaseFormError(null);
    purchaseKeyRef.current = crypto.randomUUID();
    setPurchaseOpen(true);
  };

  const closePurchaseModal = () => {
    if (savingPurchase) return;
    setPurchaseOpen(false);
    setPurchaseFormError(null);
  };

  const submitExpense = async () => {
    if (savingExpense) return;
    const description = expenseForm.description.trim();
    const paidTo = expenseForm.paid_to.trim();
    const note = expenseForm.note.trim();
    const amountDigits = digitsOnly(expenseForm.amount);

    if (!expenseForm.expense_date) {
      setExpenseFormError(
        validationError('Tanggal Wajib Diisi', 'Tanggal pengeluaran belum dipilih.', 'Pilih tanggal pengeluaran lalu simpan kembali.')
      );
      return;
    }
    if (!description) {
      setExpenseFormError(
        validationError('Keterangan Wajib Diisi', 'Keterangan pengeluaran masih kosong.', 'Tulis keterangan singkat pengeluaran lalu simpan kembali.')
      );
      return;
    }
    if (description.length > 200) {
      setExpenseFormError(
        validationError('Keterangan Terlalu Panjang', 'Keterangan pengeluaran maksimal 200 karakter.', 'Persingkat keterangan lalu simpan kembali.')
      );
      return;
    }
    if (paidTo.length > 120) {
      setExpenseFormError(
        validationError('Nama Penerima Terlalu Panjang', 'Kolom dari siapa maksimal 120 karakter.', 'Persingkat nama penerima lalu simpan kembali.')
      );
      return;
    }
    if (!/^[0-9]{1,14}$/.test(amountDigits) || Number(amountDigits) <= 0) {
      setExpenseFormError(
        validationError('Nominal Tidak Valid', 'Nominal pengeluaran harus berupa angka bulat lebih dari nol.', 'Isi nominal pengeluaran tanpa titik atau koma lalu simpan kembali.')
      );
      return;
    }
    if (note.length > 500) {
      setExpenseFormError(
        validationError('Catatan Terlalu Panjang', 'Catatan atau nomor nota maksimal 500 karakter.', 'Persingkat catatan lalu simpan kembali.')
      );
      return;
    }

    const key = expenseKeyRef.current || crypto.randomUUID();
    expenseKeyRef.current = key;
    setSavingExpense(true);
    setExpenseFormError(null);
    try {
      await apiFetch('/api/v2/panel/finance', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_expense',
          idempotency_key: key,
          expense_date: expenseForm.expense_date,
          category: expenseForm.category,
          description,
          paid_to: paidTo,
          amount: amountDigits,
          note,
        }),
      });
      setExpenseOpen(false);
      expenseKeyRef.current = null;
      setTab('expenses');
      setSuccess('Pengeluaran berhasil dicatat.');
      await load();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setExpenseFormError(err.appError);
      } else {
        setExpenseFormError({
          code: 'SYNC-01',
          title: 'Gagal Menyimpan Pengeluaran',
          message: 'Koneksi ke server Nuvora terputus saat menyimpan pengeluaran.',
          action: 'Periksa jaringan lalu klik Simpan Pengeluaran kembali.',
        });
      }
    } finally {
      setSavingExpense(false);
    }
  };

  const submitPurchase = async () => {
    if (savingPurchase) return;
    const qty = parseRibuan(purchaseForm.qty);
    const costDigits = digitsOnly(purchaseForm.unit_cost);
    const unitCost = Number(costDigits);
    const supplier = purchaseForm.supplier.trim();
    const note = purchaseForm.note.trim();

    if (!purchaseForm.purchase_date) {
      setPurchaseFormError(
        validationError('Tanggal Wajib Diisi', 'Tanggal pembelian belum dipilih.', 'Pilih tanggal pembelian lalu simpan kembali.')
      );
      return;
    }
    if (!purchaseForm.product_id) {
      setPurchaseFormError(
        validationError('Produk Wajib Dipilih', 'Belum ada produk yang dipilih untuk pembelian ini.', 'Pilih produk yang dibeli lalu simpan kembali.')
      );
      return;
    }
    if (!/^[0-9]{1,10}$/.test(digitsOnly(purchaseForm.qty)) || qty <= 0 || qty > 2147483647) {
      setPurchaseFormError(
        validationError('Jumlah Tidak Valid', 'Jumlah pembelian harus bilangan bulat lebih dari nol.', 'Isi jumlah barang yang dibeli lalu simpan kembali.')
      );
      return;
    }
    if (!/^[0-9]{1,14}$/.test(costDigits) || unitCost <= 0) {
      setPurchaseFormError(
        validationError('Harga Beli Tidak Valid', 'Harga beli per unit harus berupa angka bulat lebih dari nol.', 'Isi harga beli per unit lalu simpan kembali.')
      );
      return;
    }
    if (qty * unitCost > 99999999999999) {
      setPurchaseFormError(
        validationError('Total Pembelian Terlalu Besar', 'Total pembelian melebihi batas nominal yang didukung sistem.', 'Periksa kembali jumlah dan harga beli lalu simpan ulang.')
      );
      return;
    }
    if (supplier.length > 120) {
      setPurchaseFormError(
        validationError('Nama Supplier Terlalu Panjang', 'Nama supplier maksimal 120 karakter.', 'Persingkat nama supplier lalu simpan kembali.')
      );
      return;
    }
    if (note.length > 500) {
      setPurchaseFormError(
        validationError('Catatan Terlalu Panjang', 'Catatan atau nomor nota maksimal 500 karakter.', 'Persingkat catatan lalu simpan kembali.')
      );
      return;
    }

    const key = purchaseKeyRef.current || crypto.randomUUID();
    purchaseKeyRef.current = key;
    setSavingPurchase(true);
    setPurchaseFormError(null);
    try {
      const res = await apiFetch<{ purchase?: Purchase & { stock_after?: number } }>('/api/v2/panel/finance', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_purchase',
          idempotency_key: key,
          purchase_date: purchaseForm.purchase_date,
          product_id: purchaseForm.product_id,
          qty: digitsOnly(purchaseForm.qty),
          unit_cost: costDigits,
          supplier,
          note,
        }),
      });
      const purchase = res.purchase;
      const unit = purchase ? unitByProductId.get(purchase.product_id) || 'unit' : 'unit';
      const stockAfter = purchase?.stock_after ?? (selectedProduct ? selectedProduct.stock + (purchase?.qty ?? qty) : undefined);
      setPurchaseOpen(false);
      purchaseKeyRef.current = null;
      setTab('purchases');
      setSuccess(
        purchase
          ? `Pembelian ${purchase.product_name} +${purchase.qty} ${unit} tercatat${stockAfter !== undefined ? `. Stok sekarang ${stockAfter} ${unit}` : ''}.`
          : 'Pembelian berhasil dicatat dan stok sudah ditambahkan.'
      );
      await load();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPurchaseFormError(err.appError);
      } else {
        setPurchaseFormError({
          code: 'SYNC-01',
          title: 'Gagal Menyimpan Pembelian',
          message: 'Koneksi ke server Nuvora terputus saat menyimpan pembelian.',
          action: 'Periksa jaringan lalu klik Simpan Pembelian kembali.',
        });
      }
    } finally {
      setSavingPurchase(false);
    }
  };

  const confirmDeleteExpense = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    const key =
      deleteKeyRef.current?.id === deleteTarget.id
        ? deleteKeyRef.current.key
        : crypto.randomUUID();
    deleteKeyRef.current = { id: deleteTarget.id, key };
    try {
      await apiFetch('/api/v2/panel/finance', {
        method: 'POST',
        body: JSON.stringify({
          action: 'delete_expense',
          idempotency_key: key,
          id: deleteTarget.id,
        }),
      });
      deleteKeyRef.current = null;
      setSuccess(`Pengeluaran "${deleteTarget.description}" berhasil dihapus.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteTarget(null);
      if (err instanceof ApiRequestError) {
        setError(err.appError);
      } else {
        setError({
          code: 'SYNC-01',
          title: 'Gagal Menghapus Pengeluaran',
          message: 'Koneksi ke server Nuvora terputus saat menghapus pengeluaran.',
          action: 'Periksa jaringan lalu klik Coba Lagi.',
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  const summary = data?.summary;
  const summaryCards = [
    {
      label: 'Penjualan Lunas',
      value: summary ? formatIDR(summary.sales) : '…',
      tone: 'text-[#0B1536]',
    },
    {
      label: 'Pengeluaran',
      value: summary ? formatIDR(summary.expenses) : '…',
      tone: 'text-rose-600',
    },
    {
      label: 'Pembelian Stok',
      value: summary ? formatIDR(summary.purchases) : '…',
      tone: 'text-[#013EFB]',
    },
    {
      label: 'Laba Sederhana',
      value: summary
        ? summary.profit < 0
          ? `Rugi ${formatIDR(Math.abs(summary.profit))}`
          : formatIDR(summary.profit)
        : '…',
      tone: summary && summary.profit < 0 ? 'text-rose-600' : 'text-emerald-700',
    },
  ];

  if (!isPro) {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center justify-center px-4 py-8">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200"><Lock className="h-6 w-6" /></span>
          <span className="mt-4 inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">Paket Gratis • Belum Berlangganan</span>
          <h2 className="mt-3 text-xl font-extrabold tracking-[-0.02em] text-slate-900">HPP, laba & pengeluaran tersedia di Paket Pro</h2>
          <p className="mx-auto mt-2 max-w-[440px] text-xs leading-relaxed text-slate-500">Paket Gratis tetap bisa mencatat transaksi, mengelola produk, dan melihat riwayat. Pencatatan pengeluaran, pembelian stok, dan laba sederhana masuk ke Paket Pro.</p>
          <div className="mx-auto mt-5 max-w-[360px] space-y-2 text-left">
            {['Catat pengeluaran usaha', 'Catat pembelian stok dan harga beli', 'Ringkasan laba sederhana: penjualan lunas dikurangi pengeluaran'].map((item) => (
              <div key={item} className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11.5px] font-medium text-slate-700"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{item}</div>
            ))}
          </div>
          <button type="button" onClick={() => setUpgradeOpen(true)} className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0032CC] cursor-pointer">
            Lihat Fitur Paket Pro
          </button>
        </div>
        <UpgradeModal open={upgradeOpen} currentPlan={tenant?.plan_name || 'Gratis'} onClose={() => setUpgradeOpen(false)} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1536]">Keuangan</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#526082]">
            Catat pengeluaran dan pembelian stok. Laba sederhana dihitung dari penjualan lunas dikurangi pengeluaran.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openPurchaseModal}
            className="inline-flex items-center gap-2 rounded-xl border border-[#013EFB]/20 bg-[#EBF1FF] px-4 py-2.5 text-sm font-semibold text-[#013EFB] transition hover:bg-[#DDE8FF] cursor-pointer"
          >
            <PackagePlus className="h-4 w-4" strokeWidth={1.85} />
            Catat Pembelian
          </button>
          <button
            type="button"
            onClick={openExpenseModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0032CC] cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Catat Pengeluaran
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner error={error} onRetry={() => void load()} onDismiss={() => setError(null)} />
        </div>
      )}
      {success && (
        <div className="mt-4">
          <SuccessBanner title="Keuangan Diperbarui" message={success} nextLabel="Tutup" onNext={() => setSuccess(null)} onDismiss={() => setSuccess(null)} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {PERIODS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setPeriod(item.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              period === item.key
                ? 'bg-[#013EFB] text-white'
                : 'bg-white text-[#526082] ring-1 ring-slate-200 hover:text-[#0B1536]'
            }`}
          >
            {item.label}
          </button>
        ))}
        {loading && data && <span className="ml-1 text-xs text-slate-400">Menyegarkan…</span>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#526082]">{card.label}</div>
            <div className={`mt-1 font-display text-lg font-extrabold sm:text-xl ${card.tone}`}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-2xl border border-blue-100 bg-[#F5F8FF] px-4 py-3 text-xs text-[#526082]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#013EFB]" strokeWidth={1.75} />
        <p>
          Laba sederhana = penjualan lunas − pengeluaran. Pembelian stok menambah persediaan lewat ledger stok dan tidak
          dihitung sebagai pengeluaran pada laba sederhana.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            tab === 'expenses' ? 'bg-[#0B1536] text-white' : 'bg-white text-[#526082] ring-1 ring-slate-200 hover:text-[#0B1536]'
          }`}
        >
          Pengeluaran ({expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('purchases')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            tab === 'purchases' ? 'bg-[#0B1536] text-white' : 'bg-white text-[#526082] ring-1 ring-slate-200 hover:text-[#0B1536]'
          }`}
        >
          Pembelian ({purchases.length})
        </button>
      </div>

      <div className="mt-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs">
        {tab === 'expenses' ? (
          loading && !data ? (
            <p className="py-8 text-center text-sm text-slate-500">Memuat pengeluaran…</p>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Wallet className="h-8 w-8 text-slate-300" strokeWidth={1.5} />
              <p className="text-sm font-semibold text-slate-600">Belum ada pengeluaran pada periode ini</p>
              <p className="text-xs text-slate-400">Catat pengeluaran pertama agar laba sederhana lebih akurat.</p>
              <button
                type="button"
                onClick={openExpenseModal}
                className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[#013EFB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0032CC] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Catat Pengeluaran
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Tanggal</th>
                    <th className="py-2 pr-3 font-semibold">Kategori</th>
                    <th className="py-2 pr-3 font-semibold">Keterangan</th>
                    <th className="py-2 pr-3 font-semibold">Dari Siapa</th>
                    <th className="py-2 pr-3 text-right font-semibold">Nominal</th>
                    <th className="py-2 pr-3 font-semibold">Catatan / Nota</th>
                    <th className="py-2 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((item) => (
                    <tr key={item.id} className="border-b border-slate-50 last:border-0">
                      <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">{formatDate(item.expense_date)}</td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex whitespace-nowrap rounded-full bg-[#F3F7FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#013EFB]">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#0B1536]">{item.description}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{item.paid_to || '-'}</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-[13px] font-semibold text-rose-600">
                        {formatIDR(item.amount)}
                      </td>
                      <td className="max-w-[220px] py-2.5 pr-3 text-xs text-slate-500">{item.note || '-'}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus pengeluaran ${item.description}`}
                          className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : loading && !data ? (
          <p className="py-8 text-center text-sm text-slate-500">Memuat pembelian…</p>
        ) : purchases.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <PackagePlus className="h-8 w-8 text-slate-300" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-slate-600">Belum ada pembelian pada periode ini</p>
            <p className="text-xs text-slate-400">Catat pembelian barang agar stok bertambah lewat ledger.</p>
            <button
              type="button"
              onClick={openPurchaseModal}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-[#013EFB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0032CC] cursor-pointer"
            >
              <PackagePlus className="h-3.5 w-3.5" /> Catat Pembelian
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Tanggal</th>
                  <th className="py-2 pr-3 font-semibold">Barang</th>
                  <th className="py-2 pr-3 text-right font-semibold">Qty</th>
                  <th className="py-2 pr-3 text-right font-semibold">Harga Beli</th>
                  <th className="py-2 pr-3 text-right font-semibold">Total</th>
                  <th className="py-2 pr-3 font-semibold">Supplier</th>
                  <th className="py-2 font-semibold">Catatan</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((item) => {
                  const unit = unitByProductId.get(item.product_id) || 'unit';
                  return (
                    <tr key={item.id} className="border-b border-slate-50 last:border-0">
                      <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">{formatDate(item.purchase_date)}</td>
                      <td className="py-2.5 pr-3 font-semibold text-[#0B1536]">{item.product_name || `Produk #${item.product_id}`}</td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-[13px]">
                        {item.qty} {unit}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-[13px] text-slate-600">
                        {formatIDR(item.unit_cost)}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-[13px] font-semibold text-[#013EFB]">
                        {formatIDR(item.total)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{item.supplier || '-'}</td>
                      <td className="max-w-[220px] py-2.5 text-xs text-slate-500">{item.note || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {expenseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup formulir pengeluaran"
            onClick={closeExpenseModal}
            className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-modal-title"
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="expense-modal-title" className="font-display text-lg font-bold text-[#0B1536]">Catat Pengeluaran</h2>
                <p className="mt-0.5 text-xs text-[#526082]">Pengeluaran akan mengurangi laba sederhana pada periode tanggalnya.</p>
              </div>
              <button
                type="button"
                onClick={closeExpenseModal}
                disabled={savingExpense}
                aria-label="Tutup"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {expenseFormError && <FormErrorBox error={expenseFormError} />}

            <form
              id="expense-form"
              noValidate
              onSubmit={(e) => { e.preventDefault(); void submitExpense(); }}
              className="mt-4 space-y-3.5"
            >
              <label className={labelClass}>
                Tanggal
                <input
                  name="expense_date"
                  type="date"
                  required
                  autoComplete="off"
                  value={expenseForm.expense_date}
                  onChange={(e) => { setExpenseForm((prev) => ({ ...prev, expense_date: e.target.value })); setExpenseFormError(null); }}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Kategori
                <select
                  name="expense_category"
                  value={expenseForm.category}
                  onChange={(e) => { setExpenseForm((prev) => ({ ...prev, category: e.target.value as ExpenseCategory })); setExpenseFormError(null); }}
                  className={inputClass}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className={labelClass}>
                Keterangan
                <input
                  name="description"
                  type="text"
                  autoComplete="off"
                  enterKeyHint="next"
                  value={expenseForm.description}
                  maxLength={200}
                  onChange={(e) => { setExpenseForm((prev) => ({ ...prev, description: e.target.value })); setExpenseFormError(null); }}
                  placeholder="Contoh: Sewa kios bulan Desember"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Dari Siapa
                <input
                  name="paid_to"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  value={expenseForm.paid_to}
                  maxLength={120}
                  onChange={(e) => { setExpenseForm((prev) => ({ ...prev, paid_to: e.target.value })); setExpenseFormError(null); }}
                  placeholder="Contoh: Pak Andi / Pemilik kios"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Nominal (Rp)
                <input
                  name="amount"
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="next"
                  autoComplete="off"
                  maxLength={20}
                  value={formatRibuan(expenseForm.amount)}
                  onChange={(e) => {
                    setExpenseForm((prev) => ({ ...prev, amount: digitsOnly(e.target.value).slice(0, 14) }));
                    setExpenseFormError(null);
                  }}
                  placeholder="Contoh: 500.000"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Catatan / Nota
                <textarea
                  name="expense_note"
                  autoComplete="off"
                  enterKeyHint="done"
                  rows={2}
                  value={expenseForm.note}
                  maxLength={500}
                  onChange={(e) => { setExpenseForm((prev) => ({ ...prev, note: e.target.value })); setExpenseFormError(null); }}
                  placeholder="Nomor nota atau catatan tambahan (opsional)"
                  className={inputClass}
                />
              </label>
            </form>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={closeExpenseModal}
                disabled={savingExpense}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="expense-form"
                disabled={savingExpense}
                className="flex-1 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0032CC] disabled:opacity-60 cursor-pointer"
              >
                {savingExpense ? 'Menyimpan…' : 'Simpan Pengeluaran'}
              </button>
            </div>
          </div>
        </div>
      )}

      {purchaseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup formulir pembelian"
            onClick={closePurchaseModal}
            className="absolute inset-0 bg-[#0B1536]/45 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-modal-title"
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-blue-100 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="purchase-modal-title" className="font-display text-lg font-bold text-[#0B1536]">Catat Pembelian</h2>
                <p className="mt-0.5 text-xs text-[#526082]">Pembelian barang akan menambah stok lewat ledger.</p>
              </div>
              <button
                type="button"
                onClick={closePurchaseModal}
                disabled={savingPurchase}
                aria-label="Tutup"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {purchaseFormError && <FormErrorBox error={purchaseFormError} />}

            <form
              id="purchase-form"
              noValidate
              onSubmit={(e) => { e.preventDefault(); void submitPurchase(); }}
              className="mt-4 space-y-3.5"
            >
              <label className={labelClass}>
                Tanggal
                <input
                  name="purchase_date"
                  type="date"
                  required
                  autoComplete="off"
                  value={purchaseForm.purchase_date}
                  onChange={(e) => { setPurchaseForm((prev) => ({ ...prev, purchase_date: e.target.value })); setPurchaseFormError(null); }}
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Barang
                <select
                  name="product_id"
                  value={purchaseForm.product_id}
                  onChange={(e) => { setPurchaseForm((prev) => ({ ...prev, product_id: e.target.value })); setPurchaseFormError(null); }}
                  className={inputClass}
                  disabled={products.length === 0}
                >
                  <option value="">{products.length === 0 ? 'Belum ada produk' : 'Pilih produk…'}</option>
                  {products.map((product) => (
                    <option key={product.id} value={String(product.id)}>
                      {product.name} (stok {product.stock} {product.unit})
                    </option>
                  ))}
                </select>
                {products.length === 0 && (
                  <span className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-amber-700">
                    Tambahkan produk terlebih dahulu melalui aplikasi POS atau halaman Produk.
                  </span>
                )}
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className={labelClass}>
                  Qty{selectedProduct ? ` (${selectedProduct.unit})` : ''}
                  <input
                    name="purchase_qty"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="next"
                    autoComplete="off"
                    maxLength={15}
                    value={formatRibuan(purchaseForm.qty)}
                    onChange={(e) => {
                      setPurchaseForm((prev) => ({ ...prev, qty: digitsOnly(e.target.value).slice(0, 10) }));
                      setPurchaseFormError(null);
                    }}
                    placeholder="Contoh: 12"
                    className={inputClass}
                  />
                </label>

                <label className={labelClass}>
                  Harga Beli / Unit
                  <input
                    name="unit_cost"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="next"
                    autoComplete="off"
                    maxLength={20}
                    value={formatRibuan(purchaseForm.unit_cost)}
                    onChange={(e) => {
                      setPurchaseForm((prev) => ({ ...prev, unit_cost: digitsOnly(e.target.value).slice(0, 14) }));
                      setPurchaseFormError(null);
                    }}
                    placeholder="Contoh: 8.000"
                    className={inputClass}
                  />
                </label>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F3F7FF] px-3.5 py-2.5 text-sm">
                <span className="text-[#526082]">Total pembelian</span>
                <span className="font-display text-lg font-extrabold text-[#0B1536]">{formatIDR(purchaseTotal)}</span>
              </div>

              <label className={labelClass}>
                Supplier
                <input
                  name="supplier"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  value={purchaseForm.supplier}
                  maxLength={120}
                  onChange={(e) => { setPurchaseForm((prev) => ({ ...prev, supplier: e.target.value })); setPurchaseFormError(null); }}
                  placeholder="Contoh: CV Sumber Makmur"
                  className={inputClass}
                />
              </label>

              <label className={labelClass}>
                Catatan / Nota
                <textarea
                  name="purchase_note"
                  autoComplete="off"
                  enterKeyHint="done"
                  rows={2}
                  value={purchaseForm.note}
                  maxLength={500}
                  onChange={(e) => { setPurchaseForm((prev) => ({ ...prev, note: e.target.value })); setPurchaseFormError(null); }}
                  placeholder="Nomor nota atau catatan tambahan (opsional)"
                  className={inputClass}
                />
              </label>
            </form>

            <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-100 bg-[#F5F8FF] px-3 py-2.5 text-[11px] text-[#526082]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#013EFB]" strokeWidth={1.75} />
              <p>Pembelian langsung menambah stok lewat ledger dan tidak dihitung sebagai pengeluaran pada laba sederhana.</p>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={closePurchaseModal}
                disabled={savingPurchase}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="purchase-form"
                disabled={savingPurchase || products.length === 0}
                className="flex-1 rounded-xl bg-[#013EFB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0032CC] disabled:opacity-60 cursor-pointer"
              >
                {savingPurchase ? 'Menyimpan…' : 'Simpan Pembelian'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pengeluaran?"
        description={
          deleteTarget
            ? `${deleteTarget.description} • ${formatIDR(deleteTarget.amount)}. Pengeluaran yang dihapus tidak bisa dikembalikan.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        tone="danger"
        loading={deleting}
        onConfirm={() => void confirmDeleteExpense()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
