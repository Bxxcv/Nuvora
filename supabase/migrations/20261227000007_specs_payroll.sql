-- Gaji (docs/specs/06-gaji.md). Pro. Semua potongan mati sampai pemilik mengisi setelan.
-- Asumsi hitung (spec tidak menentukan prorata): harian per hari hadir; mingguan = nominal x hari periode/7;
-- bulanan = nominal x hari periode / hari dalam bulan periode. Draf membeku: perubahan setelan tidak mengubah slip lama.

create table if not exists public.payroll_settings (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  pay_type text not null check (pay_type in ('harian', 'mingguan', 'bulanan')),
  amount numeric(14, 0) not null check (amount >= 0),
  pay_period text not null check (pay_period in ('mingguan', 'dua_mingguan', 'bulanan')),
  late_type text not null default 'none' check (late_type in ('none', 'per_kejadian', 'per_menit', 'per_kelipatan')),
  late_amount numeric(14, 0) not null default 0 check (late_amount >= 0),
  late_step_minutes integer not null default 1 check (late_step_minutes > 0),
  tolerance_minutes integer not null default 0 check (tolerance_minutes >= 0),
  max_late_cut_per_day numeric(14, 0) check (max_late_cut_per_day is null or max_late_cut_per_day >= 0),
  absent_cut_per_day numeric(14, 0) not null default 0 check (absent_cut_per_day >= 0),
  meal_per_day numeric(14, 0) not null default 0 check (meal_per_day >= 0),
  adjustments jsonb not null default '[]'::jsonb,
  updated_by uuid references public.profiles(user_id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);

create table if not exists public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid')),
  money_source text check (money_source is null or money_source in ('laci', 'pemilik')),
  created_by uuid not null references public.profiles(user_id) on delete cascade,
  approved_by uuid references public.profiles(user_id) on delete set null,
  approved_at timestamptz,
  paid_by uuid references public.profiles(user_id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, period_start, period_end)
);

create table if not exists public.payroll_slips (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  run_id uuid not null references public.payroll_runs(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  details jsonb not null default '[]'::jsonb,
  base_amount numeric(14, 0) not null default 0,
  late_cut numeric(14, 0) not null default 0,
  absent_cut numeric(14, 0) not null default 0,
  meal_amount numeric(14, 0) not null default 0,
  adjustments_amount numeric(14, 0) not null default 0,
  manual_adjustments jsonb not null default '[]'::jsonb,
  net_amount numeric(14, 0) not null default 0,
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (run_id, user_id)
);

alter table public.payroll_settings enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.payroll_slips enable row level security;
drop policy if exists payroll_settings_select on public.payroll_settings;
create policy payroll_settings_select on public.payroll_settings for select to authenticated
  using (tenant_id = public.current_tenant_id()
    and (user_id = auth.uid() or public.current_user_role() = 'owner'));
drop policy if exists payroll_runs_select_owner on public.payroll_runs;
create policy payroll_runs_select_owner on public.payroll_runs for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.current_user_role() = 'owner');
drop policy if exists payroll_slips_select on public.payroll_slips;
create policy payroll_slips_select on public.payroll_slips for select to authenticated
  using (tenant_id = public.current_tenant_id()
    and (user_id = auth.uid() or public.current_user_role() = 'owner'));
revoke all on public.payroll_settings, public.payroll_runs, public.payroll_slips from anon, authenticated;
grant select on public.payroll_settings, public.payroll_runs, public.payroll_slips to authenticated;

create or replace function public.payroll_setting_set(
  p_user_id uuid, p_pay_type text, p_amount numeric, p_pay_period text,
  p_late_type text default 'none', p_late_amount numeric default 0,
  p_late_step_minutes integer default 1, p_tolerance_minutes integer default 0,
  p_max_late_cut_per_day numeric default null, p_absent_cut_per_day numeric default 0,
  p_meal_per_day numeric default 0, p_adjustments jsonb default '[]'::jsonb
)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_row public.payroll_settings%rowtype;
begin
  if p_user_id is null
     or not exists (select 1 from public.profiles p where p.user_id = p_user_id and p.tenant_id = v_tenant) then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if jsonb_typeof(coalesce(p_adjustments, '[]'::jsonb)) is distinct from 'array' then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  insert into public.payroll_settings (
    tenant_id, user_id, pay_type, amount, pay_period, late_type, late_amount,
    late_step_minutes, tolerance_minutes, max_late_cut_per_day, absent_cut_per_day,
    meal_per_day, adjustments, updated_by)
  values (v_tenant, p_user_id, p_pay_type, p_amount, p_pay_period, coalesce(p_late_type, 'none'),
    coalesce(p_late_amount, 0), coalesce(p_late_step_minutes, 1), coalesce(p_tolerance_minutes, 0),
    p_max_late_cut_per_day, coalesce(p_absent_cut_per_day, 0), coalesce(p_meal_per_day, 0),
    coalesce(p_adjustments, '[]'::jsonb), auth.uid())
  on conflict (tenant_id, user_id) do update set
    pay_type = excluded.pay_type, amount = excluded.amount, pay_period = excluded.pay_period,
    late_type = excluded.late_type, late_amount = excluded.late_amount,
    late_step_minutes = excluded.late_step_minutes, tolerance_minutes = excluded.tolerance_minutes,
    max_late_cut_per_day = excluded.max_late_cut_per_day,
    absent_cut_per_day = excluded.absent_cut_per_day, meal_per_day = excluded.meal_per_day,
    adjustments = excluded.adjustments, updated_by = excluded.updated_by, updated_at = now()
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;
revoke all on function public.payroll_setting_set(uuid, text, numeric, text, text, numeric, integer, integer, numeric, numeric, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.payroll_setting_set(uuid, text, numeric, text, text, numeric, integer, integer, numeric, numeric, numeric, jsonb) to authenticated;

create or replace function public.payroll_settings_list()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_rows jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object(
      'name', coalesce(nullif(p.full_name, ''), p.email, ''),
      'is_active', p.is_active) order by p.full_name), '[]'::jsonb)
  into v_rows
  from public.payroll_settings s
  join public.profiles p on p.user_id = s.user_id and p.tenant_id = s.tenant_id
  where s.tenant_id = v_tenant;
  return jsonb_build_object('settings', v_rows);
end;
$$;
revoke all on function public.payroll_settings_list() from public, anon, authenticated;
grant execute on function public.payroll_settings_list() to authenticated;

create or replace function public.payroll_my_settings()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_row public.payroll_settings%rowtype;
begin
  select * into v_row from public.payroll_settings s
  where s.user_id = auth.uid() and s.tenant_id = public.current_tenant_id();
  if not found then return jsonb_build_object('setting', null); end if;
  return jsonb_build_object('setting', to_jsonb(v_row));
end;
$$;
revoke all on function public.payroll_my_settings() from public, anon;
grant execute on function public.payroll_my_settings() to authenticated;

create or replace function public.payroll_draft(p_period_start date, p_period_end date)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_run public.payroll_runs%rowtype;
  v_emp record;
  v_sched record;
  v_ci timestamptz;
  v_co timestamptz;
  v_raw_late integer;
  v_charged_late integer;
  v_late_cut_day numeric(14, 0);
  v_details jsonb;
  v_present integer;
  v_absent integer;
  v_late_total numeric(14, 0);
  v_absent_total numeric(14, 0);
  v_meal_total numeric(14, 0);
  v_base numeric(14, 0);
  v_adj_sum numeric(14, 0);
  v_blocked boolean;
  v_period_days integer;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;
  if not public.tenant_has_pro_plan(v_tenant) then raise exception 'FITUR_PRO_SAJA' using errcode = '42501'; end if;

  insert into public.payroll_runs (tenant_id, period_start, period_end, created_by)
  values (v_tenant, p_period_start, p_period_end, auth.uid())
  on conflict (tenant_id, period_start, period_end) do nothing
  returning * into v_run;
  if not found then raise exception 'PERIODE_SUDAH_ADA' using errcode = 'P0001'; end if;

  v_period_days := p_period_end - p_period_start + 1;

  for v_emp in
    select s.*, p.is_active
    from public.payroll_settings s
    join public.profiles p on p.user_id = s.user_id and p.tenant_id = s.tenant_id
    where s.tenant_id = v_tenant
  loop
    v_details := '[]'::jsonb;
    v_present := 0; v_absent := 0;
    v_late_total := 0; v_absent_total := 0; v_meal_total := 0;
    v_blocked := false;

    for v_sched in
      select * from public.attendance_schedules sch
      where sch.tenant_id = v_tenant and sch.employee_id = v_emp.user_id
        and sch.status = 'aktif'
        and sch.work_date between p_period_start and p_period_end
      order by sch.work_date
    loop
      select e.occurred_at into v_ci from public.attendance_events e
      where e.schedule_id = v_sched.id and e.event_type = 'check_in';
      select e.occurred_at into v_co from public.attendance_events e
      where e.schedule_id = v_sched.id and e.event_type = 'check_out';

      v_raw_late := 0; v_charged_late := 0; v_late_cut_day := 0;
      if v_ci is not null then
        v_present := v_present + 1;
        v_meal_total := v_meal_total + v_emp.meal_per_day;
        if v_co is null and v_sched.work_date < v_today then
          v_blocked := true;
        end if;
        v_raw_late := greatest(0, floor(extract(epoch from
          (v_ci - ((v_sched.work_date + v_sched.start_time) at time zone 'Asia/Jakarta'))) / 60)::int);
        v_charged_late := greatest(0, v_raw_late - v_emp.tolerance_minutes);
        if v_charged_late > 0 then
          v_late_cut_day := case v_emp.late_type
            when 'per_kejadian' then v_emp.late_amount
            when 'per_menit' then v_charged_late * v_emp.late_amount
            when 'per_kelipatan' then ceil(v_charged_late::numeric / greatest(1, v_emp.late_step_minutes)) * v_emp.late_amount
            else 0 end;
          if v_emp.max_late_cut_per_day is not null then
            v_late_cut_day := least(v_late_cut_day, v_emp.max_late_cut_per_day);
          end if;
        end if;
        v_late_total := v_late_total + v_late_cut_day;
      else
        v_absent := v_absent + 1;
        if v_emp.pay_type in ('mingguan', 'bulanan') then
          v_absent_total := v_absent_total + v_emp.absent_cut_per_day;
        end if;
      end if;

      v_details := v_details || jsonb_build_object(
        'date', v_sched.work_date, 'present', v_ci is not null,
        'late_minutes', v_raw_late, 'charged_minutes', v_charged_late,
        'late_cut', v_late_cut_day,
        'absent_cut', case when v_ci is null and v_emp.pay_type in ('mingguan', 'bulanan')
          then v_emp.absent_cut_per_day else 0 end,
        'meal', case when v_ci is not null then v_emp.meal_per_day else 0 end,
        'has_check_out', v_co is not null);
    end loop;

    v_base := case v_emp.pay_type
      when 'harian' then v_emp.amount * v_present
      when 'mingguan' then round(v_emp.amount * v_period_days / 7.0)
      else round(v_emp.amount * v_period_days
        / extract(day from (date_trunc('month', p_period_start) + interval '1 month - 1 day'))::numeric)
    end;

    select coalesce(sum((a ->> 'amount')::numeric), 0) into v_adj_sum
    from jsonb_array_elements(coalesce(v_emp.adjustments, '[]'::jsonb)) a;

    insert into public.payroll_slips (
      tenant_id, run_id, user_id, details, base_amount, late_cut, absent_cut,
      meal_amount, adjustments_amount, net_amount, blocked)
    values (v_tenant, v_run.id, v_emp.user_id, v_details, v_base, v_late_total,
      v_absent_total, v_meal_total, v_adj_sum,
      greatest(0, v_base - v_late_total - v_absent_total + v_meal_total + v_adj_sum),
      v_blocked);
  end loop;

  return to_jsonb(v_run) || jsonb_build_object('slip_count',
    (select count(*) from public.payroll_slips x where x.run_id = v_run.id));
end;
$$;
revoke all on function public.payroll_draft(date, date) from public, anon, authenticated;
grant execute on function public.payroll_draft(date, date) to authenticated;

create or replace function public.payroll_adjust(p_slip_id uuid, p_amount numeric, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_slip public.payroll_slips%rowtype;
  v_run_status text;
begin
  if p_slip_id is null or p_amount is null or p_amount = 0
     or p_reason is null or length(btrim(p_reason)) = 0 then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;
  select s.* into v_slip from public.payroll_slips s
  where s.id = p_slip_id and s.tenant_id = v_tenant
  for update;
  if not found then raise exception 'SLIP_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  select r.status into v_run_status from public.payroll_runs r where r.id = v_slip.run_id;
  if v_run_status <> 'draft' then raise exception 'SLIP_TERKUNCI' using errcode = 'P0001'; end if;

  update public.payroll_slips set
      manual_adjustments = manual_adjustments || jsonb_build_object(
        'amount', p_amount, 'reason', btrim(p_reason), 'by', auth.uid(), 'at', now()),
      net_amount = greatest(0, net_amount + p_amount)
  where id = p_slip_id
  returning * into v_slip;
  return to_jsonb(v_slip);
end;
$$;
revoke all on function public.payroll_adjust(uuid, numeric, text) from public, anon, authenticated;
grant execute on function public.payroll_adjust(uuid, numeric, text) to authenticated;

create or replace function public.payroll_approve(p_run_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_run public.payroll_runs%rowtype;
begin
  select * into v_run from public.payroll_runs r
  where r.id = p_run_id and r.tenant_id = v_tenant
  for update;
  if not found then raise exception 'PERIODE_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if v_run.status <> 'draft' then raise exception 'SUDAH_DIPROSES' using errcode = 'P0001'; end if;
  if exists (select 1 from public.payroll_slips s where s.run_id = p_run_id and s.blocked) then
    raise exception 'DATA_BELUM_LENGKAP' using errcode = 'P0001';
  end if;
  update public.payroll_runs set status = 'approved', approved_by = auth.uid(), approved_at = now()
  where id = p_run_id returning * into v_run;
  return to_jsonb(v_run);
end;
$$;
revoke all on function public.payroll_approve(uuid) from public, anon, authenticated;
grant execute on function public.payroll_approve(uuid) to authenticated;

create or replace function public.payroll_mark_paid(
  p_run_id uuid, p_money_source text, p_shift_id uuid default null, p_device_id text default ''
)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_run public.payroll_runs%rowtype;
  v_total numeric(14, 0);
  v_shift public.cash_shifts%rowtype;
begin
  if p_money_source not in ('laci', 'pemilik') then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;
  select * into v_run from public.payroll_runs r
  where r.id = p_run_id and r.tenant_id = v_tenant
  for update;
  if not found then raise exception 'PERIODE_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if v_run.status = 'paid' then return to_jsonb(v_run); end if;
  if v_run.status <> 'approved' then raise exception 'BELUM_DISEUJUI' using errcode = 'P0001'; end if;

  select coalesce(sum(s.net_amount), 0) into v_total
  from public.payroll_slips s where s.run_id = p_run_id;

  if p_money_source = 'laci' then
    if p_shift_id is not null then
      select * into v_shift from public.cash_shifts s
      where s.id = p_shift_id and s.tenant_id = v_tenant and s.status = 'open';
    elsif length(btrim(coalesce(p_device_id, ''))) > 0 then
      select * into v_shift from public.cash_shifts s
      where s.tenant_id = v_tenant and s.device_id = btrim(p_device_id) and s.status = 'open';
    end if;
    if not found then raise exception 'SHIFT_TIDAK_TERBUKA' using errcode = 'P0001'; end if;
    if v_total > 0 then
      insert into public.cash_movements (tenant_id, shift_id, kind, amount, reason, idempotency_key, created_by)
      values (v_tenant, v_shift.id, 'payroll_out', v_total,
        'Gaji periode ' || v_run.period_start || ' s/d ' || v_run.period_end,
        'payroll-paid:' || p_run_id::text, auth.uid())
      on conflict (tenant_id, idempotency_key) where idempotency_key <> '' do nothing;
    end if;
  end if;

  update public.payroll_runs set
      status = 'paid', money_source = p_money_source, paid_by = auth.uid(), paid_at = now()
  where id = p_run_id returning * into v_run;
  return to_jsonb(v_run) || jsonb_build_object('total_paid', v_total);
end;
$$;
revoke all on function public.payroll_mark_paid(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.payroll_mark_paid(uuid, text, uuid, text) to authenticated;

create or replace function public.payroll_my_slips()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_rows jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object(
      'period_start', r.period_start, 'period_end', r.period_end, 'run_status', r.status)
    order by r.period_start desc), '[]'::jsonb)
  into v_rows
  from public.payroll_slips s
  join public.payroll_runs r on r.id = s.run_id
  where s.user_id = auth.uid() and s.tenant_id = public.current_tenant_id()
    and r.status in ('approved', 'paid');
  return jsonb_build_object('slips', v_rows);
end;
$$;
revoke all on function public.payroll_my_slips() from public, anon;
grant execute on function public.payroll_my_slips() to authenticated;

create or replace function public.payroll_run_detail(p_run_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_run public.payroll_runs%rowtype;
begin
  select * into v_run from public.payroll_runs r where r.id = p_run_id and r.tenant_id = v_tenant;
  if not found then raise exception 'PERIODE_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  return jsonb_build_object('run', to_jsonb(v_run), 'slips', coalesce((
    select jsonb_agg(to_jsonb(s) || jsonb_build_object('name',
      coalesce(nullif(p.full_name, ''), p.email, '')) order by p.full_name)
    from public.payroll_slips s
    join public.profiles p on p.user_id = s.user_id and p.tenant_id = s.tenant_id
    where s.run_id = p_run_id
  ), '[]'::jsonb));
end;
$$;
revoke all on function public.payroll_run_detail(uuid) from public, anon, authenticated;
grant execute on function public.payroll_run_detail(uuid) to authenticated;

create or replace function public.payroll_draft_delete(p_run_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_status text;
begin
  select r.status into v_status from public.payroll_runs r
  where r.id = p_run_id and r.tenant_id = v_tenant
  for update;
  if not found then raise exception 'PERIODE_TIDAK_DITEMUKAN' using errcode = 'P0001'; end if;
  if v_status <> 'draft' then raise exception 'SUDAH_DIPROSES' using errcode = 'P0001'; end if;
  delete from public.payroll_runs where id = p_run_id and tenant_id = v_tenant;
  return jsonb_build_object('id', p_run_id, 'deleted', true);
end;
$$;
revoke all on function public.payroll_draft_delete(uuid) from public, anon, authenticated;
grant execute on function public.payroll_draft_delete(uuid) to authenticated;
