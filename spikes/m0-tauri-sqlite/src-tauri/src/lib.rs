mod db;

pub use db::{Db, Transaction};

use serde_json::json;
use std::path::PathBuf;
use tauri::{Manager, State};

#[tauri::command]
fn add_transaction(
    db: State<'_, Db>,
    name: String,
    amount: i64,
) -> Result<Transaction, String> {
    db.add_transaction(&name, amount)
}

#[tauri::command]
fn list_transactions(db: State<'_, Db>) -> Result<Vec<Transaction>, String> {
    db.list_transactions()
}

#[tauri::command]
fn db_status(db: State<'_, Db>) -> Result<serde_json::Value, String> {
    let count = db.count()?;
    Ok(json!({
        "path": db.path().display().to_string(),
        "exists": db.path().exists(),
        "count": count,
        "engine": "SQLite (rusqlite, bundled)"
    }))
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            let db = Db::new(dir.join("nuvora-poc.db"))
                .map_err(|e| -> Box<dyn std::error::Error> { e.into() })?;
            app.manage(db);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            add_transaction,
            list_transactions,
            db_status
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan Nuvora POC");
}

pub fn selftest(mode: &str) {
    let dir = std::env::var("NUVORA_POC_DATA_DIR")
        .unwrap_or_else(|_| "/tmp/nuvora-poc-selftest".to_string());
    let db = match Db::new(PathBuf::from(dir).join("nuvora-poc.db")) {
        Ok(db) => db,
        Err(e) => {
            eprintln!("{e}");
            std::process::exit(1);
        }
    };

    match mode {
        "--poc-selftest-write" => match db.add_transaction("Transaksi uji", 15000) {
            Ok(t) => println!(
                "INSERTED id={} name={} amount={}",
                t.id, t.name, t.amount
            ),
            Err(e) => {
                eprintln!("{e}");
                std::process::exit(1);
            }
        },
        "--poc-selftest-read" => match db.list_transactions() {
            Ok(list) => {
                println!("COUNT={}", list.len());
                for t in list {
                    println!(
                        "ROW id={} name={} amount={} created_at={}",
                        t.id, t.name, t.amount, t.created_at
                    );
                }
            }
            Err(e) => {
                eprintln!("{e}");
                std::process::exit(1);
            }
        },
        "--poc-selftest-invalid" => {
            let mut ok = true;
            for (name, amount) in [("", 1000i64), ("Tes", 0i64), ("Tes", -1i64)] {
                match db.add_transaction(name, amount) {
                    Ok(_) => {
                        ok = false;
                        println!("UNEXPECTED_OK name={name:?} amount={amount}");
                    }
                    Err(e) => println!("REJECTED name={name:?} amount={amount} -> {e}"),
                }
            }
            if ok {
                println!("INVALID_OK");
            } else {
                std::process::exit(1);
            }
        }
        other => {
            eprintln!("mode selftest tidak dikenal: {other}");
            std::process::exit(2);
        }
    }
}
