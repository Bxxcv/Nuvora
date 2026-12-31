import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, PackagePlus, Wallet } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { digitsOnly, formatRibuan, isProPlan, makeIdempotencyKey, rupiah, todayISO } from '../lib/format';
import { getOrCreateDevice } from '../lib/offlineDb';
type ExpenseCategory = 'gaji_lembur' | 'servis_alat' | 'sewa' | 'lain';

type FinanceRow = {
  id: number;
  type: 'expense' | 'purchase';
  date: string;
  createdAt: string;
  title: string;
  amount: number;
  source: 'laci' | 'pemilik';
  recordedBy: string;
};
type ExpenseRecord = { id: number; date: string; createdAt: string; title: string; amount: number; source: 'laci' | 'pemilik'; created_by: string | null };
type PurchaseRecord = { id: number; date: string; createdAt: string; product_name: string; qty: number; unit_cost: number; amount: number; source: 'laci' | 'pemilik'; created_by: string | null };
type Shift = { id: string; opening_cash: number; status: 'open' | 'closed' };
type ShiftCurrent = { shift: Shift | null; components?: { expected_cash: number }; is_pro?: boolean };

const categories: { value: ExpenseCategory; label: string }[] = [
  { value: 'gaji_lembur', label: 'Gaji / Lembur' },
  { value: 'servis_alat', label: 'Servis Alat' },
  { value: 'sewa', label: 'Sewa' },
  { value: 'lain', label: 'Lainnya' },
];

export default function KeuanganPos() {
  const { profile, access, products, connection, showError, showToast, refresh } = usePos();
  const isPro = isProPlan(access?.tenant?.plan);
  const today = todayISO();
  const [canRecord, setCanRecord] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<FinanceRow[]>([]);
  const [pageError, setPageError] = useState('');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'expense' | 'purchase'>('expense');
  const [source, setSource] = useState<'laci' | 'pemilik'>('pemilik');
  const [category, setCategory] = useState<ExpenseCategory>('lain');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [note, setNote] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [shift, setShift] = useState<Shift | null>(null);
  const [shiftLoading, setShiftLoading] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [countedCash, setCountedCash] = useState('');
  const [varianceReason, setVarianceReason] = useState('');
  const [expectedCashAfterCount, setExpectedCashAfterCount] = useState<number | null>(null);
  const [shiftSaving, setShiftSaving] = useState(false);
  const openShiftKey = useRef<string | null>(null);
  const closeShiftKey = useRef<string | null>(null);

  const loadShift = useCallback(async () => {
    if (!profile || !isPro) return null;
    setShiftLoading(true);
    try {
      const deviceId = await getOrCreateDevice();
      const { data, error } = await supabase.rpc('shift_current', { p_device_id: deviceId });
      if (error) throw error;
      const current = data as ShiftCurrent;
      setShift(current.shift);
      return current;
    } catch (error) {
      showError('Gagal memeriksa shift kas', error);
      return null;
    } finally {
      setShiftLoading(false);
    }
  }, [isPro, profile, showError]);

  useEffect(() => {
    let active = true;
    if (!profile) {
      return () => { active = false; };
    }
    void supabase.rpc('current_user_has_purchase_access').then(({ data, error }) => {
      if (!active) return;
      setPermissionLoading(false);
      if (error) {
        setCanRecord(false);
        showError('Gagal memeriksa izin keuangan', error);
        return;
      }
      setCanRecord(Boolean(data));
    });
    return () => { active = false; };
  }, [profile, showError]);

  const loadToday = useCallback(async () => {
    if (!profile || !canRecord || !isPro) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setPageError('');
    const [expenseResult, purchaseResult] = await Promise.all([
      supabase.from('expenses')
        .select('id,expense_date,description,amount,money_source,created_by,created_at')
        .eq('expense_date', today)
        .order('created_at', { ascending: false }),
      supabase.from('purchases')
        .select('id,purchase_date,product_name,qty,unit_cost,total,money_source,created_by,created_at')
        .eq('purchase_date', today)
        .order('created_at', { ascending: false }),
    ]);
    if (expenseResult.error || purchaseResult.error) {
      setPageError('Riwayat hari ini gagal dimuat dari server. Periksa koneksi lalu coba lagi. (SYNC-03)');
      setLoading(false);
      return;
    }
    const expenseRows = (expenseResult.data ?? []).map((row) => ({
      id: Number(row.id),
      date: row.expense_date,
      createdAt: row.created_at,
      title: row.description,
      amount: Number(row.amount),
      source: row.money_source as 'laci' | 'pemilik',
      created_by: row.created_by as string | null,
    })) as ExpenseRecord[];
    const purchaseRows = (purchaseResult.data ?? []).map((row) => ({
      id: Number(row.id),
      date: row.purchase_date,
      createdAt: row.created_at,
      product_name: row.product_name,
      qty: Number(row.qty),
      unit_cost: Number(row.unit_cost),
      amount: Number(row.total),
      source: row.money_source as 'laci' | 'pemilik',
      created_by: row.created_by as string | null,
    })) as PurchaseRecord[];
    const actorIds = [...new Set([...expenseRows, ...purchaseRows].map((row) => row.created_by).filter((id): id is string => Boolean(id)))];
    const actorResult = actorIds.length
      ? await supabase.from('profiles').select('user_id,full_name,email').in('user_id', actorIds)
      : { data: [], error: null };
    if (actorResult.error) {
      setPageError('Nama pencatat gagal dimuat dari server. Periksa koneksi lalu coba lagi. (SYNC-03)');
      setLoading(false);
      return;
    }
    const actorNames = new Map((actorResult.data ?? []).map((actor) => [
      actor.user_id,
      actor.full_name || actor.email || 'Karyawan',
    ]));
    const expenseItems: FinanceRow[] = expenseRows.map((row) => ({
      id: row.id,
      type: 'expense',
      date: row.date,
      createdAt: row.createdAt,
      title: row.title,
      amount: row.amount,
      source: row.source,
      recordedBy: actorNames.get(row.created_by || '') || 'Pemilik',
    }));
    const purchaseItems: FinanceRow[] = purchaseRows.map((row) => ({
      id: row.id,
      type: 'purchase',
      date: row.date,
      createdAt: row.createdAt,
      title: `${row.product_name} · ${row.qty} × ${rupiah(Number(row.unit_cost))}`,
      amount: row.amount,
      source: row.source,
      recordedBy: actorNames.get(row.created_by || '') || 'Pemilik',
    }));
    setRows([...expenseItems, ...purchaseItems].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setLoading(false);
  }, [canRecord, isPro, profile, today]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadToday(), 0);
    return () => window.clearTimeout(timer);
  }, [loadToday]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadShift(), 0);
    return () => window.clearTimeout(timer);
  }, [loadShift]);

  const totalToday = useMemo(() => rows.reduce((total, row) => total + row.amount, 0), [rows]);

  const openShift = async () => {
    if (shiftSaving) return;
    const rawOpeningCash = digitsOnly(openingCash);
    if (!/^[0-9]{1,14}$/.test(rawOpeningCash)) {
      setPageError('Isi modal awal uang di laci dengan angka 0 atau lebih. Perbaiki nominal lalu buka shift. (VAL-01)');
      return;
    }
    if (connection !== 'online') {
      setPageError('Shift belum dapat dibuka karena perangkat offline. Sambungkan internet lalu coba lagi. (SYNC-01)');
      return;
    }
    setShiftSaving(true);
    setPageError('');
    try {
      const deviceId = await getOrCreateDevice();
      const { error } = await supabase.rpc('shift_open', {
        p_device_id: deviceId,
        p_opening_cash: Number(rawOpeningCash),
        p_opened_offline: false,
        p_idempotency_key: openShiftKey.current ?? (openShiftKey.current = makeIdempotencyKey()),
      });
      if (error) throw error;
      openShiftKey.current = null;
      setOpeningCash('');
      await loadShift();
      showToast({ type: 'success', title: 'Shift dibuka', message: 'Uang di laci siap dicatat untuk perangkat ini.' });
    } catch (error) {
      if (error instanceof Error && error.message.includes('BELUM_CHECKIN')) {
        setPageError('Shift gagal dibuka karena karyawan belum check-in hari ini. Buka absensi lalu coba lagi. (SYS-00)');
      } else {
        await loadShift();
        showError('Gagal membuka shift kas', error);
      }
    } finally {
      setShiftSaving(false);
    }
  };

  const closeShift = async () => {
    if (!shift || shiftSaving) return;
    const rawCountedCash = digitsOnly(countedCash);
    if (!/^[0-9]{1,14}$/.test(rawCountedCash)) {
      setPageError('Isi hitungan uang di laci dengan angka 0 atau lebih sebelum menutup shift. (VAL-01)');
      return;
    }
    if (connection !== 'online') {
      setPageError('Shift belum dapat ditutup karena perangkat offline. Sambungkan internet lalu coba lagi. (SYNC-01)');
      return;
    }
    setShiftSaving(true);
    setPageError('');
    try {
      const current = await loadShift();
      if (!current?.shift) throw new Error('SHIFT_TIDAK_TERBUKA');
      const expected = Number(current.components?.expected_cash);
      setExpectedCashAfterCount(expected);
      if (Number(rawCountedCash) !== expected && !varianceReason.trim()) {
        setPageError(`Hitungan uang di laci berbeda dari uang seharusnya (${rupiah(expected)}). Isi alasan selisih lalu konfirmasi tutup shift. (VAL-01)`);
        return;
      }
      const { error } = await supabase.rpc('shift_close', {
        p_shift_id: current.shift.id,
        p_counted_cash: Number(rawCountedCash),
        p_variance_reason: varianceReason.trim(),
        p_handed_over_cash: null,
        p_deposited_cash: null,
        p_idempotency_key: closeShiftKey.current ?? (closeShiftKey.current = makeIdempotencyKey()),
      });
      if (error) throw error;
      closeShiftKey.current = null;
      setCountedCash('');
      setVarianceReason('');
      setExpectedCashAfterCount(null);
      await loadShift();
      showToast({ type: 'success', title: 'Shift ditutup', message: 'Hitungan uang di laci berhasil dicatat.' });
    } catch (error) {
      await loadShift();
      showError('Gagal menutup shift kas', error);
    } finally {
      setShiftSaving(false);
    }
  };

  const submit = async () => {
    if (saving || !canRecord || !isPro) return;
    if (connection !== 'online') {
      setPageError('Pencatatan keuangan memerlukan koneksi server; data belum tersimpan. Sambungkan internet lalu coba lagi. (SYNC-01)');
      return;
    }
    if (source === 'laci' && !shift) {
      setPageError('Pembelian/pengeluaran dari uang di laci memerlukan shift terbuka. Buka shift lalu coba lagi. (SYS-00)');
      return;
    }
    const rawAmount = digitsOnly(amount);
    const rawQty = digitsOnly(qty);
    const rawCost = digitsOnly(unitCost);
    if (tab === 'expense' && (!description.trim() || !/^[0-9]{1,14}$/.test(rawAmount) || Number(rawAmount) <= 0)) {
      setPageError('Isi keterangan dan nominal pengeluaran yang valid sebelum menyimpan. (VAL-01)');
      return;
    }
    if (tab === 'purchase' && (!productId || !/^[0-9]{1,10}$/.test(rawQty) || Number(rawQty) <= 0 || !/^[0-9]{1,14}$/.test(rawCost) || Number(rawCost) <= 0)) {
      setPageError('Pilih barang, isi jumlah, dan harga beli per unit yang valid sebelum menyimpan. (VAL-01)');
      return;
    }

    setSaving(true);
    setPageError('');
    try {
      const deviceId = await getOrCreateDevice();
      const idempotencyKey = makeIdempotencyKey();
      const payload = tab === 'expense'
        ? {
            expense_date: today,
            category,
            description: description.trim(),
            paid_to: paidTo.trim(),
            amount: rawAmount,
            note: note.trim(),
            money_source: source,
            device_id: deviceId,
            shift_id: source === 'laci' ? shift?.id : null,
          }
        : {
            purchase_date: today,
            product_id: productId,
            qty: rawQty,
            unit_cost: rawCost,
            supplier: supplier.trim(),
            note: note.trim(),
            money_source: source,
            device_id: deviceId,
            shift_id: source === 'laci' ? shift?.id : null,
          };
      const { error } = await supabase.rpc(
        tab === 'expense' ? 'panel_expense_create' : 'panel_purchase_create',
        { idempotency_key: idempotencyKey, payload },
      );
      if (error) throw error;
      setDescription('');
      setAmount('');
      setPaidTo('');
      setNote('');
      setProductId('');
      setQty('');
      setUnitCost('');
      setSupplier('');
      showToast({ type: 'success', title: 'Catatan keuangan tersimpan', message: tab === 'expense' ? 'Pengeluaran berhasil dicatat.' : 'Pembelian berhasil dicatat dan stok diperbarui.' });
      await Promise.all([loadToday(), refresh(true), loadShift()]);
    } catch (error) {
      if (error instanceof Error && error.message.includes('SHIFT_TIDAK_TERBUKA')) {
        setShift(null);
        setPageError(`${tab === 'expense' ? 'Pengeluaran' : 'Pembelian'} dari uang di laci gagal karena shift perangkat ini tidak terbuka. Tekan Buka shift lalu coba lagi. (SYS-00)`);
      } else {
        showError(tab === 'expense' ? 'Gagal mencatat pengeluaran' : 'Gagal mencatat pembelian', error);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isPro) {
    return (
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="card w-full max-w-lg p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="mt-3 text-lg font-bold">Pencatatan keuangan tersedia di Paket Pro</h1>
          <p className="mt-2 text-sm text-slate-500">Upgrade ke Pro untuk mencatat pengeluaran dan pembelian stok dari POS.</p>
        </div>
      </div>
    );
  }

  if (!profile || permissionLoading || loading && !canRecord) {
    return <div className="p-6 text-sm text-slate-500">Memeriksa izin pencatatan keuangan…</div>;
  }

  if (!canRecord) {
    return (
      <div className="mx-auto max-w-xl p-4 py-10 text-center">
        <Lock className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 text-lg font-bold">Akses Pengeluaran & Pembelian</h1>
        <p className="mt-2 text-sm text-slate-500">Hanya pemilik dan karyawan dengan izin Akses Pengeluaran & Pembelian yang dapat membuka halaman ini.</p>
      </div>
    );
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto p-3 sm:p-5 lg:p-7">
      <div className="mx-auto max-w-3xl space-y-4 pb-8">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Pengeluaran & Pembelian</h1>
          <p className="mt-1 text-xs text-slate-500">Catatan hari ini · {today}</p>
        </div>

        <section className="card space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Shift uang di laci</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {shiftLoading ? 'Memeriksa shift perangkat…' : shift ? `Shift aktif · modal ${rupiah(shift.opening_cash)}` : 'Belum ada shift terbuka di perangkat ini.'}
              </p>
            </div>
            {shift && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">Terbuka</span>}
          </div>
          {shift ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">Hitung uang di laci
                <input inputMode="numeric" value={formatRibuan(countedCash)} onChange={(event) => {
                  setCountedCash(digitsOnly(event.target.value).slice(0, 14));
                  setExpectedCashAfterCount(null);
                  setVarianceReason('');
                }} placeholder="Isi hitungan sebelum melihat angka seharusnya" className="input mt-1.5" />
              </label>
              {expectedCashAfterCount != null && <p className="rounded-lg bg-blue-50 p-2.5 text-xs font-semibold text-blue-800">Uang seharusnya {rupiah(expectedCashAfterCount)}.</p>}
              {expectedCashAfterCount != null && countedCash !== '' && Number(digitsOnly(countedCash)) !== expectedCashAfterCount && (
                <label className="block text-xs font-semibold text-slate-600">Alasan selisih wajib
                  <input value={varianceReason} onChange={(event) => setVarianceReason(event.target.value)} maxLength={240} placeholder="Contoh: uang dipakai membeli kebutuhan toko" className="input mt-1.5" />
                </label>
              )}
              <button type="button" onClick={() => void closeShift()} disabled={shiftSaving || shiftLoading || !countedCash} className="w-full rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50">
                {shiftSaving ? 'Memproses…' : expectedCashAfterCount != null ? 'Konfirmasi tutup shift' : 'Periksa hitungan & tutup shift'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">Modal awal
                <input inputMode="numeric" value={formatRibuan(openingCash)} onChange={(event) => setOpeningCash(digitsOnly(event.target.value).slice(0, 14))} placeholder="Rp 0" className="input mt-1.5" />
              </label>
              <button type="button" onClick={() => void openShift()} disabled={shiftSaving || shiftLoading} className="btn-primary w-full disabled:opacity-50">
                {shiftSaving ? 'Membuka…' : 'Buka shift'}
              </button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3">
          <div className="card p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Catatan Hari Ini</p>
            <p className="mt-1 text-lg font-extrabold">{rows.length}</p>
          </div>
          <div className="card p-3">
            <p className="text-[10px] font-bold uppercase text-slate-500">Total Tercatat</p>
            <p className="mt-1 text-lg font-extrabold text-blue-700">{rupiah(totalToday)}</p>
          </div>
        </div>

        <div className="card p-4">
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setTab('expense'); setPageError(''); }} className={`rounded-lg px-3 py-2 text-xs font-bold ${tab === 'expense' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              <Wallet className="mr-1 inline h-4 w-4" /> Pengeluaran
            </button>
            <button type="button" onClick={() => { setTab('purchase'); setPageError(''); }} className={`rounded-lg px-3 py-2 text-xs font-bold ${tab === 'purchase' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
              <PackagePlus className="mr-1 inline h-4 w-4" /> Pembelian
            </button>
          </div>

          {pageError && <p role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700">{pageError}</p>}

          {tab === 'expense' ? (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-600">Keterangan
                <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={200} placeholder="Contoh: beli air minum" className="input mt-1.5" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">Kategori
                  <select value={category} onChange={(event) => setCategory(event.target.value as ExpenseCategory)} className="input mt-1.5">
                    {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-600">Nominal (Rp)
                  <input inputMode="numeric" value={formatRibuan(amount)} onChange={(event) => setAmount(digitsOnly(event.target.value).slice(0, 14))} placeholder="0" className="input mt-1.5" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-600">Dari siapa (opsional)
                <input value={paidTo} onChange={(event) => setPaidTo(event.target.value)} maxLength={120} className="input mt-1.5" />
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-600">Barang
                <select value={productId} onChange={(event) => setProductId(event.target.value)} className="input mt-1.5">
                  <option value="">Pilih barang</option>
                  {products.map((product) => <option key={product.id} value={String(product.id)}>{product.name} · stok {product.stock} {product.unit}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">Jumlah
                  <input inputMode="numeric" value={formatRibuan(qty)} onChange={(event) => setQty(digitsOnly(event.target.value).slice(0, 10))} placeholder="0" className="input mt-1.5" />
                </label>
                <label className="block text-xs font-semibold text-slate-600">Harga beli / unit
                  <input inputMode="numeric" value={formatRibuan(unitCost)} onChange={(event) => setUnitCost(digitsOnly(event.target.value).slice(0, 14))} placeholder="Rp 0" className="input mt-1.5" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-600">Supplier (opsional)
                <input value={supplier} onChange={(event) => setSupplier(event.target.value)} maxLength={120} className="input mt-1.5" />
              </label>
            </div>
          )}

          <label className="mt-3 block text-xs font-semibold text-slate-600">Catatan / Nota (opsional)
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} className="input mt-1.5 py-2" />
          </label>

          <div className="mt-3">
            <span className="text-xs font-semibold text-slate-600">Sumber uang</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['laci', 'pemilik'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={source === value} onClick={() => setSource(value)} className={`rounded-lg border px-3 py-2 text-xs font-bold ${source === value ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}>
                  {value === 'laci' ? 'Uang di laci' : 'Uang pemilik'}
                </button>
              ))}
            </div>
          </div>
          {source === 'laci' && !shift && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Tanpa shift, pembelian/pengeluaran dari uang di laci tidak bisa dicatat.
              <button type="button" onClick={() => { setTab('purchase'); setPageError(''); document.querySelector('section.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="ml-1 font-bold underline">
                Buka shift
              </button>
            </div>
          )}
          <button type="button" onClick={() => void submit()} disabled={saving} className="btn-primary mt-4 w-full disabled:opacity-60">
            {saving ? 'Menyimpan…' : tab === 'expense' ? 'Simpan Pengeluaran' : 'Simpan Pembelian'}
          </button>
        </div>

        <section className="card p-4">
          <h2 className="text-sm font-bold text-slate-800">Riwayat Hari Ini</h2>
          {loading ? <p className="py-5 text-center text-xs text-slate-400">Memuat riwayat…</p> : rows.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-400">Belum ada pengeluaran atau pembelian hari ini.</p>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {rows.map((row) => (
                <div key={`${row.type}-${row.id}`} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">{row.title}</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">{row.type === 'expense' ? 'Pengeluaran' : 'Pembelian'} · {row.recordedBy} · {row.source === 'laci' ? 'uang di laci' : 'uang pemilik'}</p>
                  </div>
                  <p className="shrink-0 text-xs font-bold text-slate-800">{rupiah(row.amount)}</p>
                </div>
              ))}
            </div>
          )}
          {pageError && !loading && <button type="button" onClick={() => void loadToday()} className="mt-2 text-xs font-bold text-blue-700">Coba muat ulang</button>}
        </section>
      </div>
    </div>
  );
}
