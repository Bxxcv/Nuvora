-- Absensi H1-H3: jadwal manual, check-in/out per jadwal, rekap hadir/telat.

create table public.attendance_schedules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null,
  start_time time not null,
  end_time time not null,
  notes text not null default '',
  status text not null default 'aktif',
  version integer not null default 1,
  created_by uuid not null default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_schedules_time_valid check (end_time > start_time),
  constraint attendance_schedules_notes_len check (char_length(notes) <= 500),
  constraint attendance_schedules_status_valid check (status in ('aktif', 'dibatalkan')),
  constraint attendance_schedules_version_valid check (version > 0)
);

create index attendance_schedules_tenant_date_idx
  on public.attendance_schedules (tenant_id, work_date);
create index attendance_schedules_employee_date_idx
  on public.attendance_schedules (employee_id, work_date);
create unique index attendance_schedules_active_unique
  on public.attendance_schedules (tenant_id, employee_id, work_date, start_time, end_time)
  where status = 'aktif';

create table public.attendance_schedule_history (
  id bigint generated always as identity primary key,
  schedule_id uuid not null references public.attendance_schedules(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null,
  start_time time not null,
  end_time time not null,
  notes text not null default '',
  status text not null,
  version integer not null,
  action text not null check (action in ('dibuat', 'diubah', 'dibatalkan')),
  changed_by uuid,
  changed_at timestamptz not null default now(),
  unique (schedule_id, version)
);

create index attendance_schedule_history_tenant_idx
  on public.attendance_schedule_history (tenant_id, changed_at desc);

create table public.attendance_events (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  schedule_id uuid not null references public.attendance_schedules(id) on delete cascade,
  employee_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('check_in', 'check_out')),
  occurred_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (schedule_id, event_type)
);

create index attendance_events_tenant_occurred_idx
  on public.attendance_events (tenant_id, occurred_at desc);
create index attendance_events_schedule_idx
  on public.attendance_events (schedule_id);

alter table public.attendance_schedules enable row level security;
alter table public.attendance_schedule_history enable row level security;
alter table public.attendance_events enable row level security;

revoke all on table
  public.attendance_schedules,
  public.attendance_schedule_history,
  public.attendance_events
from public, anon, authenticated;

revoke all on sequence
  public.attendance_schedule_history_id_seq,
  public.attendance_events_id_seq
from public, anon, authenticated;

create or replace function public.attendance_can_manage()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.tenant_id = public.current_tenant_id()
      and (
        p.role = 'owner'
        or (p.role = 'employee' and p.supervisor_absensi and p.is_active)
      )
  );
$$;
revoke all on function public.attendance_can_manage() from public, anon;
grant execute on function public.attendance_can_manage() to authenticated;

create policy attendance_schedules_select_tenant on public.attendance_schedules
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (employee_id = auth.uid() or public.attendance_can_manage())
  );

create policy attendance_schedule_history_select_tenant on public.attendance_schedule_history
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (employee_id = auth.uid() or public.attendance_can_manage())
  );

create policy attendance_events_select_tenant on public.attendance_events
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (employee_id = auth.uid() or public.attendance_can_manage())
  );

create or replace function public.attendance_schedules_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  return new;
end;
$$;
revoke all on function public.attendance_schedules_before_update() from public, anon, authenticated;

create trigger attendance_schedules_before_update
  before update on public.attendance_schedules
  for each row execute function public.attendance_schedules_before_update();

create or replace function public.attendance_schedules_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    v_action := 'dibuat';
  elsif new.status = 'dibatalkan' and old.status <> 'dibatalkan' then
    v_action := 'dibatalkan';
  else
    v_action := 'diubah';
  end if;

  insert into public.attendance_schedule_history (
    schedule_id, tenant_id, employee_id, work_date, start_time, end_time,
    notes, status, version, action, changed_by, changed_at
  ) values (
    new.id, new.tenant_id, new.employee_id, new.work_date, new.start_time, new.end_time,
    new.notes, new.status, new.version, v_action,
    coalesce(auth.uid(), new.updated_by, new.created_by), now()
  );

  return new;
end;
$$;
revoke all on function public.attendance_schedules_after_change() from public, anon, authenticated;

create trigger attendance_schedules_after_change
  after insert or update on public.attendance_schedules
  for each row execute function public.attendance_schedules_after_change();

create or replace function public.attendance_history_immutable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'RIWAYAT_TIDAK_DAPAT_DIUBAH' using errcode = '42501';
end;
$$;
revoke all on function public.attendance_history_immutable() from public, anon, authenticated;

create trigger attendance_schedule_history_immutable
  before update on public.attendance_schedule_history
  for each row execute function public.attendance_history_immutable();

create trigger attendance_events_immutable
  before update on public.attendance_events
  for each row execute function public.attendance_history_immutable();

create or replace function public.absensi_profile_required(p_supervisor boolean default false)
returns public.profiles
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'LOGIN_REQUIRED' using errcode = '28000';
  end if;

  select *
  into v_profile
  from public.profiles p
  where p.user_id = v_uid
  limit 1;

  if not found then
    raise exception 'PROFIL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  v_reason := public.tenant_access_reason(v_uid, v_profile.tenant_id);
  if v_reason is not null then
    raise exception '%', v_reason using errcode = '42501';
  end if;

  if p_supervisor and not (
    v_profile.role = 'owner'
    or (v_profile.role = 'employee' and v_profile.supervisor_absensi)
  ) then
    raise exception 'AKSES_KHUSUS_SUPERVISOR' using errcode = '42501';
  end if;

  return v_profile;
end;
$$;
revoke all on function public.absensi_profile_required(boolean) from public, anon, authenticated;

create or replace function public.absensi_schedule_payload(p_schedule public.attendance_schedules)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_schedule.id,
    'tenant_id', p_schedule.tenant_id,
    'employee_id', p_schedule.employee_id,
    'employee_name', coalesce(
      (select nullif(btrim(pr.full_name), '')
       from public.profiles pr
       where pr.user_id = p_schedule.employee_id
         and pr.tenant_id = p_schedule.tenant_id
       limit 1),
      (select nullif(pr.email, '')
       from public.profiles pr
       where pr.user_id = p_schedule.employee_id
         and pr.tenant_id = p_schedule.tenant_id
       limit 1),
      p_schedule.employee_id::text
    ),
    'work_date', p_schedule.work_date,
    'start_time', p_schedule.start_time,
    'end_time', p_schedule.end_time,
    'notes', p_schedule.notes,
    'status', p_schedule.status,
    'version', p_schedule.version,
    'check_in_at', ci.check_in_at,
    'check_out_at', co.check_out_at,
    'status_kehadiran', case
      when p_schedule.status = 'dibatalkan' then 'dibatalkan'
      when ci.check_in_at is null then 'belum_checkin'
      when ci.check_in_at > ((p_schedule.work_date + p_schedule.start_time) at time zone 'Asia/Jakarta') then 'telat'
      else 'hadir'
    end,
    'terlambat_menit', case
      when p_schedule.status = 'aktif'
        and ci.check_in_at is not null
        and ci.check_in_at > ((p_schedule.work_date + p_schedule.start_time) at time zone 'Asia/Jakarta')
      then greatest(0, floor(extract(epoch from (
        ci.check_in_at - ((p_schedule.work_date + p_schedule.start_time) at time zone 'Asia/Jakarta')
      )) / 60)::int)
      else 0
    end,
    'created_by', p_schedule.created_by,
    'updated_by', p_schedule.updated_by,
    'created_at', p_schedule.created_at,
    'updated_at', p_schedule.updated_at
  )
  from (select 1) x
  left join lateral (
    select max(e.occurred_at) as check_in_at
    from public.attendance_events e
    where e.schedule_id = p_schedule.id
      and e.event_type = 'check_in'
  ) ci on true
  left join lateral (
    select max(e.occurred_at) as check_out_at
    from public.attendance_events e
    where e.schedule_id = p_schedule.id
      and e.event_type = 'check_out'
  ) co on true;
$$;
revoke all on function public.absensi_schedule_payload(public.attendance_schedules) from public, anon, authenticated;

create or replace function public.absensi_profil()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_business_name text;
begin
  select t.name into v_business_name
  from public.tenants t
  where t.id = v_profile.tenant_id;

  return jsonb_build_object(
    'user_id', v_profile.user_id,
    'tenant_id', v_profile.tenant_id,
    'business_name', coalesce(v_business_name, ''),
    'nama', coalesce(nullif(v_profile.full_name, ''), v_profile.email, ''),
    'email', v_profile.email,
    'role', v_profile.role,
    'supervisor_absensi', v_profile.supervisor_absensi,
    'can_manage', (
      v_profile.role = 'owner'
      or (v_profile.role = 'employee' and v_profile.supervisor_absensi)
    )
  );
end;
$$;
revoke all on function public.absensi_profil() from public, anon;
grant execute on function public.absensi_profil() to authenticated;

create or replace function public.absensi_karyawan_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(true);
  v_items jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.user_id,
        'nama', coalesce(nullif(p.full_name, ''), p.email, ''),
        'email', p.email,
        'supervisor_absensi', p.supervisor_absensi
      )
      order by coalesce(nullif(p.full_name, ''), p.email, ''), p.created_at
    ),
    '[]'::jsonb
  )
  into v_items
  from public.profiles p
  where p.tenant_id = v_profile.tenant_id
    and p.role = 'employee'
    and p.is_active;

  return v_items;
end;
$$;
revoke all on function public.absensi_karyawan_list() from public, anon;
grant execute on function public.absensi_karyawan_list() to authenticated;

create or replace function public.absensi_jadwal_list(
  p_from date default null,
  p_to date default null,
  p_employee_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_can_manage boolean := (
    v_profile.role = 'owner'
    or (v_profile.role = 'employee' and v_profile.supervisor_absensi)
  );
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_from date := coalesce(p_from, v_today);
  v_to date := coalesce(p_to, v_from);
  v_employee_filter uuid := p_employee_id;
  v_schedules jsonb;
begin
  if v_to < v_from then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;
  if (v_to - v_from) > 62 then
    raise exception 'RENTANG_TANGGAL_TERLALU_JAUH' using errcode = '22023';
  end if;

  if not v_can_manage then
    if v_employee_filter is not null and v_employee_filter <> v_profile.user_id then
      raise exception 'AKSES_DITOLAK' using errcode = '42501';
    end if;
    v_employee_filter := v_profile.user_id;
  end if;

  select coalesce(
    jsonb_agg(
      public.absensi_schedule_payload(s)
      order by s.work_date, s.start_time, s.created_at, s.id
    ),
    '[]'::jsonb
  )
  into v_schedules
  from public.attendance_schedules s
  where s.tenant_id = v_profile.tenant_id
    and s.work_date between v_from and v_to
    and (v_employee_filter is null or s.employee_id = v_employee_filter);

  return jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'can_manage', v_can_manage,
    'employee_id', v_employee_filter,
    'schedules', v_schedules
  );
end;
$$;
revoke all on function public.absensi_jadwal_list(date, date, uuid) from public, anon;
grant execute on function public.absensi_jadwal_list(date, date, uuid) to authenticated;

create or replace function public.absensi_jadwal_simpan(
  p_employee_id uuid,
  p_work_date date,
  p_start_time time,
  p_end_time time,
  p_notes text default '',
  p_schedule_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(true);
  v_notes text := btrim(coalesce(p_notes, ''));
  v_schedule public.attendance_schedules%rowtype;
  v_target public.profiles%rowtype;
begin
  if p_employee_id is null or p_work_date is null or p_start_time is null or p_end_time is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;
  if char_length(v_notes) > 500 then
    raise exception 'CATATAN_TIDAK_VALID' using errcode = '22023';
  end if;
  if p_end_time <= p_start_time then
    raise exception 'WAKTU_TIDAK_VALID' using errcode = '22023';
  end if;
  if p_work_date < date '2020-01-01' or p_work_date > date '2100-12-31' then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;

  select *
  into v_target
  from public.profiles p
  where p.user_id = p_employee_id
    and p.tenant_id = v_profile.tenant_id
    and p.role = 'employee'
  limit 1;

  if not found then
    raise exception 'KARYAWAN_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if not v_target.is_active then
    raise exception 'KARYAWAN_NONAKTIF' using errcode = 'P0001';
  end if;

  if p_schedule_id is null then
    begin
      insert into public.attendance_schedules (
        tenant_id, employee_id, work_date, start_time, end_time, notes, created_by, updated_by
      ) values (
        v_profile.tenant_id, p_employee_id, p_work_date, p_start_time, p_end_time,
        v_notes, v_profile.user_id, v_profile.user_id
      )
      returning * into v_schedule;
    exception when unique_violation then
      raise exception 'JADWAL_DUPLIKAT' using errcode = '23505';
    end;
  else
    select *
    into v_schedule
    from public.attendance_schedules s
    where s.id = p_schedule_id
      and s.tenant_id = v_profile.tenant_id
    for update;

    if not found then
      raise exception 'JADWAL_TIDAK_DITEMUKAN' using errcode = 'P0001';
    end if;
    if v_schedule.status = 'dibatalkan' then
      raise exception 'JADWAL_DIBATALKAN' using errcode = 'P0001';
    end if;
    if v_schedule.employee_id <> p_employee_id then
      raise exception 'KARYAWAN_JADWAL_TIDAK_DAPAT_DIUBAH' using errcode = '22023';
    end if;

    begin
      update public.attendance_schedules
      set
        work_date = p_work_date,
        start_time = p_start_time,
        end_time = p_end_time,
        notes = v_notes,
        updated_by = v_profile.user_id
      where id = v_schedule.id
        and tenant_id = v_profile.tenant_id
      returning * into v_schedule;
    exception when unique_violation then
      raise exception 'JADWAL_DUPLIKAT' using errcode = '23505';
    end;
  end if;

  return public.absensi_schedule_payload(v_schedule);
end;
$$;
revoke all on function public.absensi_jadwal_simpan(uuid, date, time, time, text, uuid) from public, anon;
grant execute on function public.absensi_jadwal_simpan(uuid, date, time, time, text, uuid) to authenticated;

create or replace function public.absensi_jadwal_batal(p_schedule_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(true);
  v_schedule public.attendance_schedules%rowtype;
begin
  if p_schedule_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select *
  into v_schedule
  from public.attendance_schedules s
  where s.id = p_schedule_id
    and s.tenant_id = v_profile.tenant_id
  for update;

  if not found then
    raise exception 'JADWAL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;

  if v_schedule.status = 'aktif' then
    update public.attendance_schedules
    set
      status = 'dibatalkan',
      updated_by = v_profile.user_id
    where id = v_schedule.id
      and tenant_id = v_profile.tenant_id
    returning * into v_schedule;
  end if;

  return public.absensi_schedule_payload(v_schedule);
end;
$$;
revoke all on function public.absensi_jadwal_batal(uuid) from public, anon;
grant execute on function public.absensi_jadwal_batal(uuid) to authenticated;

create or replace function public.absensi_jadwal_riwayat(p_schedule_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_can_manage boolean := (
    v_profile.role = 'owner'
    or (v_profile.role = 'employee' and v_profile.supervisor_absensi)
  );
  v_schedule public.attendance_schedules%rowtype;
  v_history jsonb;
begin
  if p_schedule_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select *
  into v_schedule
  from public.attendance_schedules s
  where s.id = p_schedule_id
    and s.tenant_id = v_profile.tenant_id;

  if not found then
    raise exception 'JADWAL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if not v_can_manage and v_schedule.employee_id <> v_profile.user_id then
    raise exception 'AKSES_DITOLAK' using errcode = '42501';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', h.id,
        'schedule_id', h.schedule_id,
        'work_date', h.work_date,
        'start_time', h.start_time,
        'end_time', h.end_time,
        'notes', h.notes,
        'status', h.status,
        'version', h.version,
        'action', h.action,
        'changed_by', h.changed_by,
        'changed_by_name', coalesce(
          (select nullif(btrim(pr.full_name), '') from public.profiles pr where pr.user_id = h.changed_by limit 1),
          (select nullif(pr.email, '') from public.profiles pr where pr.user_id = h.changed_by limit 1),
          ''
        ),
        'changed_at', h.changed_at
      )
      order by h.version, h.id
    ),
    '[]'::jsonb
  )
  into v_history
  from public.attendance_schedule_history h
  where h.schedule_id = v_schedule.id
    and h.tenant_id = v_profile.tenant_id;

  return jsonb_build_object(
    'schedule_id', v_schedule.id,
    'employee_id', v_schedule.employee_id,
    'history', v_history
  );
end;
$$;
revoke all on function public.absensi_jadwal_riwayat(uuid) from public, anon;
grant execute on function public.absensi_jadwal_riwayat(uuid) to authenticated;

create or replace function public.absensi_check_in(p_schedule_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_schedule public.attendance_schedules%rowtype;
begin
  if p_schedule_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select *
  into v_schedule
  from public.attendance_schedules s
  where s.id = p_schedule_id
    and s.tenant_id = v_profile.tenant_id
    and s.employee_id = v_profile.user_id
  for update;

  if not found then
    raise exception 'JADWAL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if v_schedule.status = 'dibatalkan' then
    raise exception 'JADWAL_DIBATALKAN' using errcode = 'P0001';
  end if;

  begin
    insert into public.attendance_events (
      tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by
    ) values (
      v_profile.tenant_id, v_schedule.id, v_profile.user_id, 'check_in', now(), v_profile.user_id
    );
  exception when unique_violation then
    raise exception 'SUDAH_CHECK_IN' using errcode = '23505';
  end;

  return public.absensi_schedule_payload(v_schedule);
end;
$$;
revoke all on function public.absensi_check_in(uuid) from public, anon;
grant execute on function public.absensi_check_in(uuid) to authenticated;

create or replace function public.absensi_check_out(p_schedule_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_schedule public.attendance_schedules%rowtype;
begin
  if p_schedule_id is null then
    raise exception 'DATA_TIDAK_VALID' using errcode = '22023';
  end if;

  select *
  into v_schedule
  from public.attendance_schedules s
  where s.id = p_schedule_id
    and s.tenant_id = v_profile.tenant_id
    and s.employee_id = v_profile.user_id
  for update;

  if not found then
    raise exception 'JADWAL_TIDAK_DITEMUKAN' using errcode = 'P0001';
  end if;
  if v_schedule.status = 'dibatalkan' then
    raise exception 'JADWAL_DIBATALKAN' using errcode = 'P0001';
  end if;
  if not exists (
    select 1
    from public.attendance_events e
    where e.schedule_id = v_schedule.id
      and e.event_type = 'check_in'
  ) then
    raise exception 'BELUM_CHECK_IN' using errcode = 'P0001';
  end if;

  begin
    insert into public.attendance_events (
      tenant_id, schedule_id, employee_id, event_type, occurred_at, created_by
    ) values (
      v_profile.tenant_id, v_schedule.id, v_profile.user_id, 'check_out', now(), v_profile.user_id
    );
  exception when unique_violation then
    raise exception 'SUDAH_CHECK_OUT' using errcode = '23505';
  end;

  return public.absensi_schedule_payload(v_schedule);
end;
$$;
revoke all on function public.absensi_check_out(uuid) from public, anon;
grant execute on function public.absensi_check_out(uuid) to authenticated;

create or replace function public.absensi_rekap(
  p_from date default null,
  p_to date default null,
  p_employee_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype := public.absensi_profile_required(false);
  v_can_manage boolean := (
    v_profile.role = 'owner'
    or (v_profile.role = 'employee' and v_profile.supervisor_absensi)
  );
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_from date := coalesce(p_from, v_today);
  v_to date := coalesce(p_to, v_from);
  v_employee_filter uuid := p_employee_id;
  v_result jsonb;
begin
  if v_to < v_from then
    raise exception 'TANGGAL_TIDAK_VALID' using errcode = '22023';
  end if;
  if (v_to - v_from) > 366 then
    raise exception 'RENTANG_TANGGAL_TERLALU_JAUH' using errcode = '22023';
  end if;

  if not v_can_manage then
    if v_employee_filter is not null and v_employee_filter <> v_profile.user_id then
      raise exception 'AKSES_DITOLAK' using errcode = '42501';
    end if;
    v_employee_filter := v_profile.user_id;
  end if;

  with base as materialized (
    select
      s.*,
      coalesce(nullif(btrim(pr.full_name), ''), nullif(pr.email, ''), s.employee_id::text) as employee_name,
      (
        select max(e.occurred_at)
        from public.attendance_events e
        where e.schedule_id = s.id
          and e.event_type = 'check_in'
      ) as check_in_at,
      (
        select max(e.occurred_at)
        from public.attendance_events e
        where e.schedule_id = s.id
          and e.event_type = 'check_out'
      ) as check_out_at
    from public.attendance_schedules s
    left join public.profiles pr
      on pr.user_id = s.employee_id
      and pr.tenant_id = s.tenant_id
    where s.tenant_id = v_profile.tenant_id
      and s.work_date between v_from and v_to
      and (v_employee_filter is null or s.employee_id = v_employee_filter)
  ),
  calc as materialized (
    select
      b.*,
      case
        when b.status = 'dibatalkan' then 'dibatalkan'
        when b.check_in_at is null then 'belum_checkin'
        when b.check_in_at > ((b.work_date + b.start_time) at time zone 'Asia/Jakarta') then 'telat'
        else 'hadir'
      end as status_kehadiran
    from base b
  )
  select jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'can_manage', v_can_manage,
    'employee_id', v_employee_filter,
    'summary', (
      select jsonb_build_object(
        'total_semua', count(*),
        'total_jadwal', count(*) filter (where c.status = 'aktif'),
        'hadir', count(*) filter (where c.status_kehadiran = 'hadir'),
        'telat', count(*) filter (where c.status_kehadiran = 'telat'),
        'belum_checkin', count(*) filter (where c.status_kehadiran = 'belum_checkin'),
        'selesai', count(*) filter (where c.status = 'aktif' and c.check_out_at is not null),
        'dibatalkan', count(*) filter (where c.status_kehadiran = 'dibatalkan')
      )
      from calc c
    ),
    'employees', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'employee_id', x.employee_id,
            'employee_name', x.employee_name,
            'total_semua', x.total_semua,
            'total_jadwal', x.total_jadwal,
            'hadir', x.hadir,
            'telat', x.telat,
            'belum_checkin', x.belum_checkin,
            'selesai', x.selesai,
            'dibatalkan', x.dibatalkan
          )
          order by x.employee_name, x.employee_id
        ),
        '[]'::jsonb
      )
      from (
        select
          c.employee_id,
          max(c.employee_name) as employee_name,
          count(*) as total_semua,
          count(*) filter (where c.status = 'aktif') as total_jadwal,
          count(*) filter (where c.status_kehadiran = 'hadir') as hadir,
          count(*) filter (where c.status_kehadiran = 'telat') as telat,
          count(*) filter (where c.status_kehadiran = 'belum_checkin') as belum_checkin,
          count(*) filter (where c.status = 'aktif' and c.check_out_at is not null) as selesai,
          count(*) filter (where c.status_kehadiran = 'dibatalkan') as dibatalkan
        from calc c
        group by c.employee_id
      ) x
    ),
    'items', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'tenant_id', c.tenant_id,
            'employee_id', c.employee_id,
            'employee_name', c.employee_name,
            'work_date', c.work_date,
            'start_time', c.start_time,
            'end_time', c.end_time,
            'notes', c.notes,
            'status', c.status,
            'version', c.version,
            'check_in_at', c.check_in_at,
            'check_out_at', c.check_out_at,
            'status_kehadiran', c.status_kehadiran,
            'terlambat_menit', case
              when c.status_kehadiran = 'telat' then greatest(0, floor(extract(epoch from (
                c.check_in_at - ((c.work_date + c.start_time) at time zone 'Asia/Jakarta')
              )) / 60)::int)
              else 0
            end
          )
          order by c.work_date, c.start_time, c.employee_name, c.id
        ),
        '[]'::jsonb
      )
      from calc c
    )
  )
  into v_result;

  return v_result;
end;
$$;
revoke all on function public.absensi_rekap(date, date, uuid) from public, anon;
grant execute on function public.absensi_rekap(date, date, uuid) to authenticated;

-- Ringkasan Panel Merchant kini memakai data kehadiran nyata.
create or replace function public.panel_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.panel_owner_tenant();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_count int;
  v_total numeric;
  v_top_name text;
  v_top_qty int;
  v_product_count int;
  v_low int;
  v_low_names text;
  v_hadir bigint;
  v_telat bigint;
  v_belum bigint;
  v_ctx jsonb;
begin
  select count(*), coalesce(sum(t.total), 0)
  into v_count, v_total
  from public.transactions t
  where t.tenant_id = v_tenant
    and t.trx_date = v_today
    and t.payment_status = 'lunas';

  select it ->> 'name' as item_name, sum(coalesce((it ->> 'qty')::int, 0))::int as qty
  into v_top_name, v_top_qty
  from public.transactions t
  cross join lateral jsonb_array_elements(t.items) it
  where t.tenant_id = v_tenant
    and t.trx_date = v_today
    and t.payment_status = 'lunas'
  group by 1
  order by qty desc, item_name asc
  limit 1;

  v_top_name := coalesce(v_top_name, 'Belum ada transaksi');
  v_top_qty := coalesce(v_top_qty, 0);

  select count(*), count(*) filter (where p.stock <= 10)
  into v_product_count, v_low
  from public.products p
  where p.tenant_id = v_tenant;

  select string_agg(x.name, ', ' order by x.stock asc, x.name asc)
  into v_low_names
  from (
    select p.name, p.stock
    from public.products p
    where p.tenant_id = v_tenant and p.stock <= 10
    order by p.stock asc, p.name asc
    limit 3
  ) x;

  select
    count(*) filter (
      where s.status = 'aktif'
        and ci.check_in_at is not null
        and ci.check_in_at <= ((s.work_date + s.start_time) at time zone 'Asia/Jakarta')
    ),
    count(*) filter (
      where s.status = 'aktif'
        and ci.check_in_at is not null
        and ci.check_in_at > ((s.work_date + s.start_time) at time zone 'Asia/Jakarta')
    ),
    count(*) filter (
      where s.status = 'aktif' and ci.check_in_at is null
    )
  into v_hadir, v_telat, v_belum
  from public.attendance_schedules s
  left join lateral (
    select max(e.occurred_at) as check_in_at
    from public.attendance_events e
    where e.schedule_id = s.id
      and e.event_type = 'check_in'
  ) ci on true
  where s.tenant_id = v_tenant
    and s.work_date = v_today;

  v_ctx := public.panel_context_payload(v_tenant);

  return v_ctx || jsonb_build_object(
    'summary', jsonb_build_object(
      'penjualan_hari_ini', v_total,
      'jumlah_transaksi', v_count,
      'produk_terlaris', v_top_name,
      'produk_terlaris_qty', v_top_qty,
      'stok_hampir_habis', v_low,
      'stok_items_note', case
        when v_product_count = 0 then 'Belum ada produk'
        when v_low = 0 then 'Semua stok aman'
        else v_low::text || ' produk: ' || coalesce(v_low_names, '')
      end,
      'kehadiran_hari_ini', jsonb_build_object(
        'hadir', coalesce(v_hadir, 0),
        'telat', coalesce(v_telat, 0),
        'belum_checkin', coalesce(v_belum, 0)
      ),
      'attendance_available', true
    )
  );
end;
$$;
revoke all on function public.panel_dashboard() from public, anon, authenticated;
grant execute on function public.panel_dashboard() to authenticated;
