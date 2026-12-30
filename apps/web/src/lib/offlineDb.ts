// IndexedDB bawaan (tanpa dependency): catalog, settings, session, outbox.
// Antrean offline terkirim satu per satu; sukses baru dihapus, gagal jaringan tetap lokal.
import type { SalePayload } from './types';
export type OutboxRow = {
  id: string;
  user_id: string;
  tenant_id: string;
  idempotency_key: string;
  invoice_no: string;
  occurred_at: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'rejected' | 'sending';
  attempts: number;
  last_error: string;
  next_retry_at: number;
  created_at: string;
};

export type LocalHeld = {
  id: string;
  customer_name: string;
  table_label: string;
  items: { product_id: number; qty: number; name: string; price: number }[];
  total: number;
  payment_method: string;
  created_at: string;
};

const DB_NAME = 'nuvora-pos';
const DB_VERSION = 2;
const STORES = ['catalog', 'settings', 'session', 'outbox'] as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (db.objectStoreNames.contains('outbox') && req.transaction!.objectStore('outbox').keyPath !== 'id') db.deleteObjectStore('outbox');
      for (const name of STORES) {
        if (name !== 'outbox' && !db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => undefined;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error('Transaksi IndexedDB dibatalkan'));
  });
}

// settings/session memakai keyPath 'key'
export async function getSetting<T>(key: string): Promise<T | null> {
  try {
    const row = await tx<{ key: string; value: T }>('settings', 'readonly', (s) => s.get(key) as IDBRequest);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await tx('settings', 'readwrite', (s) => s.put({ key, value }));
}

export async function deleteSetting(key: string): Promise<void> {
  await tx('settings', 'readwrite', (s) => s.delete(key));
}

export async function saveCatalog(products: unknown[]): Promise<void> {
  try {
    await setSetting('catalog:products', products);
  } catch {
    // Katalog cache bersifat tambahan; kegagalan tulis tidak menggagalkan jualan online.
  }
}

export async function loadCatalog<T>(): Promise<T[] | null> {
  return getSetting<T[]>('catalog:products');
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function getOrCreateDevice(): Promise<{ deviceId: string; deviceCode: string }> {
  const existing = await getSetting<{ deviceId: string; deviceCode: string }>('device');
  if (existing?.deviceId && existing?.deviceCode) return existing;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 2; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  const device = { deviceId: randomId(), deviceCode: code };
  await setSetting('device', device);
  return device;
}

export async function nextInvoiceNo(deviceCode: string): Promise<string> {
  const now = new Date();
  const jakarta = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const yymmdd = `${String(jakarta.getFullYear()).slice(2)}${String(jakarta.getMonth() + 1).padStart(2, '0')}${String(jakarta.getDate()).padStart(2, '0')}`;
  const counterKey = `invoice-counter:${yymmdd}`;
  const current = (await getSetting<number>(counterKey)) ?? 0;
  const next = current + 1;
  await setSetting(counterKey, next);
  return `TRX-${yymmdd}-${deviceCode}-${String(next).padStart(4, '0')}`;
}

export async function enqueueOutbox(row: OutboxRow): Promise<void> {
  await tx('outbox', 'readwrite', (s) => s.put(row));
}

export async function saveSaleToOutbox({
  user_id,
  tenant_id,
  device_id,
  idempotency_key,
  payload,
}: {
  user_id: string;
  tenant_id: string;
  device_id: string;
  idempotency_key: string;
  payload: SalePayload;
}): Promise<string> {
  const invoiceNo = payload.invoice_no || (await nextInvoiceNo(device_id));
  const now = new Date().toISOString();
  const row: OutboxRow = {
    id: randomId(),
    user_id,
    tenant_id,
    idempotency_key,
    invoice_no: invoiceNo,
    occurred_at: payload.occurred_at || now,
    payload: {
      ...payload,
      device_id,
      invoice_no: payload.invoice_no || invoiceNo,
    },
    status: 'pending',
    attempts: 0,
    last_error: '',
    next_retry_at: 0,
    created_at: now,
  };
  await enqueueOutbox(row);
  return row.id;
}

export async function listOutbox(userId?: string): Promise<OutboxRow[]> {
  const all = await tx<OutboxRow[]>('outbox', 'readonly', (s) => s.getAll() as IDBRequest);
  return (all ?? [])
    .filter((r) => !userId || r.user_id === userId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function updateOutbox(id: string, patch: Partial<OutboxRow>): Promise<void> {
  const all = await listOutbox();
  const row = all.find((r) => r.id === id);
  if (!row) return;
  await tx('outbox', 'readwrite', (s) => s.put({ ...row, ...patch }));
}

export async function deleteOutbox(id: string): Promise<void> {
  await tx('outbox', 'readwrite', (s) => s.delete(id));
}

export async function countOutbox(userId?: string): Promise<number> {
  return (await listOutbox(userId)).length;
}

// Pesanan ditahan lokal (perangkat yang sama, per user) untuk mode offline.
function heldKey(userId: string): string {
  return `held-local:${userId}`;
}

export async function listLocalHeld(userId: string): Promise<LocalHeld[]> {
  return (await getSetting<LocalHeld[]>(heldKey(userId))) ?? [];
}

export async function saveLocalHeld(userId: string, held: LocalHeld): Promise<void> {
  const list = await listLocalHeld(userId);
  await setSetting(heldKey(userId), [held, ...list]);
}

export async function deleteLocalHeld(userId: string, id: string): Promise<void> {
  const list = await listLocalHeld(userId);
  await setSetting(heldKey(userId), list.filter((h) => h.id !== id));
}

export function makeLocalHeldId(): string {
  return `local-${randomId()}`;
}
