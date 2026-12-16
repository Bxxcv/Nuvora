use crate::hash::sha256_hex;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

#[derive(Debug, Clone, Copy, Serialize)]
pub struct ServerStats {
    pub requests: usize,
    pub committed: usize,
    pub distinct_keys: usize,
    pub duplicate_requests: usize,
    pub conflicts: usize,
    pub total_amount: i64,
}

#[derive(Debug, Clone)]
struct StoredTransaction {
    server_id: String,
    request_hash: String,
    amount: i64,
}

#[derive(Debug, Default)]
struct State {
    rows: BTreeMap<String, StoredTransaction>,
    next_id: u64,
    requests: usize,
    duplicate_requests: usize,
    conflicts: usize,
    drop_after: Option<usize>,
    drop_response_next: usize,
    delay_next_ms: Option<u64>,
    reject_next: bool,
    fail_next: usize,
}

enum Action {
    Respond(u16, String),
    Delay(u64, u16, String),
    Close,
}

pub struct MockServer {
    addr: SocketAddr,
    state: Arc<Mutex<State>>,
    shutdown: Arc<AtomicBool>,
    handle: Option<thread::JoinHandle<()>>,
}

fn find_header_end(buffer: &[u8]) -> Option<usize> {
    buffer.windows(4).position(|window| window == b"\r\n\r\n")
}

type ParsedRequest = (String, String, HashMap<String, String>, Vec<u8>);

fn read_request(stream: &mut TcpStream) -> Result<ParsedRequest, String> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let mut buffer = Vec::new();
    let mut chunk = [0u8; 4096];
    let header_end = loop {
        if let Some(position) = find_header_end(&buffer) {
            break position;
        }
        let read = stream.read(&mut chunk).map_err(|error| error.to_string())?;
        if read == 0 {
            return Err("koneksi ditutup sebelum header".to_string());
        }
        buffer.extend_from_slice(&chunk[..read]);
        if buffer.len() > 1_048_576 {
            return Err("header terlalu besar".to_string());
        }
    };

    let head = String::from_utf8_lossy(&buffer[..header_end]).to_string();
    let mut lines = head.lines();
    let request_line = lines
        .next()
        .ok_or_else(|| "request line kosong".to_string())?;
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("").to_string();
    let path = parts.next().unwrap_or("").to_string();

    let mut headers = HashMap::new();
    for line in lines {
        if let Some((key, value)) = line.split_once(':') {
            headers.insert(key.trim().to_ascii_lowercase(), value.trim().to_string());
        }
    }

    let content_length = headers
        .get("content-length")
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(0);
    let body_start = header_end + 4;
    let needed = body_start + content_length;
    while buffer.len() < needed {
        let read = stream.read(&mut chunk).map_err(|error| error.to_string())?;
        if read == 0 {
            break;
        }
        buffer.extend_from_slice(&chunk[..read]);
    }
    let body_end = needed.min(buffer.len());
    let body = buffer[body_start..body_end].to_vec();
    Ok((method, path, headers, body))
}

fn status_line(code: u16) -> &'static str {
    match code {
        200 => "200 OK",
        201 => "201 Created",
        400 => "400 Bad Request",
        404 => "404 Not Found",
        409 => "409 Conflict",
        500 => "500 Internal Server Error",
        _ => "200 OK",
    }
}

fn respond(stream: &mut TcpStream, code: u16, body: &str) {
    let response = format!(
        "HTTP/1.1 {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        status_line(code),
        body.len(),
        body
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn stats_json(state: &State) -> String {
    let total_amount = state.rows.values().map(|row| row.amount).sum::<i64>();
    json!({
        "requests": state.requests,
        "committed": state.rows.len(),
        "distinct_keys": state.rows.len(),
        "duplicate_requests": state.duplicate_requests,
        "conflicts": state.conflicts,
        "total_amount": total_amount,
    })
    .to_string()
}

fn faults_json(state: &State) -> Value {
    json!({
        "fail_next": state.fail_next,
        "drop_response_next": state.drop_response_next,
        "delay_next_ms": state.delay_next_ms,
        "drop_after": state.drop_after,
        "reject_next": state.reject_next,
    })
}

fn apply_faults(state: &mut State, payload: &Value) {
    if payload.get("clear").and_then(Value::as_bool) == Some(true) {
        state.fail_next = 0;
        state.drop_response_next = 0;
        state.delay_next_ms = None;
        state.drop_after = None;
        state.reject_next = false;
    }
    if let Some(value) = payload.get("fail_next").and_then(Value::as_u64) {
        state.fail_next = value as usize;
    }
    if let Some(value) = payload.get("drop_response_next").and_then(Value::as_u64) {
        state.drop_response_next = value as usize;
    }
    if let Some(value) = payload.get("delay_next_ms") {
        state.delay_next_ms = value.as_u64().filter(|ms| *ms > 0);
    }
    if let Some(value) = payload.get("drop_after") {
        state.drop_after = value.as_u64().map(|limit| limit as usize);
    }
    if let Some(value) = payload.get("reject_next").and_then(Value::as_bool) {
        state.reject_next = value;
    }
}

fn handle_connection(mut stream: TcpStream, state: Arc<Mutex<State>>) {
    let Ok((method, path, headers, body)) = read_request(&mut stream) else {
        return;
    };

    if method == "GET" && path == "/__test__/stats" {
        let body = stats_json(&state.lock().unwrap());
        respond(&mut stream, 200, &body);
        return;
    }

    if method == "GET" && path == "/__test__/faults" {
        let body = json!({"ok": true, "faults": faults_json(&state.lock().unwrap())}).to_string();
        respond(&mut stream, 200, &body);
        return;
    }

    if method == "POST" && path == "/__test__/faults" {
        let payload = serde_json::from_slice::<Value>(&body).unwrap_or(Value::Null);
        let mut state = state.lock().unwrap();
        apply_faults(&mut state, &payload);
        let body = json!({"ok": true, "faults": faults_json(&state)}).to_string();
        drop(state);
        respond(&mut stream, 200, &body);
        return;
    }

    if method != "POST" || path != "/api/v2/transactions" {
        respond(
            &mut stream,
            404,
            &json!({"error": "not_found", "message": "endpoint tidak ada"}).to_string(),
        );
        return;
    }

    let Some(idem_key) = headers.get("idempotency-key").cloned() else {
        respond(
            &mut stream,
            400,
            &json!({"error": "missing_idempotency_key", "message": "header Idempotency-Key wajib"})
                .to_string(),
        );
        return;
    };
    let Some(request_hash) = headers
        .get("x-request-hash")
        .map(|value| value.to_ascii_lowercase())
    else {
        respond(
            &mut stream,
            400,
            &json!({"error": "missing_request_hash", "message": "header X-Request-Hash wajib"})
                .to_string(),
        );
        return;
    };
    if idem_key.is_empty() || request_hash.is_empty() {
        respond(
            &mut stream,
            400,
            &json!({"error": "empty_header", "message": "header idempotency tidak boleh kosong"})
                .to_string(),
        );
        return;
    }
    if sha256_hex(&body) != request_hash {
        respond(
            &mut stream,
            400,
            &json!({"error": "hash_mismatch", "message": "X-Request-Hash tidak cocok dengan body"})
                .to_string(),
        );
        return;
    }
    let Ok(payload) = serde_json::from_slice::<Value>(&body) else {
        respond(
            &mut stream,
            400,
            &json!({"error": "invalid_json", "message": "body bukan JSON valid"}).to_string(),
        );
        return;
    };
    let amount = payload.get("amount").and_then(Value::as_i64).unwrap_or(0);
    let client_sale_id = payload
        .get("client_sale_id")
        .and_then(Value::as_str)
        .unwrap_or("");
    if amount <= 0 || client_sale_id.is_empty() {
        respond(
            &mut stream,
            400,
            &json!({"error": "invalid_payload", "message": "amount dan client_sale_id wajib valid"}).to_string(),
        );
        return;
    }

    let action = {
        let mut state = state.lock().unwrap();
        state.requests += 1;

        if state.fail_next > 0 {
            state.fail_next -= 1;
            Action::Respond(
                500,
                json!({"error": "injected_failure", "message": "kegagalan server buatan"})
                    .to_string(),
            )
        } else if state
            .drop_after
            .is_some_and(|limit| state.rows.len() >= limit)
        {
            Action::Close
        } else if let Some(existing) = state.rows.get(&idem_key).cloned() {
            let same_hash = existing.request_hash == request_hash;
            let existing_server_id = existing.server_id;
            let existing_amount = existing.amount;
            if same_hash {
                state.duplicate_requests += 1;
                Action::Respond(
                    200,
                    json!({
                        "server_id": existing_server_id,
                        "status": "duplicate",
                        "idempotency_key": idem_key,
                        "amount": existing_amount,
                    })
                    .to_string(),
                )
            } else {
                state.conflicts += 1;
                Action::Respond(
                    409,
                    json!({
                        "error": "idempotency_hash_mismatch",
                        "message": "key sama dengan payload berbeda",
                    })
                    .to_string(),
                )
            }
        } else if state.reject_next {
            state.reject_next = false;
            state.conflicts += 1;
            Action::Respond(
                409,
                json!({
                    "error": "conflict",
                    "message": "ditolak untuk uji needs_review",
                })
                .to_string(),
            )
        } else {
            state.next_id += 1;
            let server_id = format!("srv-{}", state.next_id);
            state.rows.insert(
                idem_key.clone(),
                StoredTransaction {
                    server_id: server_id.clone(),
                    request_hash: request_hash.clone(),
                    amount,
                },
            );
            let body = json!({
                "server_id": server_id,
                "status": "accepted",
                "idempotency_key": idem_key,
                "amount": amount,
            })
            .to_string();

            let drop_response = if state.drop_response_next > 0 {
                state.drop_response_next -= 1;
                true
            } else {
                false
            };
            if drop_response {
                Action::Close
            } else if let Some(delay_ms) = state.delay_next_ms.take() {
                Action::Delay(delay_ms, 201, body)
            } else {
                Action::Respond(201, body)
            }
        }
    };

    match action {
        Action::Respond(code, body) => respond(&mut stream, code, &body),
        Action::Delay(delay_ms, code, body) => {
            thread::sleep(Duration::from_millis(delay_ms));
            respond(&mut stream, code, &body);
        }
        Action::Close => {}
    }
}

impl MockServer {
    pub fn start() -> Self {
        Self::start_on(0)
    }

    pub fn start_on(port: u16) -> Self {
        let listener = TcpListener::bind(("127.0.0.1", port)).expect("mock API gagal bind");
        let addr = listener.local_addr().expect("mock API tanpa alamat");
        let state = Arc::new(Mutex::new(State::default()));
        let shutdown = Arc::new(AtomicBool::new(false));

        let thread_state = Arc::clone(&state);
        let thread_shutdown = Arc::clone(&shutdown);
        let handle = thread::spawn(move || {
            for stream in listener.incoming() {
                if thread_shutdown.load(Ordering::SeqCst) {
                    break;
                }
                if let Ok(stream) = stream {
                    let connection_state = Arc::clone(&thread_state);
                    thread::spawn(move || handle_connection(stream, connection_state));
                }
            }
        });

        Self {
            addr,
            state,
            shutdown,
            handle: Some(handle),
        }
    }

    pub fn base_url(&self) -> String {
        format!("http://{}", self.addr)
    }

    pub fn stats(&self) -> ServerStats {
        let state = self.state.lock().unwrap();
        ServerStats {
            requests: state.requests,
            committed: state.rows.len(),
            distinct_keys: state.rows.len(),
            duplicate_requests: state.duplicate_requests,
            conflicts: state.conflicts,
            total_amount: state.rows.values().map(|row| row.amount).sum(),
        }
    }

    pub fn set_drop_after(&self, limit: Option<usize>) {
        self.state.lock().unwrap().drop_after = limit;
    }

    pub fn set_drop_response_next(&self, count: usize) {
        self.state.lock().unwrap().drop_response_next = count;
    }

    pub fn set_delay_next_ms(&self, delay_ms: Option<u64>) {
        self.state.lock().unwrap().delay_next_ms = delay_ms;
    }

    pub fn set_reject_next(&self, enabled: bool) {
        self.state.lock().unwrap().reject_next = enabled;
    }

    pub fn set_fail_next(&self, count: usize) {
        self.state.lock().unwrap().fail_next = count;
    }

    pub fn clear_faults(&self) {
        let mut state = self.state.lock().unwrap();
        state.fail_next = 0;
        state.drop_response_next = 0;
        state.delay_next_ms = None;
        state.drop_after = None;
        state.reject_next = false;
    }
}

impl Drop for MockServer {
    fn drop(&mut self) {
        self.shutdown.store(true, Ordering::SeqCst);
        let _ = TcpStream::connect(self.addr);
        if let Some(handle) = self.handle.take() {
            let _ = handle.join();
        }
    }
}
