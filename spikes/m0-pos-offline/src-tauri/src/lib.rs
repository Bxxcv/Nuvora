pub mod client;
pub mod db;
pub mod hash;
pub mod mock_server;
pub mod sync;

pub use db::{LocalDb, Sale, SaleView, Status};
pub use mock_server::MockServer;
pub use sync::{sync_pending, SyncSummary};

use serde::Serialize;
use std::path::PathBuf;
use std::time::Duration;
use tauri::{Manager, State};

const OUTLET_ID: &str = "outlet-1";
const ACTOR_ID: &str = "kasir-1";

struct AppState {
    data_dir: PathBuf,
}

#[derive(Serialize)]
struct DbInfo {
    path: String,
    engine: &'static str,
    filename: &'static str,
}

#[derive(Serialize)]
struct AddSummary {
    added: usize,
    status: Status,
}

fn open_db(state: &AppState) -> Result<LocalDb, String> {
    LocalDb::open(&state.data_dir)
}

#[tauri::command]
fn add_sale(state: State<'_, AppState>, name: String, amount: i64) -> Result<Sale, String> {
    let mut db = open_db(&state)?;
    db.add_sale(&name, amount, OUTLET_ID, ACTOR_ID)
}

#[tauri::command]
fn add_test_sales(state: State<'_, AppState>, count: usize) -> Result<AddSummary, String> {
    if count == 0 || count > 500 {
        return Err(
            "POC-01: jumlah transaksi uji harus 1 sampai 500. Perbaiki lalu coba lagi.".to_string(),
        );
    }
    let mut db = open_db(&state)?;
    for index in 1..=count {
        db.add_sale(
            &format!("Transaksi uji {index:02}"),
            15_000,
            OUTLET_ID,
            ACTOR_ID,
        )?;
    }
    let status = db.status()?;
    Ok(AddSummary {
        added: count,
        status,
    })
}

#[tauri::command]
fn list_sales(state: State<'_, AppState>) -> Result<Vec<SaleView>, String> {
    open_db(&state)?.list_sales()
}

#[tauri::command]
fn get_status(state: State<'_, AppState>) -> Result<Status, String> {
    open_db(&state)?.status()
}

#[tauri::command]
fn get_db_info(state: State<'_, AppState>) -> Result<DbInfo, String> {
    let db = open_db(&state)?;
    Ok(DbInfo {
        path: db.path().display().to_string(),
        engine: "SQLite (rusqlite, bundled)",
        filename: "nuvora-pos.db",
    })
}

#[tauri::command]
fn sync_now(state: State<'_, AppState>, url: String, timeout: u64) -> Result<SyncSummary, String> {
    let db = open_db(&state)?;
    let timeout = Duration::from_millis(timeout.clamp(1, 30_000));
    sync_pending(&db, &url, timeout, 1000)
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = match std::env::var_os("NUVORA_POC_DATA_DIR") {
                Some(dir) if !dir.is_empty() => PathBuf::from(dir),
                _ => app.path().app_data_dir()?.join("m0-pos-offline"),
            };
            LocalDb::open(&data_dir).map_err(|e| -> Box<dyn std::error::Error> { e.into() })?;
            app.manage(AppState { data_dir });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            add_sale,
            add_test_sales,
            list_sales,
            get_status,
            get_db_info,
            sync_now
        ])
        .run(tauri::generate_context!())
        .expect("gagal menjalankan Nuvora POS Offline POC");
}
