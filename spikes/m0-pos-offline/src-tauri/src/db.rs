use crate::hash::sha256_hex;
use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

static SALE_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Serialize)]
pub struct Sale {
    pub id: i64,
    pub client_sale_id: String,
    pub outlet_id: String,
    pub actor_id: String,
    pub operation: String,
    pub name: String,
    pub amount: i64,
    pub occurred_at_ms: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct OutboxRow {
    pub id: i64,
    pub sale_id: i64,
    pub idem_key: String,
    pub request_hash: String,
    pub payload: String,
    pub state: String,
    pub attempts: i64,
    pub last_error: Option<String>,
    pub server_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Status {
    pub local_sales: i64,
    pub local_amount: i64,
    pub outbox_total: i64,
    pub pending: i64,
    pub failed: i64,
    pub needs_review: i64,
    pub synced: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct SaleView {
    pub id: i64,
    pub name: String,
    pub amount: i64,
    pub occurred_at_ms: i64,
    pub state: String,
    pub attempts: i64,
    pub last_error: Option<String>,
    pub server_id: Option<String>,
}

#[derive(Serialize)]
struct SalePayload<'a> {
    client_sale_id: &'a str,
    outlet_id: &'a str,
    actor_id: &'a str,
    operation: &'a str,
    name: &'a str,
    amount: i64,
    occurred_at_ms: i64,
}

pub struct LocalDb {
    conn: Connection,
    path: PathBuf,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

fn sys_error(context: &str, error: impl std::fmt::Display) -> String {
    eprintln!("[nuvora-pos-offline] {context}: {error}");
    format!("SYS-00: {context}. Coba lagi atau hubungi pemilik.")
}

impl LocalDb {
    pub fn open(data_dir: impl AsRef<Path>) -> Result<Self, String> {
        let dir = data_dir.as_ref();
        std::fs::create_dir_all(dir)
            .map_err(|e| sys_error("folder database lokal gagal dibuat", e))?;
        let path = dir.join("nuvora-pos.db");
        let conn = Connection::open(&path)
            .map_err(|e| sys_error("database lokal tidak bisa dibuka", e))?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA synchronous=FULL;
             PRAGMA foreign_keys=ON;
             PRAGMA busy_timeout=5000;
             CREATE TABLE IF NOT EXISTS sales (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 client_sale_id TEXT NOT NULL UNIQUE,
                 outlet_id TEXT NOT NULL,
                 actor_id TEXT NOT NULL,
                 operation TEXT NOT NULL,
                 name TEXT NOT NULL,
                 amount INTEGER NOT NULL CHECK (amount > 0),
                 occurred_at_ms INTEGER NOT NULL,
                 created_at_ms INTEGER NOT NULL
             );
             CREATE TABLE IF NOT EXISTS outbox (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 sale_id INTEGER NOT NULL UNIQUE REFERENCES sales(id),
                 idem_key TEXT NOT NULL UNIQUE,
                 request_hash TEXT NOT NULL,
                 payload TEXT NOT NULL,
                 state TEXT NOT NULL CHECK (state IN ('pending','failed','synced','needs_review')),
                 attempts INTEGER NOT NULL DEFAULT 0,
                 last_error TEXT,
                 server_id TEXT,
                 created_at_ms INTEGER NOT NULL,
                 updated_at_ms INTEGER NOT NULL
             );
             CREATE INDEX IF NOT EXISTS idx_outbox_state ON outbox(state, id);",
        )
        .map_err(|e| sys_error("skema database lokal gagal disiapkan", e))?;
        Ok(Self { conn, path })
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    pub fn add_sale(
        &mut self,
        name: &str,
        amount: i64,
        outlet_id: &str,
        actor_id: &str,
    ) -> Result<Sale, String> {
        let name = name.trim();
        if name.is_empty() {
            return Err("POC-01: Nama transaksi wajib diisi. Isi nama lalu coba lagi.".to_string());
        }
        if name.chars().count() > 120 {
            return Err(
                "POC-01: Nama transaksi maksimal 120 karakter. Pendekkan nama lalu coba lagi."
                    .to_string(),
            );
        }
        if amount <= 0 || amount > 1_000_000_000 {
            return Err("POC-01: Nominal harus angka bulat 1 sampai 1.000.000.000. Perbaiki nominal lalu coba lagi."
                .to_string());
        }
        if outlet_id.trim().is_empty() || actor_id.trim().is_empty() {
            return Err("POC-01: Outlet dan aktor wajib diisi. Perbaiki konteks sinkronisasi lalu coba lagi."
                .to_string());
        }

        let occurred_at_ms = now_ms();
        let seq = SALE_SEQ.fetch_add(1, Ordering::Relaxed);
        let client_sale_id = format!(
            "{}-{}-{}-{}-{}",
            outlet_id,
            actor_id,
            std::process::id(),
            occurred_at_ms,
            seq
        );
        let operation = "sale.create";
        let idem_key = format!("{outlet_id}:{actor_id}:{operation}:{client_sale_id}");

        let payload = SalePayload {
            client_sale_id: &client_sale_id,
            outlet_id,
            actor_id,
            operation,
            name,
            amount,
            occurred_at_ms,
        };
        let payload = serde_json::to_string(&payload)
            .map_err(|e| sys_error("payload transaksi gagal dibuat", e))?;
        let request_hash = sha256_hex(payload.as_bytes());
        let created_at_ms = now_ms();

        let tx = self
            .conn
            .transaction()
            .map_err(|e| sys_error("transaksi lokal gagal dimulai", e))?;
        tx.execute(
            "INSERT INTO sales (client_sale_id, outlet_id, actor_id, operation, name, amount, occurred_at_ms, created_at_ms)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                client_sale_id,
                outlet_id,
                actor_id,
                operation,
                name,
                amount,
                occurred_at_ms,
                created_at_ms
            ],
        )
        .map_err(|e| sys_error("transaksi lokal gagal disimpan", e))?;
        let sale_id = tx.last_insert_rowid();
        tx.execute(
            "INSERT INTO outbox (sale_id, idem_key, request_hash, payload, state, attempts, created_at_ms, updated_at_ms)
             VALUES (?1, ?2, ?3, ?4, 'pending', 0, ?5, ?5)",
            params![sale_id, idem_key, request_hash, payload, created_at_ms],
        )
        .map_err(|e| sys_error("outbox gagal disimpan", e))?;
        tx.commit()
            .map_err(|e| sys_error("transaksi lokal dan outbox gagal di-commit", e))?;

        Ok(Sale {
            id: sale_id,
            client_sale_id,
            outlet_id: outlet_id.to_string(),
            actor_id: actor_id.to_string(),
            operation: operation.to_string(),
            name: name.to_string(),
            amount,
            occurred_at_ms,
        })
    }

    pub fn status(&self) -> Result<Status, String> {
        let count = |sql: &str| -> Result<i64, String> {
            self.conn
                .query_row(sql, [], |row| row.get(0))
                .map_err(|e| sys_error("status database gagal dibaca", e))
        };
        let local_amount = self
            .conn
            .query_row("SELECT COALESCE(SUM(amount), 0) FROM sales", [], |row| {
                row.get(0)
            })
            .map_err(|e| sys_error("total nominal lokal gagal dibaca", e))?;
        Ok(Status {
            local_sales: count("SELECT COUNT(*) FROM sales")?,
            local_amount,
            outbox_total: count("SELECT COUNT(*) FROM outbox")?,
            pending: count("SELECT COUNT(*) FROM outbox WHERE state = 'pending'")?,
            failed: count("SELECT COUNT(*) FROM outbox WHERE state = 'failed'")?,
            needs_review: count("SELECT COUNT(*) FROM outbox WHERE state = 'needs_review'")?,
            synced: count("SELECT COUNT(*) FROM outbox WHERE state = 'synced'")?,
        })
    }

    pub fn list_sales(&self) -> Result<Vec<SaleView>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT s.id, s.name, s.amount, s.occurred_at_ms, o.state, o.attempts, o.last_error, o.server_id
                 FROM sales s JOIN outbox o ON o.sale_id = s.id
                 ORDER BY s.id DESC",
            )
            .map_err(|e| sys_error("daftar transaksi lokal gagal disiapkan", e))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SaleView {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    amount: row.get(2)?,
                    occurred_at_ms: row.get(3)?,
                    state: row.get(4)?,
                    attempts: row.get(5)?,
                    last_error: row.get(6)?,
                    server_id: row.get(7)?,
                })
            })
            .map_err(|e| sys_error("daftar transaksi lokal gagal dibaca", e))?;
        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| sys_error("baris transaksi lokal gagal dibaca", e))?);
        }
        Ok(out)
    }

    pub fn outbox_rows(&self) -> Result<Vec<OutboxRow>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, sale_id, idem_key, request_hash, payload, state, attempts, last_error, server_id
                 FROM outbox ORDER BY id ASC",
            )
            .map_err(|e| sys_error("daftar outbox gagal disiapkan", e))?;
        let rows = stmt
            .query_map([], |row| {
                Ok(OutboxRow {
                    id: row.get(0)?,
                    sale_id: row.get(1)?,
                    idem_key: row.get(2)?,
                    request_hash: row.get(3)?,
                    payload: row.get(4)?,
                    state: row.get(5)?,
                    attempts: row.get(6)?,
                    last_error: row.get(7)?,
                    server_id: row.get(8)?,
                })
            })
            .map_err(|e| sys_error("daftar outbox gagal dibaca", e))?;
        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| sys_error("baris outbox gagal dibaca", e))?);
        }
        Ok(out)
    }

    pub fn pending_rows(&self, limit: usize) -> Result<Vec<OutboxRow>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, sale_id, idem_key, request_hash, payload, state, attempts, last_error, server_id
                 FROM outbox WHERE state IN ('pending','failed') ORDER BY id ASC LIMIT ?1",
            )
            .map_err(|e| sys_error("antrean outbox gagal disiapkan", e))?;
        let rows = stmt
            .query_map(params![limit as i64], |row| {
                Ok(OutboxRow {
                    id: row.get(0)?,
                    sale_id: row.get(1)?,
                    idem_key: row.get(2)?,
                    request_hash: row.get(3)?,
                    payload: row.get(4)?,
                    state: row.get(5)?,
                    attempts: row.get(6)?,
                    last_error: row.get(7)?,
                    server_id: row.get(8)?,
                })
            })
            .map_err(|e| sys_error("antrean outbox gagal dibaca", e))?;
        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| sys_error("baris outbox gagal dibaca", e))?);
        }
        Ok(out)
    }

    pub fn mark_attempt(&self, id: i64) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE outbox SET attempts = attempts + 1, updated_at_ms = ?1 WHERE id = ?2",
                params![now_ms(), id],
            )
            .map_err(|e| sys_error("percobaan sync gagal dicatat", e))?;
        Ok(())
    }

    pub fn mark_synced(&self, id: i64, server_id: &str) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE outbox SET state = 'synced', server_id = ?1, last_error = NULL, updated_at_ms = ?2 WHERE id = ?3",
                params![server_id, now_ms(), id],
            )
            .map_err(|e| sys_error("status tersinkron gagal disimpan", e))?;
        Ok(())
    }

    pub fn mark_failed(&self, id: i64, error: &str) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE outbox SET state = 'failed', last_error = ?1, updated_at_ms = ?2 WHERE id = ?3",
                params![error, now_ms(), id],
            )
            .map_err(|e| sys_error("status gagal sync gagal disimpan", e))?;
        Ok(())
    }

    pub fn mark_needs_review(&self, id: i64, error: &str) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE outbox SET state = 'needs_review', last_error = ?1, updated_at_ms = ?2 WHERE id = ?3",
                params![error, now_ms(), id],
            )
            .map_err(|e| sys_error("status needs_review gagal disimpan", e))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(label: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!(
            "nuvora-sync-unit-{}-{}-{}",
            std::process::id(),
            now_ms(),
            label
        ));
        path
    }

    fn cleanup(dir: &Path) {
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn transaksi_lokal_dan_outbox_tersimpan_bersama() {
        let dir = temp_dir("normal");
        let mut db = LocalDb::open(&dir).unwrap();
        let sale = db
            .add_sale("Kopi susu", 15000, "outlet-1", "kasir-1")
            .unwrap();
        assert!(sale.id > 0);

        let status = db.status().unwrap();
        assert_eq!(status.local_sales, 1);
        assert_eq!(status.outbox_total, 1);
        assert_eq!(status.pending, 1);

        let rows = db.outbox_rows().unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].sale_id, sale.id);
        assert_eq!(rows[0].request_hash.len(), 64);
        assert!(rows[0].idem_key.contains("outlet-1:kasir-1:sale.create:"));

        drop(db);
        cleanup(&dir);
    }

    #[test]
    fn kegagalan_outbox_membatalkan_transaksi_lokal() {
        let dir = temp_dir("atomic");
        let mut db = LocalDb::open(&dir).unwrap();
        db.conn
            .execute_batch(
                "CREATE TRIGGER fail_outbox BEFORE INSERT ON outbox
                 BEGIN SELECT RAISE(ABORT, 'injected outbox failure'); END;",
            )
            .unwrap();

        let error = db
            .add_sale("Kopi susu", 15000, "outlet-1", "kasir-1")
            .unwrap_err();
        assert!(error.contains("SYS-00"), "error tak terduga: {error}");

        let sales: i64 = db
            .conn
            .query_row("SELECT COUNT(*) FROM sales", [], |row| row.get(0))
            .unwrap();
        let outbox: i64 = db
            .conn
            .query_row("SELECT COUNT(*) FROM outbox", [], |row| row.get(0))
            .unwrap();
        assert_eq!(sales, 0);
        assert_eq!(outbox, 0);

        drop(db);
        cleanup(&dir);
    }
}
