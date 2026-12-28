use nuvora_sync_spike::{sync_pending, LocalDb};
use serde_json::json;
use std::collections::HashMap;
use std::time::Duration;

fn usage() -> String {
    "SYS-00: perintah tidak dikenal. Pakai: add|sync|status|outbox dengan opsi --data-dir dan opsi terkait."
        .to_string()
}

fn required<'a>(options: &'a HashMap<String, String>, key: &str) -> Result<&'a str, String> {
    options
        .get(key)
        .map(String::as_str)
        .ok_or_else(|| format!("SYS-00: opsi {key} wajib diisi. Contoh: {key} /tmp/nuvora-data"))
}

fn parse_usize(
    options: &HashMap<String, String>,
    key: &str,
    default: usize,
) -> Result<usize, String> {
    match options.get(key) {
        None => Ok(default),
        Some(value) => value.parse::<usize>().map_err(|_| {
            format!("SYS-00: nilai {key} harus angka bulat. Perbaiki lalu coba lagi.")
        }),
    }
}

fn parse_u64(options: &HashMap<String, String>, key: &str, default: u64) -> Result<u64, String> {
    match options.get(key) {
        None => Ok(default),
        Some(value) => value.parse::<u64>().map_err(|_| {
            format!("SYS-00: nilai {key} harus angka bulat. Perbaiki lalu coba lagi.")
        }),
    }
}

fn print_json(value: impl serde::Serialize) -> Result<(), String> {
    let line = serde_json::to_string(&value)
        .map_err(|error| format!("SYS-00: hasil gagal diformat ({error})."))?;
    println!("{line}");
    Ok(())
}

fn run() -> Result<(), String> {
    let mut args = std::env::args().skip(1);
    let command = args.next().ok_or_else(usage)?;
    let mut options = HashMap::new();
    while let Some(flag) = args.next() {
        if !flag.starts_with("--") {
            return Err(format!(
                "SYS-00: argumen tak dikenal ({flag}). Pakai format --nama nilai."
            ));
        }
        let value = args.next().ok_or_else(|| {
            format!("SYS-00: nilai untuk {flag} belum diisi. Isi nilai lalu coba lagi.")
        })?;
        options.insert(flag, value);
    }

    let data_dir = required(&options, "--data-dir")?;

    match command.as_str() {
        "add" => {
            let count = parse_usize(&options, "--count", 1)?;
            if count > 1000 {
                return Err("SYS-00: jumlah maksimal 1000 transaksi per perintah. Turunkan --count lalu coba lagi."
                    .to_string());
            }
            let outlet = options
                .get("--outlet")
                .map(String::as_str)
                .unwrap_or("outlet-1");
            let actor = options
                .get("--actor")
                .map(String::as_str)
                .unwrap_or("kasir-1");
            let mut db = LocalDb::open(data_dir)?;
            for index in 0..count {
                let name = format!("Transaksi uji {:02}", index + 1);
                db.add_sale(&name, 15000, outlet, actor)?;
            }
            let status = db.status()?;
            print_json(json!({
                "command": "add",
                "added": count,
                "local_sales": status.local_sales,
                "pending": status.pending,
                "failed": status.failed,
                "synced": status.synced,
                "needs_review": status.needs_review,
            }))
        }
        "sync" => {
            let server = required(&options, "--server")?;
            let timeout_ms = parse_u64(&options, "--timeout-ms", 1000)?.max(1);
            let max = parse_usize(&options, "--max", 1000)?.max(1);
            let db = LocalDb::open(data_dir)?;
            let summary = sync_pending(&db, server, Duration::from_millis(timeout_ms), max)?;
            print_json(json!({
                "command": "sync",
                "attempted": summary.attempted,
                "synced": summary.synced,
                "needs_review": summary.needs_review,
                "failed": summary.failed,
                "network_stopped": summary.network_stopped,
            }))
        }
        "status" => {
            let db = LocalDb::open(data_dir)?;
            print_json(db.status()?)
        }
        "outbox" => {
            let db = LocalDb::open(data_dir)?;
            print_json(db.outbox_rows()?)
        }
        _ => Err(usage()),
    }
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
