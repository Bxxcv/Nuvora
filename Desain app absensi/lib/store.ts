import * as SQLite from "expo-sqlite";
import { Entry, examples } from "./model";
let opening: Promise<SQLite.SQLiteDatabase> | undefined;
function db() {
  return (opening ??= (async () => {
    const d = await SQLite.openDatabaseAsync("nuvora.db");
    await d.execAsync(
      "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, uri TEXT NOT NULL, expires INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS photos_expiry ON photos(expires);",
    );
    const n = await d.getFirstAsync<{ n: number }>(
      "SELECT count(*) AS n FROM events",
    );
    if (!n?.n)
      await d.withExclusiveTransactionAsync(async (tx) => {
        for (const e of examples())
          await tx.runAsync(
            "INSERT OR IGNORE INTO events VALUES (?,?)",
            e.id,
            JSON.stringify(e),
          );
      });
    return d;
  })());
}
export async function readEvents(
  low = "",
  high = "\uffff",
  limit = 6,
): Promise<Entry[]> {
  return (
    await (
      await db()
    ).getAllAsync<{ body: string }>(
      "SELECT body FROM events WHERE id >= ? AND id < ? ORDER BY id DESC LIMIT ?",
      low,
      high,
      Math.min(64, Math.max(1, limit)),
    )
  ).map((r) => JSON.parse(r.body));
}
// Native demo data stays on device; the web adapter owns the remote outbox.
export async function pending(): Promise<Entry[]> {
  return [];
}

export async function save(e: Entry, uri: string) {
  await (
    await db()
  ).withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync(
      "INSERT INTO events VALUES (?,?)",
      e.id,
      JSON.stringify(e),
    );
    await tx.runAsync(
      "INSERT INTO photos VALUES (?,?,?)",
      e.id,
      uri,
      e.expires,
    );
  });
}
export async function photo(id: string) {
  const p = await (
    await db()
  ).getFirstAsync<{ uri: string }>(
    "SELECT uri FROM photos WHERE id=? AND expires>?",
    id,
    Date.now(),
  );
  return p?.uri || null;
}
export async function cleanup() {
  await (
    await db()
  ).runAsync(
    "DELETE FROM photos WHERE id IN (SELECT id FROM photos WHERE expires<=? ORDER BY expires LIMIT 64)",
    Date.now(),
  );
}
export async function settleSync(e: Entry, issue?: number) {
  await (
    await db()
  ).runAsync(
    "UPDATE events SET body=? WHERE id=?",
    JSON.stringify({ ...e, synced: !issue, syncIssue: issue }),
    e.id,
  );
}
