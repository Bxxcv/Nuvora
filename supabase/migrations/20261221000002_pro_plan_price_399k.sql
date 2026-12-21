-- Selaraskan harga paket Pro dengan keputusan pemilik (Rp399.000/tahun).
update public.platform_settings
set pro_plan_price = 399000
where pro_plan_price is distinct from 399000;
