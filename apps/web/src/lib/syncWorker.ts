// Sync worker: kirim antrean outbox lewat /api/v2/sync, satu per satu urut waktu.
// Satu worker per sesi (guard modul) untuk menghindari race.
import { deleteOutbox, listOutbox, updateOutbox } from './offlineDb';
import type { OutboxRow } from './offlineDb';
import { supabase } from './api';

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 60000;

let syncInFlight: Promise<void> | null = null;

function backoffMs(attempts: number): number {
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1));
}

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sesi tidak tersedia');
  return token;
}

type SendOutcome = 'deleted' | 'rejected' | 'retry';

async function sendRow(row: OutboxRow): Promise<SendOutcome> {
  let token: string;
  try {
    token = await getAccessToken();
  } catch {
    return 'retry';
  }
  let response: Response;
  try {
    response = await fetch('/api/v2/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        operation: 'sale.create',
        idempotency_key: row.idempotency_key,
        payload: row.payload,
      }),
    });
  } catch {
    return 'retry';
  }
  if (!response.ok) {
    if (response.status >= 400 && response.status < 500) {
      const errData = await response.json().catch(() => null) as { message?: string } | null;
      const message = errData?.message || `HTTP ${response.status}`;
      await updateOutbox(row.id, { status: 'rejected', last_error: message });
      return 'rejected';
    }
    return 'retry';
  }
  const result = (await response.json().catch(() => null)) as { ok?: boolean; sale?: unknown } | null;
  if (!result || result.ok !== true || !result.sale) return 'retry';
  await deleteOutbox(row.id);
  return 'deleted';
}

async function processRow(row: OutboxRow): Promise<void> {
  const outcome = await sendRow(row);
  if (outcome === 'deleted' || outcome === 'rejected') return;
  // Gagal jaringan/server: backoff; status tetap pending.
  const attempts = row.attempts + 1;
  if (attempts > MAX_ATTEMPTS) {
    await updateOutbox(row.id, { attempts, last_error: 'Gagal mengirim ke server', next_retry_at: 0 });
    return;
  }
  await updateOutbox(row.id, {
    attempts,
    last_error: 'Gagal menghubungi server',
    next_retry_at: Date.now() + backoffMs(attempts),
  });
}

async function run(userId?: string): Promise<void> {
  const rows = await listOutbox(userId);
  const now = Date.now();
  for (const row of rows) {
    if (row.status !== 'pending') continue;
    if (row.next_retry_at > now) continue;
    await processRow(row);
  }
}

export function syncOutboxOnce(userId?: string, onDone?: () => void): Promise<void> {
  if (syncInFlight) return syncInFlight;
  syncInFlight = run(userId)
    .then(
      () => {
        if (onDone) onDone();
      },
      () => {
        if (onDone) onDone();
      },
    )
    .finally(() => {
      syncInFlight = null;
    });
  return syncInFlight;
}
