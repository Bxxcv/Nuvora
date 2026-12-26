// Optional remote store. Individual signed sessions isolate each demo employee.
const { db } = require("../server/database.cjs");
const crypto = require("crypto");
let inFlight = 0;
function sign(id) {
  return crypto
    .createHmac("sha256", process.env.SESSION_SECRET)
    .update(id)
    .digest("hex");
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const configured = !!process.env.DATABASE_URL && !!process.env.SESSION_SECRET;
  if (!configured)
    return res
      .status(req.method === "GET" ? 200 : 503)
      .json({ enabled: false });
  let m = (req.headers.cookie || "").match(
    /(?:^|; )nuvora_session=([a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/,
  );
  let uid =
    m && crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(sign(m[1])))
      ? m[1]
      : null;
  if (req.method === "GET") {
    if (!uid) {
      uid = crypto.randomUUID();
      res.setHeader(
        "Set-Cookie",
        `nuvora_session=${uid}.${sign(uid)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000`,
      );
    }
    return res.json({ enabled: true });
  }
  if (req.method !== "POST")
    return res.status(405).json({ error: "Method not allowed" });
  if (!uid) return res.status(401).json({ error: "Session required" });
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host)
    return res.status(403).json({ error: "Origin mismatch" });
  if (Number(req.headers["content-length"]) > 305000)
    return res.status(413).json({ error: "Foto terlalu besar" });
  // Shed excess requests before allocating a decoded photo or a pool connection.
  if (inFlight >= 32) {
    res.setHeader("Retry-After", "3");
    return res
      .status(503)
      .json({ error: "Antrean penuh. Coba lagi sesaat lagi." });
  }
  const { entry: e, photo } = req.body || {};
  if (
    !e ||
    !["in", "out"].includes(e.kind) ||
    !Number.isSafeInteger(e.at) ||
    e.at > Date.now() + 60000 ||
    e.at < Date.now() - 366 * 86400000 ||
    !e.point ||
    !Number.isFinite(e.point.latitude) ||
    Math.abs(e.point.latitude) > 90 ||
    !Number.isFinite(e.point.longitude) ||
    Math.abs(e.point.longitude) > 180 ||
    typeof e.point.demo !== "boolean"
  )
    return res.status(400).json({ error: "Invalid event" });
  const day = new Date(e.at + 7 * 3600000).toISOString().slice(0, 10),
    expiry = e.at + 90 * 86400000;
  if (e.day !== day || e.id !== `${day}:${e.kind}`)
    return res.status(400).json({ error: "Invalid id" });
  let bytes = null;
  if (expiry > Date.now()) {
    if (
      typeof photo !== "string" ||
      photo.length > 300025 ||
      !/^data:image\/jpeg;base64,/.test(photo)
    )
      return res.status(400).json({ error: "Invalid image" });
    bytes = Buffer.from(photo.split(",")[1], "base64");
    if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216)
      return res.status(400).json({ error: "Invalid JPEG" });
  }
  inFlight++;
  let c;
  try {
    c = await db().connect();
    await c.query("BEGIN");
    // Shared across instances, released automatically on COMMIT or ROLLBACK.
    // One non-blocking slot per writer (max. 32); never wait on a global lock.
    const slot = await c.query(
      "SELECT pg_try_advisory_xact_lock(1314276937,$1::integer) AS acquired",
      [crypto.randomInt(32)],
    );
    if (!slot.rows[0].acquired) {
      await c.query("ROLLBACK");
      res.setHeader("Retry-After", "3");
      return res
        .status(503)
        .json({ error: "Server sibuk. Catatan lokal tetap aman." });
    }
    const rate = await c.query(
      "INSERT INTO nuv_rate (employee,window_start,n) VALUES($1,date_trunc('minute',now()),1) ON CONFLICT (employee) DO UPDATE SET n=CASE WHEN nuv_rate.window_start=excluded.window_start THEN nuv_rate.n+1 ELSE 1 END,window_start=excluded.window_start RETURNING n",
      [uid],
    );
    if (rate.rows[0].n > 12) {
      await c.query("COMMIT");
      res.setHeader("Retry-After", "60");
      return res.status(429).json({ error: "Try again later" });
    }
    const r = await c.query(
      "INSERT INTO nuv_events(employee,work_day,kind,occurred_at,latitude,longitude,simulated) VALUES($1,$2,$3,to_timestamp($4),$5,$6,$7) ON CONFLICT(employee,work_day,kind) DO NOTHING RETURNING id",
      [
        uid,
        day,
        e.kind,
        e.at / 1000,
        e.point.latitude,
        e.point.longitude,
        e.point.demo,
      ],
    );
    if (r.rowCount && bytes)
      await c.query(
        "INSERT INTO nuv_photos(event_id,image,expires_at) VALUES($1,$2,to_timestamp($3))",
        [r.rows[0].id, bytes, expiry / 1000],
      );
    await c.query("COMMIT");
    return res.json({ saved: true });
  } catch {
    if (c) await c.query("ROLLBACK").catch(() => {});
    res.setHeader("Retry-After", "10");
    return res
      .status(503)
      .json({ error: "Temporarily busy; your local copy is safe" });
  } finally {
    c?.release();
    inFlight--;
  }
};
