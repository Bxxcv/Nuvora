import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CreditCard,
  Fingerprint,
  LayoutDashboard,
  LoaderCircle,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Modal } from "./Modal";
import { AttendancePreview, Dashboard, ProductArt } from "./ProductPreview";
import { demoData } from "../demo";
import { createDemoOrder, loadDemoOrders, saveDemoOrders } from "../lib/demoStore";
import { rupiah } from "../lib/api";
import type { DemoData, DemoOrder } from "../types";
export function DemoModal({
  onClose,
  onStart,
}: {
  onClose: () => void;
  onStart: () => void;
}) {
  const [data, setData] = useState<DemoData>(() => ({
    ...demoData,
    orders: loadDemoOrders(),
  }));
  const [tab, setTab] = useState("owner");
  const [period, setPeriod] = useState("weekly");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paying, setPaying] = useState(false);
  const [order, setOrder] = useState<DemoOrder | null>(null);
  const [filter, setFilter] = useState("Semua");
  const changeQuantity = (id: string, amount: number) =>
    setCart((prev) => {
      const next = {
        ...prev,
        [id]: Math.min(99, Math.max(0, (prev[id] || 0) + amount)),
      };
      if (!next[id]) delete next[id];
      return next;
    });
  const total =
    data.pos.products.reduce(
      (sum, p) => sum + p.price * (cart[p.id] || 0),
      0,
    ) || 0;
  const pay = async () => {
    const created = createDemoOrder(data.pos.products, cart);
    if (!created) return;
    setPaying(true);
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    const orders = [created, ...data.orders].slice(0, 20);
    saveDemoOrders(orders);
    setOrder(created);
    setCart({});
    setData((prev) => ({ ...prev, orders }));
    setPaying(false);
  };
  return (
    <Modal title="Rasakan cara kerja yang lebih simpel." onClose={onClose} wide>
      <div className="demo-disclaimer">
        <span className="demo-label">LIVE DEMO</span>Eksplorasi dengan data
        ilustrasi. Tidak ada pembayaran nyata.
      </div>
      <div className="demo-tabs" role="group" aria-label="Pilih tampilan demo">
        <button
          type="button"
          aria-pressed={tab === "owner"}
          className={tab === "owner" ? "active" : ""}
          onClick={() => setTab("owner")}
        >
          <LayoutDashboard size={17} />
          Panel owner
        </button>
        <button
          type="button"
          aria-pressed={tab === "pos"}
          className={tab === "pos" ? "active" : ""}
          onClick={() => setTab("pos")}
        >
          <ShoppingBag size={17} />
          Point of Sale
        </button>
        <button
          type="button"
          aria-pressed={tab === "attendance"}
          className={tab === "attendance" ? "active" : ""}
          onClick={() => setTab("attendance")}
        >
          <Fingerprint size={17} />
          Absensi
        </button>
      </div>
      <div className="demo-content">
            {tab === "owner" && (
              <>
                <Dashboard
                  data={
                    period === "weekly" ? data.owner_weekly : data.owner_monthly
                  }
                  periodControl={
                    <label className="demo-period">
                      <select
                        aria-label="Periode laporan"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                      >
                        <option value="weekly">Minggu ini</option>
                        <option value="monthly">Bulan ini</option>
                      </select>
                      <ChevronDown size={11} />
                    </label>
                  }
                />
                <div className="demo-orders">
                  <b>
                    Transaksi demo Anda <span>{data.orders.length}</span>
                  </b>
                  {data.orders.length ? (
                    <div className="demo-order-list">
                      {data.orders.map((o) => (
                        <div key={o.id}>
                          <span>
                            <Check size={13} />
                            {o.reference}
                          </span>
                          <span>
                            {o.items.reduce((s, i) => s + i.quantity, 0)} item
                          </span>
                          <b>{rupiah(o.total)}</b>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>
                      Coba buat transaksi di tab Point of Sale. Transaksi
                      tersimpan akan muncul di sini.
                    </p>
                  )}
                </div>
              </>
            )}
            {tab === "attendance" && (
              <>
                <AttendancePreview data={data.attendance} />
                <p className="demo-help">
                  Preview read-only. Data kehadiran ini adalah ilustrasi, bukan
                  absensi karyawan sungguhan.
                </p>
              </>
            )}
            {tab === "pos" && (
              <div className="interactive-pos">
                <div className="interactive-catalog">
                  <div className="catalog-title">
                    <h3>Menu {data.pos.business}</h3>
                    <span>{data.pos.products.length} produk</span>
                  </div>
                  <div className="catalog-filters" role="group" aria-label="Filter kategori produk demo">
                    {[
                      "Semua",
                      ...new Set(data.pos.products.map((p) => p.category)),
                    ].map((c) => (
                      <button
                        type="button"
                        aria-pressed={filter === c}
                        className={filter === c ? "active" : ""}
                        key={c}
                        onClick={() => setFilter(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="catalog-grid">
                    {data.pos.products
                      .filter(
                        (p) => filter === "Semua" || p.category === filter,
                      )
                      .map((p) => (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => {
                            changeQuantity(p.id, 1);
                            setOrder(null);
                          }}
                          className="catalog-product"
                        >
                          <ProductArt product={p} />
                          <b>{p.name}</b>
                          <span>
                            {rupiah(p.price)}
                            <Plus size={16} />
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
                <div className="interactive-cart">
                  <div className="cart-title">
                    <h3>
                      <ShoppingCart size={17} />
                      Pesanan demo
                    </h3>
                    {Object.keys(cart).length > 0 && (
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => setCart({})}
                        aria-label="Kosongkan keranjang"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  {order && (
                    <div className="order-success" role="status">
                      <span>
                        <Check size={20} />
                      </span>
                      <b>Transaksi demo tersimpan!</b>
                      <p>{order.reference}</p>
                      <strong>{rupiah(order.total)}</strong>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setOrder(null)}
                      >
                        Buat pesanan baru <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                  {!order && !Object.keys(cart).length && (
                    <div className="empty-cart">
                      <ShoppingBag size={32} />
                      <b>Mulai dari menu favorit.</b>
                      <p>
                        Klik produk untuk menambahkan
                        <br />
                        ke pesanan Anda.
                      </p>
                    </div>
                  )}
                  {Object.entries(cart).map(([id, quantity]) => {
                    const p = data.pos.products.find((item) => item.id === id);
                    return p ? (
                      <div className="cart-line" key={id}>
                        <div>
                          <b>{p.name}</b>
                          <span>{rupiah(p.price * quantity)}</span>
                        </div>
                        <div className="quantity-control">
                          <button
                            type="button"
                            onClick={() => changeQuantity(id, -1)}
                            aria-label={`Kurangi ${p.name}`}
                          >
                            <Minus size={12} />
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            onClick={() => changeQuantity(id, 1)}
                            aria-label={`Tambah ${p.name}`}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    ) : null;
                  })}
                  <div className="cart-bottom">
                    <div>
                      <span>Total</span>
                      <strong>{rupiah(total)}</strong>
                    </div>
                    <button
                      type="button"
                      className="button primary"
                      disabled={!total || paying}
                      onClick={pay}
                    >
                      {paying ? (
                        <LoaderCircle className="spin" size={16} />
                      ) : (
                        <CreditCard size={16} />
                      )}
                      Bayar simulasi
                    </button>
                    <small>Tidak memproses uang atau pembayaran asli.</small>
                  </div>
                </div>
              </div>
            )}
      </div>
      <div className="demo-modal-footer">
        <span>Suka cara kerjanya? Jadikan ini bagian dari bisnis Anda.</span>
        <button type="button" className="button primary small" onClick={onStart}>
          Mulai gratis <ArrowRight size={14} />
        </button>
      </div>
    </Modal>
  );
}
