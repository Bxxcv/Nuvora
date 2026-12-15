use nuvora_poc_lib::Db;
use std::path::PathBuf;

fn temp_db(label: &str) -> PathBuf {
    let mut dir = std::env::temp_dir();
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    dir.push(format!(
        "nuvora-poc-{}-{}-{}",
        std::process::id(),
        nanos,
        label
    ));
    dir.join("nuvora-poc.db")
}

fn cleanup(path: &PathBuf) {
    if let Some(dir) = path.parent() {
        let _ = std::fs::remove_dir_all(dir);
    }
}

#[test]
fn transaksi_bertahan_setelah_koneksi_dibuka_ulang() {
    let path = temp_db("persistence");

    {
        let db = Db::new(&path).unwrap();
        let t = db.add_transaction("Kopi susu", 15000).unwrap();
        assert_eq!(t.name, "Kopi susu");
        assert_eq!(t.amount, 15000);
    }

    {
        let db = Db::new(&path).unwrap();
        let list = db.list_transactions().unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].name, "Kopi susu");
        assert_eq!(list[0].amount, 15000);
        db.add_transaction("Roti bakar", 8000).unwrap();
    }

    {
        let db = Db::new(&path).unwrap();
        let list = db.list_transactions().unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].name, "Roti bakar");
        assert_eq!(list[1].name, "Kopi susu");
        assert_eq!(list.iter().map(|t| t.amount).sum::<i64>(), 23000);
    }

    cleanup(&path);
}

#[test]
fn input_nominal_tidak_valid_ditolak() {
    let path = temp_db("invalid");
    let db = Db::new(&path).unwrap();

    assert!(db.add_transaction("", 1000).is_err());
    assert!(db.add_transaction("Tes", 0).is_err());
    assert!(db.add_transaction("Tes", -1).is_err());
    assert_eq!(db.list_transactions().unwrap().len(), 0);

    cleanup(&path);
}
