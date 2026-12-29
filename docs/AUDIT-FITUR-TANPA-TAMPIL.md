# Audit Fitur Tanpa Tampilan

> **Status:** audit seluruh repo (database, RPC, API route, UI). Temuan ini memakai grep silang
> terhadap `supabase/migrations`, `apps/`, `src/`, dan `api/`. Fitur yang disebutkan di bawah
> memiliki tabel/RPC lengkap, tetapi tidak ada satu pun referensi di lapisan frontend/backend.

## Tabel Hasil

| No | Fitur | Lapisan yang Ada | Lapisan yang Hilang | Bukti | Tingkat |
|---|---|---|---|---|---|
| 1 | Payroll (payroll_settings, payroll_runs, payroll_slips) | `supabase/migrations/20261227000007_specs_payroll.sql:5` (payroll_settings), `:24` (payroll_runs), `:40` (payroll_slips); RPC: `payroll_setting_set` `:75`, `payroll_settings_list` `:118`, `payroll_my_settings` `:138`, `payroll_draft` `:153`, `payroll_adjust` `:278`, `payroll_mark_paid` `:332`, `payroll_approve` `:309`, `payroll_my_slips` `:383`, `payroll_run_detail` `:403`, `payroll_draft_delete` `:424` | Tidak ada referensi `payroll_*` di `apps/`, `src/`, `api/` | `grep -rn "payroll" apps src api` → 0 hasil | P0 |
| 2 | Debt (debt_entries, debt_payments, debt_allocations, debt_movements) | `supabase/migrations/20261227000006_specs_kasbon.sql:11` (debt_entries), `:27` (debt_payments), `:42` (debt_allocations), `:51` (debt_movements); RPC: `debt_customer_set_limit` `:107`, `debt_outstanding` `:86`, `debt_payment` `:208`, `debt_correction` `:276`, `debt_list` `:378`, `debt_customer_history` `:414` | Tidak ada referensi `debt_*` di `apps/`, `src/`, `api/` | `grep -rn "debt" apps src api` → 0 hasil | P0 |
| 3 | Ingredients & Recipes (ingredients, recipe_items, ingredient_purchases, ingredient_movements) | `supabase/migrations/20261227000005_specs_ingredients.sql:4` (ingredients), `:17` (recipe_items), `:26` (ingredient_purchases), `:44` (ingredient_movements); RPC: `recipe_set` `:137`, `recipe_items_json` `:175`, `recipe_list` `:191`, `ingredient_create` `:97`, `ingredient_purchase_record` `:222`, `ingredient_list` `:118`, `ingredient_movements_list` `:353` | Tidak ada referensi `ingredient_*`/`recipe_*` di `apps/`, `src/`, `api/` | `grep -rn "ingredient\|recipe" apps src api` → 0 hasil | P0 |
| 4 | Cash Shifts & Voids (cash_shifts, cash_movements, void_transactions) | `supabase/migrations/20261227000004_specs_cash_shifts.sql:4` (cash_shifts), `:38` (cash_movements), `:59` (void_transactions); RPC: `cash_shift_components` `:167`, `shift_open` `:217`, `shift_cash_move` `:309`, `shift_current` `:281`, `shift_close` `:372`, `cash_shift_voids` `:431`, `void_sale` (`20261227000005_specs_ingredients.sql:458`), `void_sale_kasbon` (`20261227000006_specs_kasbon.sql:330`) | Tidak ada referensi `cash_shift_*`, `void_sale*` di `apps/`, `src/`, `api/` | `grep -rn "cash_shift\|void_sale" apps src api` → 0 hasil | P0 |
| 5 | Stock Movements | `supabase/migrations/20261219000001_stock_ledger.sql:3` (stock_movements); RPC: `record_stock_movement` (`supabase/migrations/20261224160000_expenses_purchases.sql:8`) | Tidak ada referensi `stock_movements`/`record_stock_movement` di `apps/`, `src/`, `api/` | `grep -rn "stock_movements\|record_stock_movement" apps src api` → 0 hasil | P1 |
| 6 | PPN History | `supabase/migrations/20261219000003_super_admin_console_schema.sql:117` (ppn_history) | Tidak ada referensi `ppn_history` di `apps/`, `src/`, `api/` | `grep -rn "ppn_history" apps src api` → 0 hasil | P1 |
| 7 | Tenant Notes | `supabase/migrations/20261219000003_super_admin_console_schema.sql:130` (tenant_notes) | Tidak ada referensi `tenant_notes` di `apps/`, `src/`, `api/` | `grep -rn "tenant_notes" apps src api` → 0 hasil | P1 |

TOTAL_FITUR_YATIM: 7
P0: 4 | P1: 3
URUTAN_PEMBUATAN_UI: Payroll, Debt, Cash Shifts & Voids, Ingredients & Recipes, Stock Movements, PPN History, Tenant Notes
