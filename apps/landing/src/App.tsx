import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion, useInView, animate } from "framer-motion";
import { useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronDown,
  CircleCheck,
  Coffee,
  Fingerprint,
  LayoutDashboard,
  Menu,
  Play,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Store,
  Utensils,
  X,
  Zap,
  Cloud,
  Layers3,
  Headphones,
  Plus,
  Minus,
  Mail,
} from "lucide-react";
import { siteContent } from "./content";
import { demoData } from "./demo";
import type { Feature, Plan } from "./types";
import {
  Dashboard,
  AttendancePreview,
  PosPreview,
} from "./components/ProductPreview";
import { DemoModal } from "./components/DemoModal";
import { LeadModal } from "./components/LeadModal";
import { Modal } from "./components/Modal";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      href="#"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="Nuvora, kembali ke atas"
    >
      <img
        className="brand-mark"
        src="/brand/nuvora-cat-mark.png"
        width="44"
        height="40"
        alt="Logo Nuvora — kucing biru dengan ikan"
        fetchPriority="high"
      />
      <span>
        nuvora<span className="brand-dot">.</span>
      </span>
    </a>
  );
}
const iconMap: Record<string, typeof Store> = {
  pos: Store,
  attendance: Fingerprint,
  owner: LayoutDashboard,
  coffee: Coffee,
  restaurant: Utensils,
  retail: ShoppingBag,
  salon: Scissors,
  outlets: Store,
  cloud: Cloud,
  layers: Layers3,
  support: Headphones,
  zap: Zap,
};
export function FeatureIcon({
  name,
  size = 24,
}: {
  name: string;
  size?: number;
}) {
  const Icon = iconMap[name] || CircleCheck;
  return <Icon size={size} strokeWidth={1.7} />;
}
function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 34 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
function Counter({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true, amount: 0.8 });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!visible || !ref.current) return;
    const el = ref.current;
    if (reduce) {
      el.textContent = String(value);
      return;
    }
    const ctrl = animate(0, value, {
      duration: 2,
      ease: "easeOut",
      onUpdate: (n) => {
        el.textContent = String(Math.round(n));
      },
    });
    return () => ctrl.stop();
  }, [visible, value, reduce]);
  return (
    <span className="counter">
      <span ref={ref}>0</span>
      {suffix}
    </span>
  );
}
export default function App() {
  const content = siteContent;
  const demo = demoData;
  const [menuOpen, setMenuOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [lead, setLead] = useState<{ plan: string; type: string } | null>(null);
  const [activeFeature, setActiveFeature] = useState("pos");
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [info, setInfo] = useState<"privacy" | "terms" | null>(null);
  const openLead = (plan = "", type = "signup") => setLead({ plan, type });
  const closeMenu = () => setMenuOpen(false);
  const active = content.features.find((f) => f.id === activeFeature);
  return (
    <>
      <div className="top-edge" />
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav
            className={menuOpen ? "nav-links is-open" : "nav-links"}
            aria-label="Navigasi utama"
          >
            <a href="#fitur" onClick={closeMenu}>
              Fitur <ChevronDown size={13} />
            </a>
            <a href="#solusi" onClick={closeMenu}>
              Solusi
            </a>
            <a href="#harga" onClick={closeMenu}>
              Harga
            </a>
            <a href="#unduh" onClick={closeMenu}>
              Unduh
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>
          </nav>
          <div className="header-actions">
            <button
              className="text-button desktop-demo"
              onClick={() => setDemoOpen(true)}
            >
              Lihat demo <ArrowUpRight size={15} />
            </button>
            <button className="button primary small" onClick={() => openLead()}>
              Mulai gratis <ArrowUpRight size={15} />
            </button>
            <button
              className="mobile-menu icon-button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <>
              <section className="hero container">
                <Reveal className="hero-copy">
                  <div className="eyebrow-pill">
                    <img className="tiny-logo" src="/brand/nuvora-cat-mark.png" width="19" height="17" alt="" />
                    {content.hero.badge}
                    <span className="pill-new">Kenalan, yuk!</span>
                  </div>
                  <h1>
                    {content.hero.title_first}
                    <br />
                    {content.hero.title_second}
                    <br />
                    <span className="hero-highlight">
                      {content.hero.title_accent}
                      <svg viewBox="0 0 280 18" fill="none" aria-hidden="true">
                        <path
                          d="M3 12C70 1 169 1 274 9M32 16C118 8 210 8 259 13"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    <span className="headline-period">.</span>
                  </h1>
                  <p className="hero-description">{content.hero.description}</p>
                  <div className="hero-buttons">
                    <button
                      className="button primary"
                      onClick={() => openLead()}
                    >
                      Mulai gratis <ArrowUpRight size={17} />
                    </button>
                    <button
                      className="watch-button"
                      onClick={() => setDemoOpen(true)}
                    >
                      <span className="play-icon">
                        <Play size={12} fill="currentColor" />
                      </span>
                      Lihat cara kerjanya
                    </button>
                  </div>
                  <div className="hero-assurance">
                    <span>
                      <CheckCheck size={15} />
                      Tanpa kartu kredit
                    </span>
                    <span>
                      <CheckCheck size={15} />
                      Setup mudah, langsung jalan
                    </span>
                  </div>
                  <div className="hero-note">
                    <span className="note-line" />
                    <span>
                      Bikin operasional ringan.
                      <br />
                      <strong>
                        Bikin bisnis punya ruang untuk berkembang.
                      </strong>
                    </span>
                  </div>
                </Reveal>
                <Reveal className="hero-visual" delay={0.14}>
                  <div className="visual-orbit orbit-one" />
                  <div className="visual-orbit orbit-two" />
                  <img className="deco-star star-one mascot-mark" src="/brand/nuvora-cat-mark.png" width="51" height="47" alt="" />
                  <span className="deco-star star-two">✧</span>
                  <div className="dot-grid" />
                  <button className="hero-dashboard" type="button" onClick={() => setDemoOpen(true)} aria-label="Coba dashboard Nuvora interaktif">
                    <Dashboard data={demo.owner_weekly} compact />
                  </button>
                  <div className="floating-team">
                    <span className="float-icon lavender">
                      <Fingerprint size={20} />
                    </span>
                    <div>
                      <b>Tim siap, bisnis jalan.</b>
                      <span>
                        <i className="green-dot" />
                        {demo.attendance.present} dari {demo.attendance.total}{" "}
                        tim sudah hadir
                      </span>
                    </div>
                    <span className="mini-check">
                      <Check size={12} />
                    </span>
                  </div>
                  <div className="hero-phone">
                    <div className="phone-island" />
                    <div className="phone-time">
                      9:41 <span>••• ▰</span>
                    </div>
                    <div className="phone-brand">
                      <img src="/brand/nuvora-cat-mark.png" width="13" height="12" alt="" />
                      nuvora<span>.</span>
                    </div>
                    <span className="phone-greeting">
                      Halo, {demo.attendance.employee.split(" ")[0]} 👋
                    </span>
                    <h4>
                      Siap untuk
                      <br />
                      hari yang produktif?
                    </h4>
                    <div className="phone-avatar">
                      {demo.attendance.initials}
                    </div>
                    <b className="phone-employee">{demo.attendance.employee}</b>
                    <span className="phone-job">{demo.attendance.role}</span>
                    <div className="phone-clock">
                      {demo.attendance.clock_in}
                      <span>Jam masuk hari ini</span>
                    </div>
                    <div className="phone-success">
                      <CircleCheck size={13} />
                      Berhasil check-in
                    </div>
                    <div className="phone-location">
                      <Store size={11} />
                      {demo.attendance.location}
                    </div>
                    <div className="phone-bottom-nav">
                      <LayoutDashboard size={13} />
                      <Fingerprint size={15} />
                      <span className="phone-profile" />
                    </div>
                  </div>
                  <div className="floating-payment">
                    <span className="float-icon mint">
                      <Check size={21} />
                    </span>
                    <div>
                      <b>Pembayaran berhasil!</b>
                      <span>{demo.owner_weekly.notification}</span>
                    </div>
                    <span className="payment-spark">✦</span>
                  </div>
                  <button className="visual-caption" onClick={() => setDemoOpen(true)}>
                    <span />
                    <span>Jelajahi demo. Rasakan bedanya.</span><ArrowUpRight size={12} />
                  </button>
                </Reveal>
              </section>
              <section
                className="industries container"
                aria-label="Jenis bisnis"
              >
                <p>TEMAN TUMBUH UNTUK BERBAGAI BISNIS</p>
                <div className="industry-row">
                  {content.industries.map((i) => (
                    <div key={i.name}>
                      <FeatureIcon name={i.icon} size={24} />
                      <span>{i.name}</span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="features-section" id="fitur">
                <svg
                  className="section-wave"
                  viewBox="0 0 1440 52"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 10C160 55 260 45 420 26C610 2 750 6 950 32C1120 55 1290 40 1440 5V52H0V10Z"
                    fill="currentColor"
                  />
                </svg>
                <div className="container">
                  <Reveal className="section-heading">
                    <span className="section-kicker">
                      BISNIS KOMPLEKS, SOLUSINYA SIMPEL
                    </span>
                    <h2>
                      Satu Nuvora.
                      <br />
                      Banyak hal jadi <span>lebih mudah.</span>
                    </h2>
                    <p>
                      Tidak perlu pindah-pindah aplikasi. Semua kebutuhan bisnis
                      Anda,
                      <br className="desktop-break" />
                      saling terhubung dalam satu ekosistem.
                    </p>
                  </Reveal>
                  <div className="feature-grid">
                    {content.features.map((f: Feature, i: number) => (
                      <Reveal
                        className={`feature-card feature-${f.id}`}
                        key={f.id}
                        delay={i * 0.16}
                      >
                        <span className="feature-icon">
                          <FeatureIcon name={f.id} size={25} />
                        </span>
                        <span className="feature-label">{f.label}</span>
                        <h3>{f.title}</h3>
                        <p>{f.description}</p>
                        <a
                          href="#solusi"
                          onClick={() => setActiveFeature(f.id)}
                        >
                          Jelajahi fitur <ArrowUpRight size={17} />
                        </a>
                        <span className="feature-card-number">0{i + 1}</span>
                      </Reveal>
                    ))}
                  </div>
                </div>
              </section>
              <section id="solusi" className="solution-section container">
                <Reveal className="solution-top">
                  <div>
                    <span className="section-kicker">
                      KENALI PARTNER BISNIS ANDA
                    </span>
                    <h2>
                      Bukan sekadar aplikasi.
                      <br />
                      Ini cara kerja yang <span>lebih baik.</span>
                    </h2>
                  </div>
                  <p>
                    Lebih sedikit pekerjaan manual.
                    <br />
                    Lebih banyak waktu untuk hal yang berarti.
                  </p>
                </Reveal>
                <div
                  className="feature-tabs"
                  role="tablist"
                  aria-label="Jelajahi produk"
                >
                  {content.features.map((f) => (
                    <button
                      key={f.id}
                      id={`tab-${f.id}`}
                      aria-selected={activeFeature === f.id}
                      aria-controls="feature-panel"
                      role="tab"
                      className={activeFeature === f.id ? "active" : ""}
                      onClick={() => setActiveFeature(f.id)}
                    >
                      <FeatureIcon name={f.id} size={18} />
                      {f.label}
                    </button>
                  ))}
                </div>
                {active && (
                  <div
                    className="solution-detail"
                    id="feature-panel"
                    role="tabpanel"
                    aria-labelledby={`tab-${active.id}`}
                  >
                    <div className={`solution-preview preview-${active.id}`}>
                      <div className="preview-window">
                        <div className="window-controls">
                          <i />
                          <i />
                          <i />
                          <span>nuvora / {active.label.toLowerCase()}</span>
                          <ShieldCheck size={12} />
                        </div>
                        {activeFeature === "pos" ? (
                          <PosPreview data={demo.pos} />
                        ) : activeFeature === "attendance" ? (
                          <AttendancePreview data={demo.attendance} />
                        ) : (
                          <Dashboard data={demo.owner_weekly} />
                        )}
                      </div>
                      <div className="preview-caption">
                        <span className="green-dot" />
                        Preview produk · data ilustrasi
                      </div>
                    </div>
                    <motion.div
                      className="solution-copy"
                      key={active.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <span className="section-kicker">{active.tagline}</span>
                      <h3>{active.detail_title}</h3>
                      <p>{active.detail_description}</p>
                      <ul className="check-list">
                        {active.benefits.map((b) => (
                          <li key={b}>
                            <CircleCheck size={17} />
                            {b}
                          </li>
                        ))}
                      </ul>
                      <button
                        className="text-button purple"
                        onClick={() => setDemoOpen(true)}
                      >
                        Coba demo interaktif <ArrowRight size={17} />
                      </button>
                    </motion.div>
                  </div>
                )}
              </section>
              <section className="stats-section">
                <div className="container stats-inner">
                  <Reveal className="stats-intro">
                    <span className="section-kicker">
                      LEBIH RINGKAS. LEBIH BERDAYA.
                    </span>
                    <h2>
                      Ruang lebih untuk
                      <br />
                      <span>tumbuh.</span>
                    </h2>
                  </Reveal>
                  <div className="stats-grid">
                    {content.stats.map((s, i) => (
                      <Reveal
                        className="stat-item"
                        delay={i * 0.15}
                        key={s.label}
                      >
                        <Counter value={s.value} suffix={s.suffix} />
                        <b>{s.label}</b>
                        <p>{s.description}</p>
                      </Reveal>
                    ))}
                  </div>
                </div>
              </section>
              <section className="why-section container">
                <Reveal className="section-heading">
                  <span className="section-kicker">
                    TENANG, KAMI PIKIRKAN DETAILNYA
                  </span>
                  <h2>
                    Anda fokus berkembang.
                    <br />
                    Nuvora bantu <span>selebihnya.</span>
                  </h2>
                </Reveal>
                <div className="benefits-row">
                  {content.benefits.map((b, i) => (
                    <Reveal
                      className="benefit-item"
                      key={b.title}
                      delay={i * 0.14}
                    >
                      <span className="benefit-icon">
                        <FeatureIcon name={b.icon} />
                      </span>
                      <h3>{b.title}</h3>
                      <p>{b.description}</p>
                    </Reveal>
                  ))}
                </div>
              </section>
              <section className="pricing-section" id="harga">
                <div className="container">
                  <Reveal className="section-heading">
                    <span className="section-kicker">
                      INVESTASI KECIL, LANGKAH BESAR
                    </span>
                    <h2>
                      Pas untuk bisnis.
                      <br />
                      <span>Masuk akal untuk budget.</span>
                    </h2>
                    <p>
                      Harga transparan, tanpa biaya tersembunyi. Pilih ruang
                      tumbuh Anda.
                    </p>
                  </Reveal>
                  <div className="pricing-grid">
                    {content.plans.map((p: Plan, i: number) => (
                      <Reveal
                        key={p.name}
                        delay={i * 0.16}
                        className={`price-card ${p.popular ? "popular" : ""}`}
                      >
                        {p.popular && (
                          <div className="popular-label">
                            PALING PAS UNTUK TUMBUH <span>✦</span>
                          </div>
                        )}
                        <div className="plan-header">
                          <span className="plan-icon">
                            <FeatureIcon name={p.icon} size={20} />
                          </span>
                          <h3>{p.name}</h3>
                        </div>
                        <p className="plan-description">{p.description}</p>
                        <div className="price">
                          {p.price === 0 ? (
                            <b>Gratis</b>
                          ) : (
                            <>
                              <span>Rp</span>
                              <b>
                                {new Intl.NumberFormat("id-ID").format(p.price)}
                              </b>
                              <small>/{p.price_period}</small>
                            </>
                          )}
                        </div>
                        <span className="billing-note">{p.price_note}</span>
                        <button
                          className={`button ${p.popular ? "primary" : "outline"}`}
                          onClick={() => openLead(p.name)}
                        >
                          {p.price === 0 ? "Mulai gratis" : `Pilih paket ${p.name}`}{" "}
                          <ArrowUpRight size={16} />
                        </button>
                        <div className="plan-divider" />
                        <b className="included-title">{p.included_title}</b>
                        <ul>
                          {p.features.map((f) => (
                            <li key={f}>
                              <Check size={15} />
                              {f}
                            </li>
                          ))}
                        </ul>
                      </Reveal>
                    ))}
                  </div>
                  <p className="pricing-footnote">
                    <ShieldCheck size={15} />
                    Paket Gratis bisa langsung dipakai tanpa kartu kredit.
                    Fitur paket mengikuti tahap rilis; demo memakai data
                    ilustrasi.
                  </p>
                </div>
              </section>
              <section className="faq-section container" id="faq">
                <Reveal className="faq-intro">
                  <span className="section-kicker">KENAL LEBIH DEKAT</span>
                  <h2>
                    Masih ada
                    <br />
                    <span>tanda tanya?</span>
                  </h2>
                  <p>
                    Tenang, kami bantu jawab.
                    <br />
                    Belum menemukan yang Anda cari?
                  </p>
                  <button
                    className="text-button purple"
                    onClick={() => openLead("", "question")}
                  >
                    Ngobrol dengan tim kami <ArrowUpRight size={16} />
                  </button>
                </Reveal>
                <div className="faq-list">
                  {content.faqs.map((f, i) => (
                    <div
                      key={f.question}
                      className={`faq-item ${faqOpen === i ? "open" : ""}`}
                    >
                      <button
                        aria-expanded={faqOpen === i}
                        aria-controls={`faq-answer-${i}`}
                        onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                      >
                        {f.question}
                        {faqOpen === i ? (
                          <Minus size={17} />
                        ) : (
                          <Plus size={17} />
                        )}
                      </button>
                      <div id={`faq-answer-${i}`} hidden={faqOpen !== i}>
                        <p>{f.answer}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="download-section container" id="unduh">
                <Reveal className="download-card">
                  <div className="download-copy">
                    <span className="section-kicker">PASANG & GUNAKAN</span>
                    <h2>Nuvora di HP dan komputer Anda.</h2>
                    <p>
                      Nuvora POS berjalan di browser dan bisa dipasang seperti
                      aplikasi lewat menu “Instal aplikasi” atau “Tambahkan ke
                      layar utama”. Aplikasi desktop dan toko aplikasi menyusul
                      pada tahap rilis berikutnya.
                    </p>
                  </div>
                  <div className="download-steps">
                    <div>
                      <b>1. Siapkan usaha</b>
                      <span>Daftar dan isi nama usaha serta produk awal.</span>
                    </div>
                    <div>
                      <b>2. Buka workspace</b>
                      <span>Gunakan Nuvora POS dari browser HP atau komputer.</span>
                    </div>
                    <div>
                      <b>3. Pasang sebagai aplikasi</b>
                      <span>Pilih “Instal aplikasi” atau “Tambahkan ke layar utama”.</span>
                    </div>
                  </div>
                  <button
                    className="button primary"
                    onClick={() => openLead("", "signup")}
                  >
                    Catat minat akun gratis <ArrowUpRight size={16} />
                  </button>
                </Reveal>
              </section>
              <section className="cta-wrap container">
                <Reveal className="cta-section">
                  <span className="cta-orbit" />
                  <div className="cta-copy">
                    <span className="section-kicker">
                      LANGKAH BESAR DIMULAI DARI SINI
                    </span>
                    <h2>
                      Bisnis Anda, versi <span>lebih baik.</span>
                    </h2>
                    <p>
                      Lebih teratur hari ini. Lebih siap untuk hari esok.
                      Bersama Nuvora.
                    </p>
                  </div>
                  <div className="cta-actions">
                    <button
                      className="button primary"
                      onClick={() => openLead()}
                    >
                      Yuk, mulai gratis <ArrowUpRight size={17} />
                    </button>
                    <span>
                      <Check size={13} />
                      Gratis untuk 2 pengguna. Tanpa kartu kredit.
                    </span>
                  </div>
                </Reveal>
              </section>
        </>
      </main>
      <footer className="site-footer container">
        <div className="footer-top">
          <div className="footer-about">
            <Brand />
            <p>
              Satu tempat untuk operasional yang rapi
              <br />
              dan bisnis yang terus bertumbuh.
            </p>
            <span className="made-for">
              Dibuat untuk langkah besar bisnis Indonesia.
            </span>
          </div>
          <div className="footer-column">
            <b>Produk</b>
            <a href="#solusi" onClick={() => setActiveFeature("pos")}>
              Point of Sale
            </a>
            <a href="#solusi" onClick={() => setActiveFeature("attendance")}>
              Absensi tim
            </a>
            <a href="#solusi" onClick={() => setActiveFeature("owner")}>
              Panel owner
            </a>
          </div>
          <div className="footer-column">
            <b>Jelajahi</b>
            <a href="#fitur">Fitur Nuvora</a>
            <a href="#harga">Pilihan paket</a>
            <a href="#unduh">Unduh aplikasi</a>
            <button onClick={() => setDemoOpen(true)}>Demo interaktif</button>
          </div>
          <div className="footer-column">
            <b>Teman bicara</b>
            <a href="#faq">Pusat bantuan</a>
            <button onClick={() => openLead("", "question")}>
              Hubungi kami <ArrowUpRight size={12} />
            </button>
            <span className="footer-status">
              <span className="green-dot" />
              Siap bantu bisnis Anda
            </span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Nuvora. Tumbuh bersama, lebih jauh.
          </span>
          <div>
            <button onClick={() => setInfo("privacy")}>
              Kebijakan privasi
            </button>
            <button onClick={() => setInfo("terms")}>Syarat & ketentuan</button>
            <span className="language-label">
              ID <ChevronDown size={11} />
            </span>
          </div>
        </div>
      </footer>
      {demoOpen && (
        <DemoModal
          onClose={() => setDemoOpen(false)}
          onStart={() => {
            setDemoOpen(false);
            openLead();
          }}
        />
      )}
      {lead && (
        <LeadModal
          plan={lead.plan}
          type={lead.type}
          plans={content?.plans || []}
          onClose={() => setLead(null)}
        />
      )}
      {info && (
        <Modal
          title={
            info === "privacy"
              ? "Privasi Anda, prioritas kami."
              : "Kenali layanan Nuvora."
          }
          onClose={() => setInfo(null)}
        >
          <div className="policy-content">
            {info === "privacy" ? (
              <>
                <p>
                  Formulir Nuvora menyimpan nama, email, informasi bisnis, dan
                  detail yang Anda berikan di database Supabase untuk mencatat
                  permintaan akun gratis atau pertanyaan.
                </p>
                <h3>Kendali atas data Anda</h3>
                <p>
                  Setelah mengirim formulir, Anda dapat mengubah atau menghapus
                  permintaan melalui dialog konfirmasi sebelum ditutup. Detail
                  permintaan dilindungi dengan kunci akses unik dan tidak
                  ditampilkan secara publik.
                </p>
                <h3>Penyimpanan lokal</h3>
                <p>
                  Demo menyimpan transaksi simulasi di penyimpanan lokal browser
                  Anda. Jangan gunakan data pembayaran, data karyawan, atau
                  informasi pelanggan asli dalam demo.
                </p>
                <button
                  className="button outline"
                  onClick={() => {
                    setInfo(null);
                    openLead("", "privacy");
                  }}
                >
                  <Mail size={15} />
                  Ajukan pertanyaan privasi
                </button>
              </>
            ) : (
              <>
                <p>
                  Website ini memperkenalkan Nuvora dan menyediakan demo produk
                  interaktif. Semua angka operasional di preview adalah data
                  ilustrasi, bukan laporan bisnis nyata.
                </p>
                <h3>Permintaan layanan</h3>
                <p>
                  Tombol mulai gratis mencatat minat akun gratis, bukan membuat
                  akun operasional secara otomatis. Tidak ada kartu kredit,
                  penagihan, email otomatis, atau pembayaran nyata di halaman
                  ini.
                </p>
                <h3>Paket dan demo</h3>
                <p>
                  Pilihan paket yang ditampilkan mengikuti penawaran Nuvora:
                  Gratis dan Pro Rp399.000 per tahun. Ketersediaan fitur
                  mengikuti tahap rilis dan dikonfirmasi saat onboarding.
                  Transaksi di demo hanya tersimpan di browser Anda sebagai
                  simulasi.
                </p>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
