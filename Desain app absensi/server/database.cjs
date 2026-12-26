// Share a small connection pool per warm serverless instance. Use a transaction
// pooler in production to bound total connections across all instances.
const { Pool } = require("pg");
let pool;
exports.db = function db() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: 4000,
      idleTimeoutMillis: 10000,
      statement_timeout: 5000,
    });
    pool.on("error", (error) =>
      console.warn("Database connection recycled:", error.code || "closed"),
    );
  }
  return pool;
};
exports.close = async function close() {
  const current = pool;
  pool = undefined;
  await current?.end();
};
