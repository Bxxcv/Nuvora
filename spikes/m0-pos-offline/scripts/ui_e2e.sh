#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/src-tauri/target/release/nuvora-pos-offline"
MOCK="$ROOT/src-tauri/target/release/nuvora-mock-api"
SHOTS="${SCREENSHOT_DIR:-$ROOT/screenshots}"
PORT="${PORT:-7878}"
BASE="http://127.0.0.1:$PORT"
TMP="$(mktemp -d /tmp/nuvora-pos-e2e.XXXXXX)"

APP_PID=""
MOCK_PID=""
WIN=""
WIN_X=0
WIN_Y=0
DATA_DIR=""
DB_PATH=""

log() { printf '\n[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
fail() { echo "FAIL: $*" >&2; exit 1; }

assert_eq() {
  local label="$1" actual="$2" expected="$3"
  if [ "$actual" != "$expected" ]; then
    fail "$label: dapat '$actual', harus '$expected'"
  fi
  echo "PASS $label = $actual"
}

sql() { sqlite3 "$DB_PATH" "$1"; }

wait_sql() {
  local expected="$1" query="$2" actual=""
  for _ in $(seq 1 150); do
    actual="$(sql "$query" 2>/dev/null || true)"
    if [ "$actual" = "$expected" ]; then return 0; fi
    sleep 0.1
  done
  fail "SQL '$query' dapat '$actual', harus '$expected'"
}

stats_json() { curl -sf "$BASE/__test__/stats"; }

stat_value() {
  stats_json | python3 -c 'import json,sys; print(json.load(sys.stdin)[sys.argv[1]])' "$1"
}

wait_stat() {
  local field="$1" expected="$2" actual=""
  for _ in $(seq 1 100); do
    actual="$(stat_value "$field" 2>/dev/null || true)"
    if [ "$actual" = "$expected" ]; then
      echo "PASS mock.$field = $actual"
      return 0
    fi
    sleep 0.1
  done
  fail "mock.$field dapat '$actual', harus '$expected'; stats=$(stats_json)"
}

faults() {
  curl -sf -X POST "$BASE/__test__/faults" \
    -H 'Content-Type: application/json' -d "$1" >/dev/null
}

wait_mock() {
  for _ in $(seq 1 50); do
    if curl -sf "$BASE/__test__/stats" >/dev/null 2>&1; then return 0; fi
    sleep 0.1
  done
  [ -f "$TMP/mock.log" ] && cat "$TMP/mock.log" >&2 || true
  fail "mock API tidak siap di $BASE"
}

start_mock() {
  stop_mock
  : > "$TMP/mock.log"
  "$MOCK" --port "$PORT" >"$TMP/mock.log" 2>&1 &
  MOCK_PID=$!
  wait_mock
}

stop_mock() {
  if [ -n "$MOCK_PID" ]; then
    kill "$MOCK_PID" 2>/dev/null || true
    wait "$MOCK_PID" 2>/dev/null || true
    MOCK_PID=""
    sleep 0.2
  fi
}

click_rel() {
  xdotool mousemove $((WIN_X + $1)) $((WIN_Y + $2)) click 1
  sleep 0.25
}

key() { xdotool key -- "$@"; }

type_text() {
  xdotool type --delay 20 -- "$1"
  sleep 0.2
}

shot() {
  xdotool windowfocus "$WIN" 2>/dev/null || true
  sleep 0.2
  scrot -u -o "$SHOTS/$1"
  echo "SHOT screenshots/$1"
}

start_app() {
  stop_app
  DATA_DIR="$1"
  DB_PATH="$DATA_DIR/nuvora-pos.db"
  mkdir -p "$DATA_DIR"
  : > "$TMP/app.log"
  NUVORA_POC_DATA_DIR="$DATA_DIR" WEBKIT_DISABLE_COMPOSITING_MODE=1 \
    "$APP" >"$TMP/app.log" 2>&1 &
  APP_PID=$!
  WIN=""
  for _ in $(seq 1 80); do
    WIN="$(xdotool search --name 'Nuvora POS' 2>/dev/null | head -1 || true)"
    if [ -n "$WIN" ]; then break; fi
    if ! kill -0 "$APP_PID" 2>/dev/null; then
      cat "$TMP/app.log" >&2 || true
      fail "aplikasi berhenti sebelum window muncul"
    fi
    sleep 0.1
  done
  if [ -z "$WIN" ]; then
    cat "$TMP/app.log" >&2 || true
    fail "window Nuvora POS tidak ditemukan"
  fi
  eval "$(xdotool getwindowgeometry --shell "$WIN")"
  WIN_X="$X"
  WIN_Y="$Y"
  xdotool windowfocus "$WIN" 2>/dev/null || true
  for _ in $(seq 1 60); do
    if [ -f "$DB_PATH" ] && sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM sales;" >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
  done
  [ -f "$DB_PATH" ] || fail "database lokal tidak terbentuk: $DB_PATH"
  sleep 1.5
}

stop_app() {
  if [ -n "$APP_PID" ]; then
    kill "$APP_PID" 2>/dev/null || true
    wait "$APP_PID" 2>/dev/null || true
    APP_PID=""
    WIN=""
    sleep 0.4
  fi
}

add_single() {
  local name="$1" amount="$2"
  click_rel 300 326
  key ctrl+a
  type_text "$name"
  click_rel 700 326
  key ctrl+a
  type_text "$amount"
  click_rel 865 326
}

add_bulk_50() {
  click_rel 160 375
}

click_sync() {
  click_rel 878 525
}

reset_scenario() {
  local name="$1" dir="$2"
  log "SKENARIO: $name"
  stop_app
  stop_mock
  start_mock
  start_app "$dir"
}

cleanup() {
  local code=$?
  stop_app
  stop_mock
  if [ "$code" -eq 0 ] && [ "${KEEP:-0}" != "1" ]; then
    rm -rf "$TMP"
  else
    echo "Log dan DB sementara disimpan di: $TMP" >&2
  fi
  exit "$code"
}
trap cleanup EXIT

for tool in xdotool scrot sqlite3 curl python3; do
  command -v "$tool" >/dev/null || fail "tool tidak ditemukan: $tool"
done
[ -n "${DISPLAY:-}" ] || fail "DISPLAY kosong; jalankan lewat xvfb-run"
[ -x "$APP" ] || fail "binary app belum dibangun: $APP"
[ -x "$MOCK" ] || fail "binary mock belum dibangun: $MOCK"
mkdir -p "$SHOTS"
rm -f "$SHOTS"/*.png

# Skenario 1: 50 transaksi lewat UI -> tutup/buka app -> sync tanpa hilang/dobel.
reset_scenario "50 transaksi UI, restart, sync" "$TMP/data-01"
shot "01-initial-empty.png"
add_bulk_50
wait_sql "50" "SELECT COUNT(*) FROM sales;"
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
sleep 0.5
shot "02-50-pending.png"

stop_app
wait_sql "50" "SELECT COUNT(*) FROM sales;"
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
start_app "$DATA_DIR"
wait_sql "50" "SELECT COUNT(*) FROM sales;"
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
shot "03-restart-50-pending.png"

click_sync
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 50
assert_eq "distinct_keys" "$(stat_value distinct_keys)" "50"
assert_eq "total_amount" "$(stat_value total_amount)" "750000"
sleep 0.5
shot "04-50-synced.png"

local_requests="$(stat_value requests)"
click_sync
sleep 0.8
assert_eq "resync tidak menambah request" "$(stat_value requests)" "$local_requests"
assert_eq "resync committed tetap" "$(stat_value committed)" "50"
assert_eq "sales tetap" "$(sql 'SELECT COUNT(*) FROM sales;')" "50"

# Skenario 2: form manual + HTTP 500 -> failed -> retry sukses.
reset_scenario "form manual + HTTP 500 + retry" "$TMP/data-02"
faults '{"fail_next":1}'
add_single "Kopi susu" "15000"
wait_sql "1" "SELECT COUNT(*) FROM sales;"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
shot "05-form-single-pending.png"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='failed';"
wait_stat committed 0
sleep 0.4
shot "06-http-500-failed.png"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 1
assert_eq "total_amount" "$(stat_value total_amount)" "15000"

# Skenario 3: ACK hilang setelah server commit -> retry idempotent.
reset_scenario "ACK hilang setelah commit" "$TMP/data-03"
faults '{"drop_response_next":1}'
add_single "Teh manis" "8000"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='failed';"
wait_stat committed 1
sleep 0.4
shot "07-lost-ack-failed-server-committed.png"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 1
assert_eq "distinct_keys" "$(stat_value distinct_keys)" "1"
[ "$(stat_value duplicate_requests)" -ge 1 ] || fail "duplicate_requests harus >= 1"
echo "PASS duplicate_requests = $(stat_value duplicate_requests)"

# Skenario 4: timeout (server lambat) -> failed -> retry idempotent.
reset_scenario "timeout setelah server commit" "$TMP/data-04"
faults '{"delay_next_ms":1500}'
add_single "Roti bakar" "12000"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='failed';"
wait_stat committed 1
sleep 0.4
shot "08-timeout-failed.png"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 1
[ "$(stat_value duplicate_requests)" -ge 1 ] || fail "duplicate_requests harus >= 1"
echo "PASS duplicate_requests = $(stat_value duplicate_requests)"

# Skenario 5: konflik 409 -> needs_review, data lokal tidak dihapus, tidak diulang otomatis.
reset_scenario "konflik menjadi needs_review" "$TMP/data-05"
faults '{"reject_next":true}'
add_single "Transaksi konflik" "20000"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='needs_review';"
wait_stat committed 0
sleep 0.4
shot "09-needs-review.png"
local_requests="$(stat_value requests)"
click_sync
sleep 0.8
assert_eq "resync tidak mengirim needs_review" "$(stat_value requests)" "$local_requests"
assert_eq "data lokal tetap ada" "$(sql 'SELECT COUNT(*) FROM sales;')" "1"
assert_eq "state tetap needs_review" "$(sql "SELECT COUNT(*) FROM outbox WHERE state='needs_review';")" "1"
assert_eq "committed tetap" "$(stat_value committed)" "0"

# Skenario 6: koneksi putus di tengah batch 50 -> lanjut tanpa duplikasi.
reset_scenario "putus di tengah batch 50" "$TMP/data-06"
add_bulk_50
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
faults '{"drop_after":10}'
click_sync
wait_sql "10" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='failed';"
wait_stat committed 10
sleep 0.4
shot "10-mid-batch-interrupted.png"
faults '{"clear":true}'
click_sync
wait_sql "50" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 50
assert_eq "distinct_keys" "$(stat_value distinct_keys)" "50"
assert_eq "total_amount" "$(stat_value total_amount)" "750000"
sleep 0.4
shot "11-mid-batch-resumed-50.png"

# Skenario 7: server mati total (koneksi ditolak) -> failed -> server hidup -> retry.
log "SKENARIO: server mati (connection refused)"
stop_app
stop_mock
start_app "$TMP/data-07"
add_single "Server mati" "5000"
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='pending';"
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='failed';"
sleep 0.4
shot "12-offline-refused-failed.png"
grep -q "SYNC-01" <(sql "SELECT last_error FROM outbox;") || fail "error harus memuat SYNC-01"
echo "PASS error offline memuat SYNC-01"
start_mock
click_sync
wait_sql "1" "SELECT COUNT(*) FROM outbox WHERE state='synced';"
wait_stat committed 1
assert_eq "total_amount" "$(stat_value total_amount)" "5000"

log "SEMUA SKENARIO UI E2E PASS"
echo "Screenshot tersimpan di: $SHOTS"
ls -1 "$SHOTS"
