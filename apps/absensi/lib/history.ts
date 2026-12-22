import { atNoon, group, status, type Workday } from "./model";
import { readEvents } from "./store";

export const PAGE_SIZE = 8;
export type HistoryPage = { items: Workday[]; more: boolean };
// IDs are sortable WIB dates followed by :in / :out. Never fetch photo bodies here.
export async function historyPage(options: {
  before?: string;
  from?: string;
  to?: string;
  query: string;
  filter: string;
  signal: AbortSignal;
}): Promise<HistoryPage> {
  const { before, from, to, query, filter, signal } = options;
  const term = query.trim().toLocaleLowerCase("id-ID"),
    exact = /^\d{4}-\d{2}-\d{2}$/.test(term);
  const low = [from || "", exact ? term : ""].sort().pop()!;
  let upper = [
    before || "\uffff",
    to ? to + ";" : "\uffff",
    exact ? term + ";" : "\uffff",
  ].sort()[0];
  const format =
    term && !exact
      ? new Intl.DateTimeFormat("id-ID", {
          timeZone: "Asia/Jakarta",
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null;
  const items: Workday[] = [];
  while (low < upper && !signal.aborted) {
    const batch = await readEvents(low, upper, 64);
    if (signal.aborted) break;
    const days = group(batch),
      full = batch.length === 64;
    // The last date may be split across batches. Re-read that complete date next time.
    if (full) upper = days.pop()!.day + ";";
    for (const day of days) {
      if (filter !== "Semua" && status(day) !== filter) continue;
      if (
        term &&
        !day.day.includes(term) &&
        !format
          ?.format(atNoon(day.day))
          .toLocaleLowerCase("id-ID")
          .includes(term)
      )
        continue;
      if (items.length === PAGE_SIZE) return { items, more: true };
      items.push(day);
    }
    if (!full) break;
  }
  return { items, more: false };
}
