use std::io::{self, Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

#[derive(Debug)]
pub enum ClientError {
    Timeout(String),
    Network(String),
    Protocol(String),
}

impl std::fmt::Display for ClientError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Timeout(detail) => write!(
                f,
                "SYNC-01: waktu koneksi ke server habis ({detail}). Antrean tetap lokal; coba sync lagi."
            ),
            Self::Network(detail) => write!(
                f,
                "SYNC-01: koneksi ke server gagal atau terputus ({detail}). Antrean tetap lokal; coba sync lagi."
            ),
            Self::Protocol(detail) => write!(
                f,
                "SYNC-03: respons server tidak valid ({detail}). Antrean tetap lokal; periksa server lalu coba lagi."
            ),
        }
    }
}

#[derive(Debug)]
pub struct HttpResponse {
    pub status: u16,
    pub body: String,
}

pub struct ApiClient {
    base_url: String,
    timeout: Duration,
}

fn map_io(error: io::Error, context: &str) -> ClientError {
    match error.kind() {
        io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock => {
            ClientError::Timeout(context.to_string())
        }
        _ => ClientError::Network(format!("{context}: {error}")),
    }
}

fn parse_address(base_url: &str) -> Result<(String, u16), String> {
    let rest = base_url
        .strip_prefix("http://")
        .ok_or_else(|| "hanya URL http://localhost yang didukung".to_string())?;
    let authority = rest.split('/').next().unwrap_or(rest);
    if authority.is_empty() {
        return Err("host server kosong".to_string());
    }
    let (host, port) = match authority.rsplit_once(':') {
        Some((host, port)) => {
            let port = port
                .parse::<u16>()
                .map_err(|_| "port server tidak valid".to_string())?;
            (host.to_string(), port)
        }
        None => (authority.to_string(), 80),
    };
    let host = host.trim().to_ascii_lowercase();
    if host != "127.0.0.1" && host != "localhost" {
        return Err(format!("host {host} bukan localhost"));
    }
    let host = if host == "localhost" {
        "127.0.0.1".to_string()
    } else {
        host
    };
    Ok((host, port))
}

pub fn validate_local_url(base_url: &str) -> Result<(), String> {
    parse_address(base_url).map(|_| ()).map_err(|reason| {
        format!(
            "SYNC-04: alamat server ditolak ({reason}). Gunakan http://127.0.0.1:<port> atau http://localhost:<port>."
        )
    })
}

impl ApiClient {
    pub fn new(base_url: &str, timeout: Duration) -> Self {
        Self {
            base_url: base_url.trim_end_matches('/').to_string(),
            timeout,
        }
    }

    pub fn create_transaction(
        &self,
        idem_key: &str,
        request_hash: &str,
        payload: &str,
    ) -> Result<HttpResponse, ClientError> {
        let (host, port) = parse_address(&self.base_url).map_err(ClientError::Protocol)?;
        let mut addrs = (host.as_str(), port)
            .to_socket_addrs()
            .map_err(|e| map_io(e, "alamat server tidak bisa di-resolve"))?;
        let addr = addrs
            .next()
            .ok_or_else(|| ClientError::Network("alamat server kosong".to_string()))?;

        let mut stream = TcpStream::connect_timeout(&addr, self.timeout)
            .map_err(|e| map_io(e, "koneksi ke server gagal"))?;
        stream
            .set_read_timeout(Some(self.timeout))
            .map_err(|e| map_io(e, "read timeout gagal diset"))?;
        stream
            .set_write_timeout(Some(self.timeout))
            .map_err(|e| map_io(e, "write timeout gagal diset"))?;

        let request = format!(
            "POST /api/v2/transactions HTTP/1.1\r\n\
             Host: {host}:{port}\r\n\
             Content-Type: application/json\r\n\
             Idempotency-Key: {idem_key}\r\n\
             X-Request-Hash: {request_hash}\r\n\
             Content-Length: {}\r\n\
             Connection: close\r\n\
             \r\n\
             {payload}",
            payload.len()
        );
        stream
            .write_all(request.as_bytes())
            .map_err(|e| map_io(e, "request gagal dikirim"))?;
        stream
            .flush()
            .map_err(|e| map_io(e, "request gagal di-flush"))?;

        let mut raw = Vec::new();
        stream
            .read_to_end(&mut raw)
            .map_err(|e| map_io(e, "respons server tidak diterima"))?;
        if raw.is_empty() {
            return Err(ClientError::Network(
                "server menutup koneksi tanpa respons".to_string(),
            ));
        }

        let header_end = raw
            .windows(4)
            .position(|window| window == b"\r\n\r\n")
            .ok_or_else(|| ClientError::Protocol("header HTTP tidak lengkap".to_string()))?;
        let head = String::from_utf8_lossy(&raw[..header_end]);
        let status = head
            .lines()
            .next()
            .and_then(|line| line.split_whitespace().nth(1))
            .and_then(|code| code.parse::<u16>().ok())
            .ok_or_else(|| ClientError::Protocol("status HTTP tidak valid".to_string()))?;
        let body = String::from_utf8_lossy(&raw[header_end + 4..]).to_string();
        Ok(HttpResponse { status, body })
    }
}
