create or replace function public.staff_update_guest_entry(
  p_session_token text,
  p_entry_id uuid,
  p_full_name text,
  p_contact_email text,
  p_phone text,
  p_nationality text,
  p_sex text,
  p_age int,
  p_check_in date,
  p_check_out date,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
begin
  select *
  into v_session
  from public.staff_get_session(p_session_token)
  limit 1;

  if v_session.staff_id is null then
    raise exception 'Invalid or expired staff session.';
  end if;

  update public.guest_entries
  set
    full_name = nullif(trim(coalesce(p_full_name, '')), ''),
    contact_email = nullif(trim(coalesce(p_contact_email, '')), ''),
    phone = nullif(trim(coalesce(p_phone, '')), ''),
    nationality = nullif(trim(coalesce(p_nationality, '')), ''),
    sex = nullif(trim(coalesce(p_sex, '')), ''),
    age = p_age,
    check_in = p_check_in,
    check_out = p_check_out,
    notes = nullif(trim(coalesce(p_notes, '')), '')
  where id = p_entry_id
    and resort_id = v_session.resort_id;

  if not found then
    raise exception 'Guest record not found.';
  end if;
end;
$$;

create or replace function public.staff_delete_guest_entry(
  p_session_token text,
  p_entry_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
begin
  select *
  into v_session
  from public.staff_get_session(p_session_token)
  limit 1;

  if v_session.staff_id is null then
    raise exception 'Invalid or expired staff session.';
  end if;

  delete from public.guest_entries
  where id = p_entry_id
    and resort_id = v_session.resort_id;

  if not found then
    raise exception 'Guest record not found.';
  end if;
end;
$$;

revoke all on function public.staff_update_guest_entry(text, uuid, text, text, text, text, text, int, date, date, text) from public;
revoke all on function public.staff_delete_guest_entry(text, uuid) from public;

grant execute on function public.staff_update_guest_entry(text, uuid, text, text, text, text, text, int, date, date, text) to anon, authenticated;
grant execute on function public.staff_delete_guest_entry(text, uuid) to anon, authenticated;
