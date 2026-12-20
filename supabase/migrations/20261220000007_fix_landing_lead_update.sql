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

  if not found then
    return null;
  end if;

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.landing_lead_update(uuid, uuid, text, text, text, text, text, text, text, text) from public;
grant execute on function public.landing_lead_update(uuid, uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
