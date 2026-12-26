import { Platform } from "react-native";
import { pending, photo, settleSync } from "./store";
async function request(init: RequestInit) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch("/api/attendance", {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}
let enabled: boolean | undefined,
  busy = false,
  next = 0,
  fail = 0;
export async function syncQueue() {
  if (
    Platform.OS !== "web" ||
    busy ||
    Date.now() < next ||
    enabled === false ||
    !navigator.onLine
  )
    return;
  busy = true;
  let retryAfter = 0;
  try {
    const items = await pending();
    if (!items.length) return;
    if (enabled === undefined) {
      const r = await request({
        headers: { Accept: "application/json" },
      });
      if (!(r.headers.get("content-type") || "").includes("application/json")) {
        enabled = false;
        return;
      }
      if (!r.ok) throw Error();
      enabled = (await r.json()).enabled === true;
    }
    if (!enabled) return;
    for (const e of items) {
      const uri = await photo(e.id);
      const r = await request({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entry: e, photo: uri }),
      });
      if (r.status === 401) enabled = undefined;
      if ([400, 413, 422].includes(r.status)) {
        await settleSync(e, r.status);
        continue;
      }
      if (!r.ok) {
        retryAfter = Math.min(
          3600000,
          Math.max(0, Number(r.headers.get("Retry-After")) || 0) * 1000,
        );
        throw Error("sync");
      }
      if (
        !r.headers.get("content-type")?.includes("application/json") ||
        (await r.json()).saved !== true
      )
        throw Error("Missing commit acknowledgement");
      await settleSync(e);
    }
    fail = 0;
    next = Date.now() + 1000;
  } catch {
    next =
      Date.now() +
      Math.max(retryAfter, Math.min(300000, 2000 * 2 ** Math.min(++fail, 7))) +
      Math.random() * 4000;
  } finally {
    busy = false;
  }
}
