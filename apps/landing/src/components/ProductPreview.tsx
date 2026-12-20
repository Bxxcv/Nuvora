import {
  ArrowDown,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  Coffee,
  CreditCard,
  Croissant,
  Fingerprint,
  LayoutDashboard,
  MoreHorizontal,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import type { AttendanceData, OwnerData, PosData, Product } from "../types";
import { rupiah } from "../lib/api";

export function ProductArt({ product }: { product: Product }) {
  const Icon =
    product.icon === "food"
      ? Croissant
      : product.icon === "bag"
        ? ShoppingBag
        : Coffee;
  return (
    <div className={`product-art art-${product.color}`}>
      <span className="art-circle" />
      <Icon size={34} strokeWidth={1.4} />
      <span className="art-shadow" />
    </div>
  );
}
export function Dashboard({
  data,
  compact = false,
  periodControl,
}: {
  data: OwnerData;
  compact?: boolean;
  periodControl?: React.ReactNode;
}) {
  const max = Math.ceil(Math.max(...data.chart, 1) / 3) * 3;
  const pts = data.chart.map((n, i) => [
    (i * 360) / (data.chart.length - 1),
    105 - (n / max) * 90,
  ]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const area = `${line} L360,105 L0,105 Z`;
  return (
    <div className={`dashboard-preview ${compact ? "compact" : ""}`}>
      <aside className="dash-sidebar">
        <div className="dash-logo">
          <img src="/brand/nuvora-cat-mark.png" width="20" height="18" alt="Logo Nuvora" />nuvora.
        </div>
        <div className="dash-workspace">
          <span>K</span>
          <div>
            {data.business}
            <small>Workspace demo</small>
          </div>
          <ChevronDown size={8} />
        </div>
        <span className="dash-menu-caption">WORKSPACE</span>
        <div className="dash-nav-item selected">
          <LayoutDashboard />
          Ringkasan
        </div>
        <div className="dash-nav-item">
          <ShoppingBag />
          Transaksi
        </div>
        <div className="dash-nav-item">
          <Store />
          Produk
        </div>
        <div className="dash-nav-item">
          <Users />
          Karyawan
        </div>
        <div className="dash-nav-item">
          <BarChart3 />
          Laporan
        </div>
        <div className="dash-side-bottom">
          <Settings />
          Pengaturan
        </div>
        <div className="dash-user">
          <span>OD</span>
          <div>
            Owner demo<small>Owner</small>
          </div>
        </div>
      </aside>
      <div className="dash-body">
        <div className="dash-topbar">
          <span>
            Workspace <b>/ Ringkasan</b>
          </span>
          <div>
            <Search size={10} />
            <Bell size={10} />
            <span className="dash-user-dot">A</span>
          </div>
        </div>
        <div className="dash-content">
          <div className="dash-title-row">
            <div>
              <h4>
                Ringkasan bisnis <span>👋</span>
              </h4>
              <p>Hari yang baik untuk terus bertumbuh.</p>
            </div>
            {periodControl || (
              <span className="dash-period">
                {data.period}
                <ChevronDown size={8} />
              </span>
            )}
          </div>
          <div className="dash-stats">
            <div>
              <span>
                <Wallet size={11} />
                Total penjualan
              </span>
              <b>{rupiah(data.revenue)}</b>
              <small>
                <ArrowUpRight size={9} />
                {data.revenue_change} <em>dari periode lalu</em>
              </small>
            </div>
            <div>
              <span>
                <Receipt size={11} />
                Transaksi
              </span>
              <b>
                {data.transactions}
                <i> transaksi</i>
              </b>
              <small>
                <ArrowUpRight size={9} />
                {data.transaction_change} <em>periode lalu</em>
              </small>
            </div>
            <div>
              <span>
                <CreditCard size={11} />
                Rata-rata penjualan
              </span>
              <b>{rupiah(data.average)}</b>
              <small className="neutral">Per transaksi</small>
            </div>
          </div>
          <div className="dash-chart">
            <div className="chart-title">
              <b>Analisis penjualan</b>
              <span>
                <i />
                Penjualan
                <MoreHorizontal size={12} />
              </span>
            </div>
            <div className="chart-layout">
              <div className="chart-y-labels">
                <span>{max} jt</span>
                <span>{(max * 2) / 3} jt</span>
                <span>{max / 3} jt</span>
                <span>0</span>
              </div>
              <div className="chart-area">
                <svg
                  viewBox="0 0 360 110"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Grafik penjualan ilustrasi"
                >
                  <defs>
                    <linearGradient
                      id={compact ? "chart-fill-compact" : "chart-fill"}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop stopColor="#013efb" stopOpacity=".23" />
                      <stop offset="1" stopColor="#013efb" stopOpacity=".015" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 15H360M0 45H360M0 75H360M0 105H360"
                    stroke="#e6ecfa"
                    strokeDasharray="3 3"
                  />
                  <path
                    d={area}
                    fill={`url(#${compact ? "chart-fill-compact" : "chart-fill"})`}
                  />
                  <path
                    d={line}
                    fill="none"
                    stroke="#013efb"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {pts.map((p, i) => (
                    <circle
                      key={i}
                      cx={p[0]}
                      cy={p[1]}
                      r="2.5"
                      fill="#013efb"
                      stroke="white"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
                <div className="chart-labels">
                  {data.chart_labels.map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="dash-bottom">
            <div className="dash-transactions">
              <div className="chart-title">
                <b>Transaksi terbaru</b>
                <ArrowUpRight size={10} />
              </div>
              <div className="tiny-table-head">
                <span>Transaksi</span>
                <span>Total</span>
                <span>Status</span>
              </div>
              {data.transactions_list.slice(0, compact ? 2 : 3).map((t) => (
                <div className="tiny-table-row" key={t.reference}>
                  <span>
                    <i className="transaction-icon">
                      <Receipt size={10} />
                    </i>
                    <span>
                      {t.reference}
                      <small>
                        {t.time} · {t.method}
                      </small>
                    </span>
                  </span>
                  <b>{rupiah(t.total)}</b>
                  <span className="paid-badge">Lunas</span>
                </div>
              ))}
            </div>
            <div className="best-seller">
              <div className="chart-title">
                <b>Terlaris</b>
                <span>↗</span>
              </div>
              <div className="best-coffee">
                <Coffee size={24} />
              </div>
              <b>{data.best_seller.name}</b>
              <span>
                {data.best_seller.quantity} terjual <ArrowUpRight size={9} />
              </span>
            </div>
          </div>
          <div className="dash-data-note">DATA ILUSTRASI · DEMO WORKSPACE</div>
        </div>
      </div>
    </div>
  );
}
export function PosPreview({ data }: { data: PosData }) {
  const chosen = data.products.slice(0, 2);
  return (
    <div className="pos-preview">
      <div className="pos-preview-header">
        <span>
          <img className="tiny-brand" src="/brand/nuvora-cat-mark.png" width="20" height="18" alt="Logo Nuvora" />
          {data.business}
        </span>
        <span>
          <span className="green-dot" />
          Kasir aktif
        </span>
      </div>
      <div className="pos-preview-body">
        <div className="pos-products">
          <h4>Pesanan baik dimulai di sini.</h4>
          <div className="preview-search">
            <Search size={12} />
            Cari menu favorit…
          </div>
          <div className="pos-mini-tabs">
            <b>Semua menu</b>
            <span>Kopi</span>
            <span>Makanan</span>
          </div>
          <div className="preview-product-grid">
            {data.products.slice(0, 4).map((p) => (
              <div className="preview-product" key={p.id}>
                <ProductArt product={p} />
                <b>{p.name}</b>
                <span>
                  {rupiah(p.price)}
                  <i>+</i>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="pos-receipt">
          <div className="receipt-title">
            <b>Pesanan baru</b>
            <MoreHorizontal size={13} />
          </div>
          <span className="receipt-order">{data.order_number} · Dine in</span>
          <div className="receipt-customer">
            <Users size={11} />
            Pelanggan umum
            <ChevronDown size={10} />
          </div>
          {chosen.map((p) => (
            <div className="receipt-item" key={p.id}>
              <div>
                <b>{p.name}</b>
                <span>1 × {rupiah(p.price)}</span>
              </div>
              <span>1</span>
            </div>
          ))}
          <div className="receipt-spacer" />
          <div className="receipt-subtotal">
            <span>Subtotal</span>
            <b>{rupiah(chosen.reduce((s, p) => s + p.price, 0))}</b>
          </div>
          <div className="receipt-subtotal">
            <span>Pajak</span>
            <b>Rp0</b>
          </div>
          <div className="receipt-total">
            <b>Total</b>
            <b>{rupiah(chosen.reduce((s, p) => s + p.price, 0))}</b>
          </div>
          <div className="receipt-pay">
            <CreditCard size={12} />
            Lanjut pembayaran <ArrowUpRight size={12} />
          </div>
          <span className="receipt-safe">
            <Check size={10} />
            Simpel. Cepat. Tercatat.
          </span>
        </div>
      </div>
    </div>
  );
}
export function AttendancePreview({ data }: { data: AttendanceData }) {
  return (
    <div className="attendance-preview">
      <div className="attendance-title">
        <div>
          <span className="section-kicker">TIM ANDA, LEBIH TERORGANISIR</span>
          <h4>Kehadiran tim</h4>
          <p>
            {data.date} · {data.location}
          </p>
        </div>
        <span className="attendance-icon">
          <Fingerprint size={26} />
        </span>
      </div>
      <div className="attendance-stats">
        <div>
          <span>Total karyawan</span>
          <b>
            {data.total}
            <small> orang</small>
          </b>
        </div>
        <div>
          <span>Hadir hari ini</span>
          <b className="green-text">
            {data.present}
            <small> orang</small>
          </b>
        </div>
        <div>
          <span>Belum hadir</span>
          <b>
            {data.total - data.present}
            <small> orang</small>
          </b>
        </div>
      </div>
      <div className="attendance-table">
        <div className="attendance-table-head">
          <span>Nama karyawan</span>
          <span>Jam masuk</span>
          <span>Status</span>
        </div>
        {data.team.map((t, i) => (
          <div className="attendance-row" key={t.name}>
            <div>
              <span className={`staff-avatar avatar-${i % 3}`}>
                {t.initials}
              </span>
              <span>
                <b>{t.name}</b>
                <small>{t.role}</small>
              </span>
            </div>
            <span>{t.time}</span>
            <span className="staff-status">
              <Check size={10} />
              {t.status}
            </span>
          </div>
        ))}
      </div>
      <div className="attendance-footer">
        <ShieldIcon />
        Data tersinkron ke panel owner secara real-time
        <ArrowDown size={12} />
      </div>
    </div>
  );
}
function ShieldIcon() {
  return <Check size={12} />;
}
