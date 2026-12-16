use crate::client::{validate_local_url, ApiClient};
use crate::db::LocalDb;
use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

#[derive(Debug, Default, Serialize)]
pub struct SyncSummary {
    pub attempted: usize,
    pub synced: usize,
    pub needs_review: usize,
    pub failed: usize,
    pub network_stopped: bool,
}

fn json_value(body: &str) -> Value {
    serde_json::from_str(body).unwrap_or(Value::Null)
}

fn server_id(body: &str) -> Option<String> {
    json_value(body)
        .get("server_id")
        .and_then(|value| value.as_str())
        .map(str::to_string)
}

fn message(body: &str) -> String {
    let value = json_value(body);
    value
        .get("message")
        .and_then(|item| item.as_str())
        .or_else(|| value.get("error").and_then(|item| item.as_str()))
        .unwrap_or("server tidak memberi alasan")
        .chars()
        .take(200)
        .collect()
}

pub fn sync_pending(
    db: &LocalDb,
    base_url: &str,
    timeout: Duration,
    max: usize,
) -> Result<SyncSummary, String> {
    validate_local_url(base_url)?;
    let rows = db.pending_rows(max)?;
    let client = ApiClient::new(base_url, timeout);
    let mut summary = SyncSummary::default();

    for row in rows {
        summary.attempted += 1;
        db.mark_attempt(row.id)?;

        match client.create_transaction(&row.idem_key, &row.request_hash, &row.payload) {
            Ok(response) if (200..300).contains(&response.status) => {
                let Some(server_id) = server_id(&response.body) else {
                    let error = "SYNC-03: server mengirim ACK tanpa server_id. Data tetap lokal; coba sync lagi.";
                    db.mark_failed(row.id, error)?;
                    summary.failed += 1;
                    break;
                };
                db.mark_synced(row.id, &server_id)?;
                summary.synced += 1;
            }
            Ok(response) if response.status == 409 => {
                let error = format!(
                    "SYNC-02: server menolak sebagai konflik: {}. Data tetap lokal; pemilik perlu memeriksa.",
                    message(&response.body)
                );
                db.mark_needs_review(row.id, &error)?;
                summary.needs_review += 1;
            }
            Ok(response) => {
                let error = format!(
                    "SYNC-03: server membalas HTTP {}. Data tetap lokal; coba sync lagi.",
                    response.status
                );
                db.mark_failed(row.id, &error)?;
                summary.failed += 1;
                break;
            }
            Err(error) => {
                db.mark_failed(row.id, &error.to_string())?;
                summary.failed += 1;
                summary.network_stopped = true;
                break;
            }
        }
    }

    Ok(summary)
}
