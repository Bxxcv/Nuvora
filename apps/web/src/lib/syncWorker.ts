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
  try {
    await getAccessToken();
  } catch {
    return 'retry';
  }
  const rpcName = (row.payload as { payment_method?: string }).payment_method === 'Kasbon'
    ? 'create_kasbon_sale'
    : 'create_sale_v3';
  let result: unknown;
  try {
    const { data, error } = await supabase.rpc(rpcName, {
      idempotency_key: row.idempotency_key,
      payload: row.payload,
    });
    if (error) throw error;
    result = data;
  } catch (err) {
    // RPC diproses server dan ditolak: tandai rejected, tampilkan pesan asli, berhenti coba ulang.
    if (err && typeof err === 'object' && typeof (err as { code?: unknown }).code === 'string') {
      const message = (err as { message?: unknown }).message ?? `HTTP ${(err as { status?: unknown }).status ?? 'unknown'}`;
      await updateOutbox(row.id, { status: 'rejected', last_error: String(message) });
      return 'rejected';
    }
    // Gangguan jaringan/transport: outbox tetap pending, coba ulang dengan backoff.
    return 'retry';
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    await updateOutbox(row.id, { status: 'rejected', last_error: 'Respons sinkronisasi tidak valid' });
    return 'rejected';
  }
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
