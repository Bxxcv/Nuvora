use nuvora_sync_spike::MockServer;
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

fn binary() -> &'static str {
    env!("CARGO_BIN_EXE_nuvora-sync-spike")
}

fn temp_dir(label: &str) -> PathBuf {
    let mut path = std::env::temp_dir();
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    path.push(format!(
        "nuvora-sync-it-{}-{}-{}",
        std::process::id(),
        nanos,
        label
    ));
    path
}

fn run(dir: &Path, command: &str, extra: &[&str]) -> Output {
    Command::new(binary())
        .arg(command)
        .arg("--data-dir")
        .arg(dir)
        .args(extra)
        .output()
        .expect("gagal menjalankan binary spike")
}

fn parse(output: &Output) -> Value {
    if !output.status.success() {
        panic!(
            "perintah gagal (status {}): stderr={}",
            output.status,
            String::from_utf8_lossy(&output.stderr)
        );
    }
    serde_json::from_slice(&output.stdout).unwrap_or_else(|error| {
        panic!(
            "stdout bukan JSON ({error}): {}",
            String::from_utf8_lossy(&output.stdout)
        )
    })
}

fn cleanup(dir: &Path) {
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn lima_puluh_transaksi_offline_restart_lalu_sync_tanpa_duplikasi() {
    let dir = temp_dir("50");
    let server = MockServer::start();
    let url = server.base_url();

    let added = parse(&run(&dir, "add", &["--count", "50"]));
    assert_eq!(added["added"].as_u64(), Some(50));
    assert_eq!(added["local_sales"].as_u64(), Some(50));
    assert_eq!(added["pending"].as_u64(), Some(50));

    // Perintah add sudah keluar; status dan sync adalah proses baru (restart).
    let before = parse(&run(&dir, "status", &[]));
    assert_eq!(before["local_sales"].as_u64(), Some(50));
    assert_eq!(before["pending"].as_u64(), Some(50));
    assert_eq!(before["synced"].as_u64(), Some(0));

    let synced = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(synced["synced"].as_u64(), Some(50));
    assert_eq!(synced["failed"].as_u64(), Some(0));
    assert_eq!(synced["needs_review"].as_u64(), Some(0));

    let stats = server.stats();
    assert_eq!(stats.committed, 50);
    assert_eq!(stats.distinct_keys, 50);
    assert_eq!(stats.total_amount, 750_000);

    let after = parse(&run(&dir, "status", &[]));
    assert_eq!(after["synced"].as_u64(), Some(50));
    assert_eq!(after["pending"].as_u64(), Some(0));
    assert_eq!(after["outbox_total"].as_u64(), Some(50));

    let resync = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(resync["attempted"].as_u64(), Some(0));
    assert_eq!(server.stats().committed, 50);
    assert_eq!(server.stats().distinct_keys, 50);

    cleanup(&dir);
}

#[test]
fn timeout_setelah_server_menerima_tidak_menggandakan_transaksi() {
    let dir = temp_dir("timeout");
    let server = MockServer::start();
    let url = server.base_url();
    server.set_delay_first_ms(Some(700));

    let first = parse(&run(&dir, "add", &["--count", "1"]));
    assert_eq!(first["pending"].as_u64(), Some(1));

    let timeout = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "150"],
    ));
    assert_eq!(timeout["failed"].as_u64(), Some(1));
    assert_eq!(timeout["synced"].as_u64(), Some(0));
    assert_eq!(timeout["network_stopped"].as_bool(), Some(true));
    assert_eq!(server.stats().committed, 1);

    let retry = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(retry["synced"].as_u64(), Some(1));
    assert_eq!(retry["failed"].as_u64(), Some(0));

    let stats = server.stats();
    assert_eq!(stats.committed, 1);
    assert_eq!(stats.distinct_keys, 1);
    assert!(stats.duplicate_requests >= 1);

    cleanup(&dir);
}

#[test]
fn respons_hilang_setelah_commit_dipulihkan_dengan_idempotency_key() {
    let dir = temp_dir("drop-response");
    let server = MockServer::start();
    let url = server.base_url();
    server.set_drop_first_response(true);

    parse(&run(&dir, "add", &["--count", "1"]));

    let first = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(first["failed"].as_u64(), Some(1));
    assert_eq!(first["network_stopped"].as_bool(), Some(true));
    assert_eq!(server.stats().committed, 1);

    let retry = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(retry["synced"].as_u64(), Some(1));

    let stats = server.stats();
    assert_eq!(stats.committed, 1);
    assert!(stats.duplicate_requests >= 1);

    cleanup(&dir);
}

#[test]
fn koneksi_putus_di_tengah_batch_aman_diulang() {
    let dir = temp_dir("mid-batch");
    let server = MockServer::start();
    let url = server.base_url();
    parse(&run(&dir, "add", &["--count", "50"]));

    server.set_drop_after(Some(10));
    let interrupted = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(interrupted["synced"].as_u64(), Some(10));
    assert_eq!(interrupted["failed"].as_u64(), Some(1));
    assert_eq!(interrupted["network_stopped"].as_bool(), Some(true));
    assert_eq!(server.stats().committed, 10);

    let after_cut = parse(&run(&dir, "status", &[]));
    assert_eq!(after_cut["synced"].as_u64(), Some(10));
    assert_eq!(
        after_cut["pending"].as_u64().unwrap() + after_cut["failed"].as_u64().unwrap(),
        40
    );

    server.set_drop_after(None);
    let resumed = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(resumed["synced"].as_u64(), Some(40));
    assert_eq!(resumed["failed"].as_u64(), Some(0));

    let stats = server.stats();
    assert_eq!(stats.committed, 50);
    assert_eq!(stats.distinct_keys, 50);
    assert_eq!(stats.total_amount, 750_000);

    let final_status = parse(&run(&dir, "status", &[]));
    assert_eq!(final_status["synced"].as_u64(), Some(50));
    assert_eq!(final_status["pending"].as_u64(), Some(0));

    cleanup(&dir);
}

#[test]
fn server_500_diulang_setelah_server_pulih() {
    let dir = temp_dir("retry-500");
    let server = MockServer::start();
    let url = server.base_url();
    server.set_fail_next(1);
    parse(&run(&dir, "add", &["--count", "1"]));

    let failed = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(failed["failed"].as_u64(), Some(1));
    assert_eq!(failed["network_stopped"].as_bool(), Some(false));
    assert_eq!(server.stats().committed, 0);

    let retried = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(retried["synced"].as_u64(), Some(1));
    assert_eq!(server.stats().committed, 1);

    cleanup(&dir);
}

#[test]
fn konflik_menjadi_needs_review_bukan_overwrite() {
    let dir = temp_dir("conflict");
    let server = MockServer::start();
    let url = server.base_url();
    parse(&run(&dir, "add", &["--count", "1"]));
    server.set_reject_next(true);

    let conflict = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(conflict["needs_review"].as_u64(), Some(1));
    assert_eq!(conflict["synced"].as_u64(), Some(0));
    assert_eq!(conflict["failed"].as_u64(), Some(0));
    assert_eq!(server.stats().committed, 0);

    let status = parse(&run(&dir, "status", &[]));
    assert_eq!(status["local_sales"].as_u64(), Some(1));
    assert_eq!(status["needs_review"].as_u64(), Some(1));
    assert_eq!(status["pending"].as_u64(), Some(0));
    assert_eq!(status["synced"].as_u64(), Some(0));

    let rows = parse(&run(&dir, "outbox", &[]));
    let rows = rows.as_array().expect("outbox harus array");
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0]["state"].as_str(), Some("needs_review"));
    assert!(rows[0]["last_error"].as_str().unwrap().contains("SYNC-02"));

    let requests_before = server.stats().requests;
    let resync = parse(&run(
        &dir,
        "sync",
        &["--server", &url, "--timeout-ms", "2000"],
    ));
    assert_eq!(resync["attempted"].as_u64(), Some(0));
    assert_eq!(server.stats().requests, requests_before);
    assert_eq!(server.stats().committed, 0);

    cleanup(&dir);
}
