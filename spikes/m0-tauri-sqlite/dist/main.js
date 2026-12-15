import { validateTransaction } from "./validate.js";

const { invoke } = window.__TAURI__.core;

const form = document.querySelector("#tx-form");
const nameInput = document.querySelector("#name");
const amountInput = document.querySelector("#amount");
const saveButton = document.querySelector("#save");
const message = document.querySelector("#message");
const badge = document.querySelector("#db-badge");
const engineEl = document.querySelector("#db-engine");
const pathEl = document.querySelector("#db-path");
const countEl = document.querySelector("#db-count");
const listCount = document.querySelector("#list-count");
const tbody = document.querySelector("#tx-body");

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function setMessage(kind, text) {
  message.className = `message ${kind}`;
  message.textContent = text;
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch],
  );
}

function renderStatus(status) {
  engineEl.textContent = status.engine;
  pathEl.textContent = status.path;
  countEl.textContent = String(status.count);
  badge.textContent = status.exists ? "SQLite aktif" : "Database belum dibuat";
  badge.className = `badge ${status.exists ? "ok" : "warn"}`;
}

function renderList(list) {
  listCount.textContent = `${list.length} transaksi`;
  if (list.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="muted">Belum ada transaksi.</td></tr>';
    return;
  }
  tbody.innerHTML = list
    .map(
      (t) => `
    <tr>
      <td>${t.id}</td>
      <td>${escapeHtml(t.name)}</td>
      <td class="right">${rupiah.format(t.amount)}</td>
      <td class="mono">${escapeHtml(t.created_at)}</td>
    </tr>`,
    )
    .join("");
}

async function refresh() {
  try {
    const [list, status] = await Promise.all([
      invoke("list_transactions"),
      invoke("db_status"),
    ]);
    renderList(list);
    renderStatus(status);
  } catch (error) {
    setMessage(
      "error",
      `SYS-00: database lokal gagal dibaca. Coba lagi. (${String(error)})`,
    );
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const check = validateTransaction(nameInput.value, amountInput.value);
  if (!check.ok) {
    setMessage("error", `${check.code}: ${check.message}`);
    (check.message.includes("Nominal") ? amountInput : nameInput).focus();
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Menyimpan…";
  try {
    await invoke("add_transaction", {
      name: check.name,
      amount: check.amount,
    });
    form.reset();
    nameInput.focus();
    setMessage(
      "success",
      "Transaksi tersimpan. Selanjutnya: tambah transaksi lain.",
    );
    await refresh();
  } catch (error) {
    setMessage("error", `${String(error)} Coba lagi.`);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Simpan transaksi";
  }
});

refresh();
