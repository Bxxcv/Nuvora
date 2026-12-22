import { Entry, examples } from "./model";
let opening: Promise<IDBDatabase> | undefined;
function db() {
  return (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open("nuvora-workspace", 2);
    let blocked = false;
    r.onblocked = () => {
      blocked = true;
      opening = undefined;
      no(new Error("Tutup tab Nuvora lain untuk memperbarui database."));
    };
    r.onupgradeneeded = (event) => {
      const d = r.result;
      if (event.oldVersion < 1) {
        const e = d.createObjectStore("events", { keyPath: "id" });
        examples().forEach((x) => e.add(x));
        d.createObjectStore("photos", { keyPath: "id" }).createIndex(
          "expires",
          "expires",
        );
      }
      if (event.oldVersion < 2) {
        const out = d.createObjectStore("outbox");
        if (event.oldVersion > 0) {
          const cursor = r.transaction!.objectStore("events").openCursor();
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) return;
            const e = c.value as Entry;
            if (!e.sample && !e.synced) out.put(1, e.id);
            c.continue();
          };
        }
      }
    };
    r.onsuccess = () => {
      const d = r.result;
      if (blocked) {
        d.close();
        return;
      }
      d.onversionchange = () => {
        d.close();
        opening = undefined;
      };
      ok(d);
    };
    r.onerror = () => {
      opening = undefined;
      no(r.error);
    };
  }));
}
const done = (t: IDBTransaction) =>
  new Promise<void>((ok, no) => {
    t.oncomplete = () => ok();
    t.onerror = () => no(t.error);
    t.onabort = () => no(t.error || new Error("Transaksi dibatalkan"));
  });
const read = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
export async function readEvents(
  low = "",
  high = "\uffff",
  limit = 6,
): Promise<Entry[]> {
  const d = await db(),
    cap = Math.min(64, Math.max(1, limit));
  if (low >= high) return [];
  return new Promise((ok, no) => {
    const entries: Entry[] = [];
    const c = d
      .transaction("events")
      .objectStore("events")
      .openCursor(IDBKeyRange.bound(low, high, false, true), "prev");
    c.onerror = () => no(c.error);
    c.onsuccess = () => {
      const cur = c.result;
      if (cur) entries.push(cur.value);
      if (!cur || entries.length >= cap) {
        ok(entries);
        return;
      }
      cur.continue();
    };
  });
}
export async function pending(): Promise<Entry[]> {
  const d = await db();
  const ids = await read(
    d.transaction("outbox").objectStore("outbox").getAllKeys(undefined, 8),
  );
  if (!ids.length) return [];
  const events = d.transaction("events").objectStore("events");
  return (
    await Promise.all(ids.map((id) => read<Entry>(events.get(id))))
  ).filter(Boolean);
}

export async function save(e: Entry, uri: string) {
  const t = (await db()).transaction(
    ["events", "photos", "outbox"],
    "readwrite",
  );
  t.objectStore("events").add(e);
  if (!e.sample && !e.synced) t.objectStore("outbox").put(1, e.id);
  t.objectStore("photos").add({ id: e.id, uri, expires: e.expires });
  await done(t);
}
export async function photo(id: string): Promise<string | null> {
  const v = await read(
    (await db()).transaction("photos").objectStore("photos").get(id),
  );
  return v && v.expires > Date.now() ? v.uri : null;
}
export async function cleanup() {
  const t = (await db()).transaction("photos", "readwrite");
  const c = t
    .objectStore("photos")
    .index("expires")
    .openKeyCursor(IDBKeyRange.upperBound(Date.now()));
  let removed = 0;
  c.onsuccess = () => {
    if (c.result) {
      t.objectStore("photos").delete(c.result.primaryKey);
      if (++removed < 64) c.result.continue();
    }
  };
  await done(t);
}
export async function settleSync(e: Entry, issue?: number) {
  const t = (await db()).transaction(["events", "outbox"], "readwrite");
  t.objectStore("events").put({ ...e, synced: !issue, syncIssue: issue });
  t.objectStore("outbox").delete(e.id);
  await done(t);
}
