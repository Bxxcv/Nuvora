// Integration-only: a disposable PostgreSQL cluster on loopback. No external targets.
// EPHEMERAL_PG points to an installed embedded-postgres/dist/index.js module.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto");
(async () => {
  const { default: EmbeddedPostgres } = await import(
    process.env.EPHEMERAL_PG || "embedded-postgres"
  );
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nuvora-pg-"));
  const port = 48131;
  const password = crypto.randomBytes(18).toString("hex");
  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: "postgres",
    password,
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });
  let client;
  try {
    await pg.initialise();
    await pg.start();
    client = pg.getPgClient();
    await client.connect();
    await client.query(
      fs
        .readFileSync("database/schema.sql", "utf8")
        .split("CREATE EXTENSION")[0],
    );
    process.env.DATABASE_URL = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    const handler = require("../api/attendance");
    const image =
      "data:image/jpeg;base64," +
      fs
        .readFileSync("assets/images/1796313125626_c5o1vvmto.jpg")
        .toString("base64");
    const at = Date.now(),
      day = new Date(at + 7 * 3600000).toISOString().slice(0, 10);
    const body = {
      entry: {
        id: day + ":in",
        day,
        kind: "in",
        at,
        point: { latitude: -6.2241, longitude: 106.8093, demo: true },
      },
      photo: image,
    };
    async function call(method, cookie = "") {
      const res = {
        code: 200,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        status(v) {
          this.code = v;
          return this;
        },
        json(v) {
          this.body = v;
          return this;
        },
      };
      await handler(
        { method, headers: { cookie, host: "localhost" }, body },
        res,
      );
      return res;
    }
    const sessions = await Promise.all(
      Array.from({ length: 1001 }, async () => {
        const res = await call("GET");
        return res.headers["Set-Cookie"].split(";")[0];
      }),
    );
    const start = Date.now();
    let limited = 0;
    await Promise.all(
      sessions.map(async (cookie) => {
        for (let i = 0; i < 20; i++) {
          const r = await call("POST", cookie);
          if (r.code === 200) return;
          assert.equal(r.code, 503);
          limited++;
          await new Promise((ok) => setTimeout(ok, 250 + Math.random() * 900));
        }
        throw Error("Queue did not drain");
      }),
    );
    const elapsed = Date.now() - start;
    assert.equal(
      (await client.query("SELECT count(*) FROM nuv_events")).rows[0].count,
      "1001",
    );
    assert.equal(
      (await client.query("SELECT count(*) FROM nuv_photos")).rows[0].count,
      "1001",
    );
    await call("POST", sessions[0]);
    assert.equal(
      (await client.query("SELECT count(*) FROM nuv_events")).rows[0].count,
      "1001",
    );
    assert.equal((await call("POST", "invalid")).code, 401);
    let last;
    for (let i = 0; i < 13; i++) last = await call("POST", sessions[0]);
    assert.equal(last.code, 429);
    await client.query(
      "UPDATE nuv_photos SET expires_at=now()-interval '1 second'",
    );
    assert.equal(
      (await client.query("SELECT nuv_expire_photos() AS n")).rows[0].n,
      1001,
    );
    assert.equal(
      (await client.query("SELECT count(*) FROM nuv_events")).rows[0].count,
      "1001",
    );
    console.log(
      JSON.stringify({
        passed: true,
        concurrentDemoSessions: 1001,
        uniqueCommittedEvents: 1001,
        imageRowsBeforeExpiry: 1001,
        expiryDeleted: 1001,
        rateLimit: 429,
        unauthenticated: 401,
        retriedDueToBackpressure: limited,
        elapsedMs: elapsed,
        scope:
          "local handler integration against disposable PostgreSQL, not a Vercel throughput benchmark",
      }),
    );
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await require("../server/database.cjs").close();
    await client?.end();
    await pg.stop().catch(() => {});
  }
})();
