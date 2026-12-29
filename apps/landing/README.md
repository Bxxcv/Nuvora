# Nuvora Landing

Landing page publik Nuvora (React 19 + Vite + TypeScript). Source implementasi: `src/App.tsx` dan `src/content.ts`; teks halaman bukan sumber kebenaran untuk entitlement server.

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
- `src/content.ts`: konten statis dan salinan paket yang ditampilkan.
- `src/demo.ts`, `src/lib/demoStore.ts`: data ilustrasi dan transaksi demo yang tersimpan di localStorage browser.
- `src/components/`: modal demo, formulir lead, preview produk.
- `public/brand/`: aset logo Nuvora.

Deploy sebagai project terpisah dengan root directory `apps/landing`.

Catatan audit 28 Des 2026: teks landing menyatakan batas Free 3 pengguna, sedangkan migration lokal terbaru menetapkan 6 akun aktif total. Jangan menganggap salinan di landing sama dengan batas yang ditegakkan server; selaraskan terpisah setelah diverifikasi.
