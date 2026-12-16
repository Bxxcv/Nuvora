use nuvora_pos_offline_lib::mock_server::MockServer;
use std::io::Write;
use std::time::Duration;

struct Config {
    port: u16,
    fail_next: usize,
    drop_response_next: usize,
    delay_next_ms: Option<u64>,
    drop_after: Option<usize>,
    reject_next: bool,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            port: 7878,
            fail_next: 0,
            drop_response_next: 0,
            delay_next_ms: None,
            drop_after: None,
            reject_next: false,
        }
    }
}

const HELP: &str = r#"nuvora-mock-api — mock API lokal untuk POC outbox (LOCAL TEST ONLY)

Pemakaian:
nuvora-mock-api [--port 7878] [--fail-next N] [--drop-response-next N]
                [--delay-next-ms MS] [--drop-after N] [--reject-next]

Fault juga bisa diatur saat berjalan:
POST http://127.0.0.1:<port>/__test__/faults
{"fail_next":1,"drop_response_next":1,"delay_next_ms":1500,"drop_after":10,"reject_next":true,"clear":true}

Statistik: GET http://127.0.0.1:<port>/__test__/stats
"#;

fn print_help() {
    let _ = std::io::stdout().write_all(HELP.as_bytes());
}

fn parse_value(args: &mut impl Iterator<Item = String>, flag: &str) -> Result<String, String> {
    args.next()
        .ok_or_else(|| format!("{flag} butuh nilai. Lihat --help."))
}

fn parse_config() -> Result<Config, String> {
    let mut config = Config::default();
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--help" | "-h" => {
                print_help();
                std::process::exit(0);
            }
            "--port" => {
                config.port = parse_value(&mut args, "--port")?
                    .parse::<u16>()
                    .map_err(|_| "--port harus angka 1 sampai 65535".to_string())?;
            }
            "--fail-next" => {
                config.fail_next = parse_value(&mut args, "--fail-next")?
                    .parse::<usize>()
                    .map_err(|_| "--fail-next harus angka >= 0".to_string())?;
            }
            "--drop-response-next" => {
                config.drop_response_next = parse_value(&mut args, "--drop-response-next")?
                    .parse::<usize>()
                    .map_err(|_| "--drop-response-next harus angka >= 0".to_string())?;
            }
            "--delay-next-ms" => {
                let value = parse_value(&mut args, "--delay-next-ms")?
                    .parse::<u64>()
                    .map_err(|_| "--delay-next-ms harus angka >= 0".to_string())?;
                config.delay_next_ms = (value > 0).then_some(value);
            }
            "--drop-after" => {
                let value = parse_value(&mut args, "--drop-after")?
                    .parse::<usize>()
                    .map_err(|_| "--drop-after harus angka >= 0".to_string())?;
                config.drop_after = Some(value);
            }
            "--reject-next" => {
                config.reject_next = true;
            }
            other => {
                return Err(format!("argumen tidak dikenal: {other}. Lihat --help."));
            }
        }
    }
    Ok(config)
}

fn main() {
    let config = match parse_config() {
        Ok(config) => config,
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(2);
        }
    };

    let server = MockServer::start_on(config.port);
    if config.fail_next > 0 {
        server.set_fail_next(config.fail_next);
    }
    if config.drop_response_next > 0 {
        server.set_drop_response_next(config.drop_response_next);
    }
    if config.delay_next_ms.is_some() {
        server.set_delay_next_ms(config.delay_next_ms);
    }
    if let Some(limit) = config.drop_after {
        server.set_drop_after(Some(limit));
    }
    if config.reject_next {
        server.set_reject_next(true);
    }

    println!("mock API Nuvora M0 — LOCAL TEST ONLY (tanpa auth/RLS/TLS)");
    println!("base_url={}", server.base_url());
    println!("stats={}/__test__/stats", server.base_url());
    println!("faults={}/__test__/faults", server.base_url());
    println!(
        "fault_awal: fail_next={} drop_response_next={} delay_next_ms={:?} drop_after={:?} reject_next={}",
        config.fail_next,
        config.drop_response_next,
        config.delay_next_ms,
        config.drop_after,
        config.reject_next
    );
    let _ = std::io::stdout().flush();

    loop {
        std::thread::sleep(Duration::from_secs(3600));
    }
}
