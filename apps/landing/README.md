# Nuvora Landing

Landing page publik Nuvora (React 19 + Vite + TypeScript). Fitur: hero, fitur POS/absensi/panel owner, demo interaktif lokal, paket Gratis + Pro Rp399.000/tahun, bagian unduh PWA, FAQ, dan formulir minat/pertanyaan.

## Menjalankan
```bash
npm install --ignore-scripts
npm run dev
npm run build
npm run lint
```

## Env server
Formulir minat memakai serverless function `api/v2/landing/leads.js` (Vercel: `/api/v2/landing/leads`). Isi env server berikut di hosting; tidak perlu service-role key dan tidak ada secret di klien.

```
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=<anon/publishable key>
```

Function memanggil RPC `landing_lead_create`, `landing_lead_get`, `landing_lead_update`, `landing_lead_delete` (migration `20261220000006_landing_leads.sql` dan `20261220000007_fix_landing_lead_update.sql`). Tabel `landing_leads` ber-RLS, tanpa akses langsung untuk anon/authenticated; perubahan/penghapusan memakai `id` + kunci akses unik.

## Isi
- `src/content.ts`: konten statis (harga mengikuti PRD: Gratis dan Pro Rp399.000/tahun, tanpa toggle bulanan/trial).
- `src/demo.ts`, `src/lib/demoStore.ts`: data ilustrasi dan transaksi demo yang tersimpan di localStorage browser.
- `src/components/`: modal demo, formulir lead, preview produk.
- `public/brand/`: aset logo Nuvora.

Deploy sebagai project terpisah dengan root directory `apps/landing`.
