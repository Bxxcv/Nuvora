use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Transaction {
    pub id: i64,
    pub name: String,
    pub amount: i64,
    pub created_at: String,
}

#[derive(Debug, Clone)]
pub struct Db {
    path: PathBuf,
}

fn sys_error(context: &str, error: impl std::fmt::Display) -> String {
    eprintln!("[nuvora-poc] {context}: {error}");
    format!("SYS-00: {context}. Coba lagi atau hubungi pemilik.")
}

impl Db {
    pub fn new(path: impl AsRef<Path>) -> Result<Self, String> {
        let path = path.as_ref().to_path_buf();
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| sys_error("folder database lokal gagal dibuat", e))?;
        }
        let db = Self { path };
        db.with_conn(|conn| {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS transactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    amount INTEGER NOT NULL CHECK (amount > 0),
                    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
                );",
            )
            .map_err(|e| sys_error("skema database lokal gagal disiapkan", e))
        })?;
        Ok(db)
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    fn with_conn<T>(&self, f: impl FnOnce(&Connection) -> Result<T, String>) -> Result<T, String> {
        let conn = Connection::open(&self.path)
            .map_err(|e| sys_error("database lokal tidak bisa dibuka", e))?;
        f(&conn)
    }

    pub fn add_transaction(&self, name: &str, amount: i64) -> Result<Transaction, String> {
        let name = name.trim();
        if name.is_empty() {
            return Err("POC-01: Nama transaksi wajib diisi. Isi nama lalu coba lagi.".to_string());
        }
        if name.chars().count() > 120 {
            return Err("POC-01: Nama transaksi maksimal 120 karakter. Pendekkan nama lalu coba lagi."
                .to_string());
        }
        if amount <= 0 {
            return Err("POC-01: Nominal harus angka bulat lebih dari 0. Perbaiki nominal lalu coba lagi."
                .to_string());
        }
        if amount > 1_000_000_000 {
            return Err("POC-01: Nominal terlalu besar. Isi nilai yang wajar lalu coba lagi."
                .to_string());
        }
        self.with_conn(|conn| {
            conn.execute(
                "INSERT INTO transactions (name, amount) VALUES (?1, ?2)",
                params![name, amount],
            )
            .map_err(|e| sys_error("transaksi gagal disimpan", e))?;
            let id = conn.last_insert_rowid();
            conn.query_row(
                "SELECT id, name, amount, created_at FROM transactions WHERE id = ?1",
                params![id],
                |row| {
                    Ok(Transaction {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        amount: row.get(2)?,
                        created_at: row.get(3)?,
                    })
                },
            )
            .map_err(|e| sys_error("transaksi tersimpan tetapi gagal dibaca", e))
        })
    }

    pub fn list_transactions(&self) -> Result<Vec<Transaction>, String> {
        self.with_conn(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT id, name, amount, created_at FROM transactions ORDER BY id DESC",
                )
                .map_err(|e| sys_error("daftar transaksi gagal disiapkan", e))?;
            let rows = stmt
                .query_map([], |row| {
                    Ok(Transaction {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        amount: row.get(2)?,
                        created_at: row.get(3)?,
                    })
                })
                .map_err(|e| sys_error("daftar transaksi gagal dibaca", e))?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| sys_error("baris transaksi gagal dibaca", e))?);
            }
            Ok(out)
        })
    }

    pub fn count(&self) -> Result<i64, String> {
        self.with_conn(|conn| {
            conn.query_row("SELECT COUNT(*) FROM transactions", [], |row| row.get(0))
                .map_err(|e| sys_error("jumlah transaksi gagal dihitung", e))
        })
    }
}
