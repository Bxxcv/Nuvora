import { validateSyncConfig, validateTransaction } from "./validate.js";

const invoke = window.__TAURI__?.core?.invoke;

const $ = (id) => document.getElementById(id);
const nameInput = $("name");
const amountInput = $("amount");
const saleForm = $("sale-form");
const saveButton = $("save");
const bulkButton = $("bulk");
const message = $("message");
const serverInput = $("server-url");
const timeoutInput = $("timeout");
const syncButton = $("sync");
const syncMessage = $("sync-message");
const appBadge = $("app-badge");
const saleBody = $("sale-body");
const listCount = $("list-count");

const STATE_LABELS = {
  pending: "Menunggu",
  failed: "Gagal — coba lagi",
  needs_review: "Perlu diperiksa",
  synced: "Tersinkron",
};

let busy = false;

function formatError(error) {
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error.message === "string" && error.message.trim()) return error.message;
  try {
    return JSON.stringify(error);
  } catch {
    return "SYS-00: kesalahan tidak dikenal. Coba lagi atau hubungi pemilik.";
  }
}

function rupiah(amount) {
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `Rp ${amount}`;
  }
}

function setMessage(element, text, kind = "") {
  element.textContent = text;
  element.className = `message${kind ? ` ${kind}` : ""}`;
}

function setBusy(nextBusy) {
  busy = nextBusy;
  saveButton.disabled = busy;
  bulkButton.disabled = busy;
  syncButton.disabled = busy;
  appBadge.textContent = busy ? "Bekerja…" : "Siap — data lokal";
  appBadge.className = busy ? "badge busy" : "badge";
}

function renderStatus(status) {
  $("count-pending").textContent = String(status.pending);
  $("count-failed").textContent = String(status.failed);
  $("count-review").textContent = String(status.needs_review);
  $("count-synced").textContent = String(status.synced);
  $("count-local").textContent = String(status.local_sales);
  $("local-amount").textContent = `${rupiah(status.local_amount)} total`;
}

function renderInfo(info) {
  $("db-path").textContent = info.path;
  $("db-engine").textContent = info.engine;
}

function renderSales(sales) {
  saleBody.replaceChildren();
  listCount.textContent = `${sales.length} transaksi lokal`;
  if (sales.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "muted";
    cell.textContent = "Belum ada transaksi.";
    row.appendChild(cell);
    saleBody.appendChild(row);
    return;
  }

  for (const sale of sales) {
    const row = document.createElement("tr");

    const idCell = document.createElement("td");
    idCell.textContent = String(sale.id);
    row.appendChild(idCell);

    const nameCell = document.createElement("td");
    nameCell.textContent = sale.name;
    row.appendChild(nameCell);

    const amountCell = document.createElement("td");
    amountCell.className = "right";
    amountCell.textContent = rupiah(sale.amount);
    row.appendChild(amountCell);

    const stateCell = document.createElement("td");
    const state = document.createElement("span");
    state.className = `state state-${sale.state}`;
    state.textContent = STATE_LABELS[sale.state] ?? sale.state;
    stateCell.appendChild(state);
    row.appendChild(stateCell);

    const attemptsCell = document.createElement("td");
    attemptsCell.className = "right";
    attemptsCell.textContent = String(sale.attempts);
    row.appendChild(attemptsCell);

    const serverCell = document.createElement("td");
    serverCell.textContent = sale.server_id ?? "—";
    row.appendChild(serverCell);

    const errorCell = document.createElement("td");
    errorCell.className = sale.last_error ? "error-cell" : "muted";
    errorCell.textContent = sale.last_error ?? "—";
    row.appendChild(errorCell);

    saleBody.appendChild(row);
  }
}

async function loadAll() {
  if (!invoke) {
    throw new Error(
      "SYS-00: jembatan Tauri tidak tersedia. Jalankan aplikasi desktop, bukan browser biasa."
    );
  }
  const [sales, status, info] = await Promise.all([
    invoke("list_sales"),
    invoke("get_status"),
    invoke("get_db_info"),
  ]);
  renderSales(sales);
  renderStatus(status);
  renderInfo(info);
}

async function refreshSafely() {
  try {
    await loadAll();
  } catch (error) {
    setMessage(message, formatError(error), "error");
  }
}

saleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const checked = validateTransaction(nameInput.value, amountInput.value);
  if (!checked.ok) {
    setMessage(message, checked.message, "error");
    nameInput.focus();
    return;
  }
  setBusy(true);
  try {
    await invoke("add_sale", { name: checked.name, amount: checked.amount });
    saleForm.reset();
    setMessage(
      message,
      `Transaksi "${checked.name}" tersimpan lokal dan masuk antrean outbox.`,
      "ok"
    );
    await loadAll();
  } catch (error) {
    setMessage(message, formatError(error), "error");
  } finally {
    setBusy(false);
    nameInput.focus();
  }
});

bulkButton.addEventListener("click", async () => {
  if (busy) return;
  setBusy(true);
  try {
    const result = await invoke("add_test_sales", { count: 50 });
    setMessage(
      message,
      `${result.added} transaksi uji ditambahkan ke SQLite lokal (status menunggu).`,
      "ok"
    );
    await loadAll();
  } catch (error) {
    setMessage(message, formatError(error), "error");
  } finally {
    setBusy(false);
    nameInput.focus();
  }
});

syncButton.addEventListener("click", async () => {
  if (busy) return;
  const checked = validateSyncConfig(serverInput.value, timeoutInput.value);
  if (!checked.ok) {
    setMessage(syncMessage, checked.message, "error");
    return;
  }
  setBusy(true);
  setMessage(syncMessage, "Menyinkronkan antrean ke mock API lokal…", "");
  try {
    const summary = await invoke("sync_now", {
      url: checked.url,
      timeout: checked.timeout,
    });
    const parts = [
      `Sync selesai: ${summary.attempted} dicoba`,
      `${summary.synced} tersinkron`,
      `${summary.needs_review} perlu diperiksa`,
      `${summary.failed} gagal`,
    ];
    if (summary.network_stopped) {
      parts.push("koneksi/server berhenti, sisa antrean tetap lokal");
    }
    if (summary.attempted === 0) {
      parts.push("tidak ada antrean pending/failed");
    }
    const kind =
      summary.failed > 0 || summary.needs_review > 0 ? "warn" : summary.synced > 0 ? "ok" : "";
    setMessage(syncMessage, `${parts.join("; ")}.`, kind);
    await loadAll();
  } catch (error) {
    setMessage(syncMessage, formatError(error), "error");
  } finally {
    setBusy(false);
    nameInput.focus();
  }
});

setBusy(false);
refreshSafely();
