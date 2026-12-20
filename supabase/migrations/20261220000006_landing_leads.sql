create table if not exists public.landing_leads (
  id uuid primary key default gen_random_uuid(),
  access_key uuid not null default gen_random_uuid(),
  name text not null,
  email text not null,
  business_name text not null,
  phone text not null default '',
  business_type text not null,
  plan text not null default '',
  message text not null default '',
  request_type text not null default 'signup',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint landing_leads_name_len check (char_length(btrim(name)) between 2 and 80),
  constraint landing_leads_email_len check (char_length(email) <= 150),
  constraint landing_leads_business_len check (char_length(btrim(business_name)) between 2 and 120),
  constraint landing_leads_phone_len check (char_length(phone) <= 20),
  constraint landing_leads_type_len check (char_length(btrim(business_type)) between 1 and 60),
  constraint landing_leads_plan_valid check (plan in ('', 'Gratis', 'Pro')),
  constraint landing_leads_message_len check (char_length(message) <= 1500),
  constraint landing_leads_request_type_valid check (request_type in ('signup', 'question', 'privacy'))
);

create index if not exists landing_leads_created_at_idx
  on public.landing_leads (created_at desc);

alter table public.landing_leads enable row level security;
revoke all on table public.landing_leads from public, anon, authenticated;

create or replace function public.landing_lead_create(
  p_name text,
  p_email text,
  p_business_name text,
  p_phone text default '',
  p_business_type text default '',
  p_plan text default '',
  p_message text default '',
  p_request_type text default 'signup'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.landing_leads;
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_business text := btrim(coalesce(p_business_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_business_type text := btrim(coalesce(p_business_type, ''));
  v_plan text := btrim(coalesce(p_plan, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_request_type text := coalesce(nullif(btrim(p_request_type), ''), 'signup');
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  if char_length(v_email) > 150 or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if char_length(v_business) < 2 or char_length(v_business) > 120 then
    raise exception 'invalid_business_name' using errcode = '22023';
  end if;
  if v_phone <> '' and v_phone !~ '^[+0-9 ()-]{8,20}$' then
    raise exception 'invalid_phone' using errcode = '22023';
  end if;
  if char_length(v_business_type) < 1 or char_length(v_business_type) > 60 then
    raise exception 'invalid_business_type' using errcode = '22023';
  end if;
  if v_plan not in ('', 'Gratis', 'Pro') then
    raise exception 'invalid_plan' using errcode = '22023';
  end if;
  if char_length(v_message) > 1500 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if v_request_type not in ('signup', 'question', 'privacy') then
    raise exception 'invalid_request_type' using errcode = '22023';
  end if;
  if v_request_type in ('question', 'privacy') and v_message = '' then
    raise exception 'invalid_message' using errcode = '22023';
  end if;

  insert into public.landing_leads (
    name, email, business_name, phone, business_type, plan, message, request_type
  ) values (
    v_name, v_email, v_business, v_phone, v_business_type, v_plan, v_message, v_request_type
  )
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.landing_lead_get(p_id uuid, p_access_key uuid)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select to_jsonb(l)
  from public.landing_leads l
  where l.id = p_id and l.access_key = p_access_key;
$$;

create or replace function public.landing_lead_update(
  p_id uuid,
  p_access_key uuid,
  p_name text,
  p_email text,
  p_business_name text,
  p_phone text default '',
  p_business_type text default '',
  p_plan text default '',
  p_message text default '',
  p_request_type text default 'signup'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.landing_leads;
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_business text := btrim(coalesce(p_business_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_business_type text := btrim(coalesce(p_business_type, ''));
  v_plan text := btrim(coalesce(p_plan, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_request_type text := coalesce(nullif(btrim(p_request_type), ''), 'signup');
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  if char_length(v_email) > 150 or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if char_length(v_business) < 2 or char_length(v_business) > 120 then
    raise exception 'invalid_business_name' using errcode = '22023';
  end if;
  if v_phone <> '' and v_phone !~ '^[+0-9 ()-]{8,20}$' then
    raise exception 'invalid_phone' using errcode = '22023';
  end if;
  if char_length(v_business_type) < 1 or char_length(v_business_type) > 60 then
    raise exception 'invalid_business_type' using errcode = '22023';
  end if;
  if v_plan not in ('', 'Gratis', 'Pro') then
    raise exception 'invalid_plan' using errcode = '22023';
  end if;
  if char_length(v_message) > 1500 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if v_request_type not in ('signup', 'question', 'privacy') then
    raise exception 'invalid_request_type' using errcode = '22023';
  end if;
  if v_request_type in ('question', 'privacy') and v_message = '' then
    raise exception 'invalid_message' using errcode = '22023';
  end if;

  update public.landing_leads
  set name = v_name,
      email = v_email,
      business_name = v_business,
      phone = v_phone,
      business_type = v_business_type,
      plan = v_plan,
      message = v_message,
      request_type = v_request_type,
      updated_at = now()
  where id = p_id and access_key = p_access_key
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.landing_lead_delete(p_id uuid, p_access_key uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted integer;
begin
  delete from public.landing_leads
  where id = p_id and access_key = p_access_key;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.landing_lead_create(text, text, text, text, text, text, text, text) from public;
revoke all on function public.landing_lead_get(uuid, uuid) from public;
revoke all on function public.landing_lead_update(uuid, uuid, text, text, text, text, text, text, text, text) from public;
revoke all on function public.landing_lead_delete(uuid, uuid) from public;

grant execute on function public.landing_lead_create(text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.landing_lead_get(uuid, uuid) to anon, authenticated;
grant execute on function public.landing_lead_update(uuid, uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.landing_lead_delete(uuid, uuid) to anon, authenticated;
