use nuvora_pos_offline_lib::{sync_pending, LocalDb, MockServer};
use std::path::{Path, PathBuf};
use std::time::Duration;

fn temp_dir(label: &str) -> PathBuf {
    let mut path = std::env::temp_dir();
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    path.push(format!(
        "nuvora-pos-offline-it-{}-{}-{}",
        std::process::id(),
        nanos,
        label
    ));
    path
}

fn add_sales(db: &mut LocalDb, count: usize, prefix: &str) {
    for index in 1..=count {
        db.add_sale(
            &format!("{prefix} {index:02}"),
            15_000,
            "outlet-1",
            "kasir-1",
        )
        .unwrap();
    }
}

fn cleanup(dir: &Path) {
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn lima_puluh_transaksi_offline_restart_lalu_sync_tanpa_duplikasi() {
    let dir = temp_dir("50");
    let server = MockServer::start();
    let url = server.base_url();

    {
        let mut db = LocalDb::open(&dir).unwrap();
        add_sales(&mut db, 50, "Transaksi uji");
        let status = db.status().unwrap();
        assert_eq!(status.local_sales, 50);
        assert_eq!(status.local_amount, 750_000);
        assert_eq!(status.pending, 50);
        assert_eq!(status.outbox_total, 50);
    }

    // DB ditutup lalu dibuka lagi: mensimulasikan aplikasi ditutup dan dibuka ulang.
    let db = LocalDb::open(&dir).unwrap();
    let before = db.status().unwrap();
    assert_eq!(before.local_sales, 50);
    assert_eq!(before.pending, 50);
    assert_eq!(before.synced, 0);

    let synced = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(synced.attempted, 50);
    assert_eq!(synced.synced, 50);
    assert_eq!(synced.failed, 0);
    assert_eq!(synced.needs_review, 0);
    assert!(!synced.network_stopped);

    let stats = server.stats();
    assert_eq!(stats.committed, 50);
    assert_eq!(stats.distinct_keys, 50);
    assert_eq!(stats.total_amount, 750_000);

    let after = db.status().unwrap();
    assert_eq!(after.local_sales, 50);
    assert_eq!(after.synced, 50);
    assert_eq!(after.pending, 0);
    assert_eq!(after.outbox_total, 50);

    let sales = db.list_sales().unwrap();
    assert_eq!(sales.len(), 50);
    assert!(sales
        .iter()
        .all(|sale| sale.state == "synced" && sale.server_id.is_some()));
    let server_ids: std::collections::BTreeSet<_> = sales
        .iter()
        .filter_map(|sale| sale.server_id.clone())
        .collect();
    assert_eq!(server_ids.len(), 50);

    let resync = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(resync.attempted, 0);
    assert_eq!(server.stats().committed, 50);
    assert_eq!(server.stats().distinct_keys, 50);

    cleanup(&dir);
}

#[test]
fn timeout_setelah_server_menerima_tidak_menggandakan_transaksi() {
    let dir = temp_dir("timeout");
    let server = MockServer::start();
    let url = server.base_url();
    server.set_delay_next_ms(Some(700));

    let mut db = LocalDb::open(&dir).unwrap();
    db.add_sale("Kopi susu", 15_000, "outlet-1", "kasir-1")
        .unwrap();

    let timeout = sync_pending(&db, &url, Duration::from_millis(150), 1000).unwrap();
    assert_eq!(timeout.failed, 1);
    assert_eq!(timeout.synced, 0);
    assert!(timeout.network_stopped);
    assert_eq!(server.stats().committed, 1);

    let retry = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(retry.synced, 1);
    assert_eq!(retry.failed, 0);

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
    server.set_drop_response_next(1);

    let mut db = LocalDb::open(&dir).unwrap();
    add_sales(&mut db, 1, "Kopi");

    let first = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(first.failed, 1);
    assert!(first.network_stopped);
    assert_eq!(server.stats().committed, 1);

    let retry = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(retry.synced, 1);

    let stats = server.stats();
    assert_eq!(stats.committed, 1);
    assert_eq!(stats.distinct_keys, 1);
    assert!(stats.duplicate_requests >= 1);

    cleanup(&dir);
}

#[test]
fn koneksi_putus_di_tengah_batch_aman_diulang() {
    let dir = temp_dir("mid-batch");
    let server = MockServer::start();
    let url = server.base_url();
    let mut db = LocalDb::open(&dir).unwrap();
    add_sales(&mut db, 50, "Batch");

    server.set_drop_after(Some(10));
    let interrupted = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(interrupted.synced, 10);
    assert_eq!(interrupted.failed, 1);
    assert!(interrupted.network_stopped);
    assert_eq!(server.stats().committed, 10);

    let after_cut = db.status().unwrap();
    assert_eq!(after_cut.synced, 10);
    assert_eq!(after_cut.pending + after_cut.failed, 40);

    server.clear_faults();
    let resumed = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(resumed.attempted, 40);
    assert_eq!(resumed.synced, 40);
    assert_eq!(resumed.failed, 0);

    let stats = server.stats();
    assert_eq!(stats.committed, 50);
    assert_eq!(stats.distinct_keys, 50);
    assert_eq!(stats.total_amount, 750_000);

    let final_status = db.status().unwrap();
    assert_eq!(final_status.synced, 50);
    assert_eq!(final_status.pending, 0);

    cleanup(&dir);
}

#[test]
fn server_500_diulang_setelah_server_pulih() {
    let dir = temp_dir("retry-500");
    let server = MockServer::start();
    let url = server.base_url();
    server.set_fail_next(1);

    let mut db = LocalDb::open(&dir).unwrap();
    add_sales(&mut db, 1, "Retry");

    let failed = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(failed.failed, 1);
    assert!(!failed.network_stopped);
    assert_eq!(server.stats().committed, 0);
    assert_eq!(db.status().unwrap().failed, 1);

    let retried = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(retried.synced, 1);
    assert_eq!(server.stats().committed, 1);

    cleanup(&dir);
}

#[test]
fn konflik_menjadi_needs_review_bukan_overwrite() {
    let dir = temp_dir("conflict");
    let server = MockServer::start();
    let url = server.base_url();
    let mut db = LocalDb::open(&dir).unwrap();
    add_sales(&mut db, 1, "Konflik");
    server.set_reject_next(true);

    let conflict = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(conflict.needs_review, 1);
    assert_eq!(conflict.synced, 0);
    assert_eq!(conflict.failed, 0);
    assert_eq!(server.stats().committed, 0);

    let status = db.status().unwrap();
    assert_eq!(status.local_sales, 1);
    assert_eq!(status.needs_review, 1);
    assert_eq!(status.pending, 0);
    assert_eq!(status.synced, 0);

    let sales = db.list_sales().unwrap();
    assert_eq!(sales.len(), 1);
    assert_eq!(sales[0].state, "needs_review");
    assert!(sales[0]
        .last_error
        .as_deref()
        .unwrap_or("")
        .contains("SYNC-02"));

    let requests_before = server.stats().requests;
    let resync = sync_pending(&db, &url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(resync.attempted, 0);
    assert_eq!(server.stats().requests, requests_before);
    assert_eq!(server.stats().committed, 0);

    cleanup(&dir);
}

#[test]
fn server_selain_localhost_ditolak_tanpa_mengubah_outbox() {
    let dir = temp_dir("non-localhost");
    let server = MockServer::start();
    let mut db = LocalDb::open(&dir).unwrap();
    add_sales(&mut db, 1, "Lokal");

    for url in [
        "http://example.com:7878",
        "https://127.0.0.1:7878",
        "http://192.168.1.9:7878",
        "http://127.0.0.1.evil.test:7878",
    ] {
        let error = sync_pending(&db, url, Duration::from_millis(1000), 1000).unwrap_err();
        assert!(error.contains("SYNC-04"), "error tak terduga: {error}");
    }

    let status = db.status().unwrap();
    assert_eq!(status.pending, 1);
    assert_eq!(status.failed, 0);
    let rows = db.outbox_rows().unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].attempts, 0);
    assert_eq!(server.stats().requests, 0);

    let localhost_url = server.base_url().replace("127.0.0.1", "localhost");
    let synced = sync_pending(&db, &localhost_url, Duration::from_millis(2000), 1000).unwrap();
    assert_eq!(synced.synced, 1);
    assert_eq!(server.stats().committed, 1);

    cleanup(&dir);
}
