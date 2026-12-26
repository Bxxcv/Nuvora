const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
}
const files = [
  ...walk("dist/assets"),
  ...walk("dist/_expo/static/js/web"),
  ...walk("dist/icons"),
  "dist/manifest.webmanifest",
  "dist/asset-guard.js",
]
  .filter((p) => /\.(png|jpe?g|webp|gif|ttf|js|webmanifest)$/.test(p))
  .map((p) => "/" + p.replace(/^dist\//, ""));
// Start fetching the waving illustration before the app bundle is ready.
const wave = files.find((file) => /\/nubi-wave\.[a-f0-9]+\.webp$/.test(file));
const id = crypto
  .createHash("sha256")
  .update(files.join("\n"))
  .digest("hex")
  .slice(0, 12);
const sw = fs
  .readFileSync("public/sw.js", "utf8")
  .replace("BUILD_ID", id)
  .replace(/\/\* PRECACHE \*\/\s*\[\]/, JSON.stringify(files));
fs.writeFileSync("dist/sw.js", sw);
const html = fs
  .readFileSync("dist/index.html", "utf8")
  .replace('lang="en"', 'lang="id"')
  // Inline only the cold-start placeholder: it works before JS, fonts or images arrive.
  .replace(
    '<div id="root"></div>',
    `<div id="root"><div id="nuvora-boot" role="status" aria-label="Memuat Nuvora" aria-busy="true"><div aria-hidden="true"><i></i><b></b><b></b></div></div></div>`,
  )
  .replace(
    "</head>",
    `<link rel="preload" as="image" href="${wave}" fetchpriority="high"><style>#nuvora-boot{flex:1;display:grid;place-items:center;background:#f2f6fc}#nuvora-boot>div{display:grid;justify-items:center;gap:16px}#nuvora-boot i{width:min(65vw,268px);aspect-ratio:1.16;border-radius:140px 140px 6px 6px;background:#d9e4f1 url('${wave}') center center/cover no-repeat}#nuvora-boot b{animation:nuvora-boot-pulse 1.5s ease-in-out infinite alternate;display:block;width:136px;height:18px;border-radius:6px;background:#d9e4f1}#nuvora-boot b:last-child{width:178px;height:9px}@keyframes nuvora-boot-pulse{from{opacity:.55}to{opacity:1}}@media(prefers-reduced-motion:reduce){#nuvora-boot b{animation:none}}</style></head>`,
  )

  .replace(
    "</head>",
    `<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" sizes="180x180" href="/icons/nuvora-180-v2.png"><meta name="apple-mobile-web-app-title" content="Nuvora"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><style>body{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}img,svg,canvas,video{-webkit-user-drag:none;-webkit-touch-callout:none}input,textarea,[contenteditable="true"]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}@media print{body{visibility:hidden}}</style><script src="/asset-guard.js" defer></script></head>`,
  )
  .replace(
    "<title>Nuvora</title>",
    '<title>Nuvora — Ruang Karyawan</title>\n<meta name="theme-color" content="#244de8"/><meta name="description" content="Ruang pribadi karyawan Nuvora untuk absensi foto dan lokasi, jadwal kerja, dan riwayat kehadiran."/>',
  );
fs.writeFileSync("dist/index.html", html);
console.log(
  `Offline shell ready: ${files.length} versioned assets, build ${id}.`,
);
