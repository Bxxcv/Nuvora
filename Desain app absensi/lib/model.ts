export const DAY = 86400000,
  TTL = 90 * DAY;
export type Point = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  demo: boolean;
};
export type Entry = {
  id: string;
  day: string;
  kind: "in" | "out";
  at: number;
  point: Point;
  sample?: boolean;
  offline: boolean;
  synced?: boolean;
  syncIssue?: number;
  expires: number;
};
export type Workday = { day: string; start?: Entry; end?: Entry };
export const office: Point = {
  latitude: -6.2241,
  longitude: 106.8093,
  accuracy: null,
  demo: true,
};
export const keyDay = (time = Date.now()) =>
  new Date(time + 7 * 3600000).toISOString().slice(0, 10);
export const atNoon = (key: string) => new Date(key + "T12:00:00+07:00");
export const shiftDay = (key: string, offset: number) =>
  keyDay(atNoon(key).getTime() + offset * DAY);
export function dateText(
  key: string,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    ...opts,
  }).format(atNoon(key));
}
export const clock = (at: number, sec = false) =>
  new Date(at + 7 * 3600000).toISOString().slice(11, sec ? 19 : 16);
export function week(key: string) {
  const w = new Date(key + "T12:00:00Z").getUTCDay();
  const mon = shiftDay(key, -((w + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shiftDay(mon, i));
}
export const isWorkday = (key: string) =>
  ![0, 6].includes(new Date(key + "T12:00:00Z").getUTCDay());
export const REGULAR_START = "08:00";
function timing(r: Workday) {
  if (!r.start) return { label: "Belum absen", minutes: 0 };
  const { at, kind, day } = r.start;
  const shift = Date.parse(`${r.day}T${REGULAR_START}:00+07:00`);
  if (
    kind !== "in" ||
    day !== r.day ||
    !Number.isSafeInteger(at) ||
    !Number.isFinite(new Date(at + 7 * 3600000).getTime()) ||
    !Number.isFinite(shift) ||
    keyDay(at) !== r.day
  )
    return { label: "Waktu tidak valid", minutes: 0 };
  if (!isWorkday(r.day)) return { label: "Di luar jadwal", minutes: 0 };
  // Compare the recorded check-in, not the checkout or current clock, at minute precision.
  const minutes = Math.max(0, Math.floor((at - shift) / 60000));
  return { label: minutes ? "Terlambat" : "Tepat waktu", minutes };
}
export const lateMinutes = (r: Workday) => timing(r).minutes;
export const status = (r: Workday) => timing(r).label;
export function statusLabel(r: Workday) {
  const { minutes, label } = timing(r);
  if (minutes === 0) return label;
  const hours = Math.floor(minutes / 60),
    remaining = minutes % 60;
  return `Terlambat ${[hours ? `${hours} jam` : "", remaining ? `${remaining} menit` : ""].filter(Boolean).join(" ")}`;
}
export function group(rows: Entry[]): Workday[] {
  const m = new Map<string, Workday>();
  rows.forEach((e) => {
    const d = m.get(e.day) || { day: e.day };
    if (e.kind === "in") d.start = e;
    else d.end = e;
    m.set(e.day, d);
  });
  return [...m.values()].sort((a, b) => b.day.localeCompare(a.day));
}
export function examples() {
  let key = keyDay();
  const result: Entry[] = [];
  for (let i = 0; i < 12; i++) {
    do {
      key = shiftDay(key, -1);
    } while (!isWorkday(key));
    for (const kind of ["in", "out"] as const) {
      const t =
        kind === "in"
          ? ["07:54", "07:58", "08:06", "07:51"][i % 4]
          : ["17:05", "17:02", "17:08"][i % 3];
      const at = new Date(key + "T" + t + ":00+07:00").getTime();
      result.push({
        id: key + ":" + kind,
        day: key,
        kind,
        at,
        point: office,
        sample: true,
        offline: false,
        expires: at + TTL,
      });
    }
  }
  return result;
}
export function distance(p: Point) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((p.latitude - office.latitude) * rad) / 2) ** 2 +
    Math.cos(p.latitude * rad) *
      Math.cos(office.latitude * rad) *
      Math.sin(((p.longitude - office.longitude) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
