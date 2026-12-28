use nuvora_sync_spike::MockServer;
use std::io::Write;
use std::time::Duration;

fn main() {
    let server = MockServer::start();
    println!("{}", server.base_url());
    let _ = std::io::stdout().flush();
    eprintln!(
        "mock API siap di {}. Tekan Ctrl+C untuk berhenti.",
        server.base_url()
    );
    loop {
        std::thread::sleep(Duration::from_secs(3600));
    }
}
