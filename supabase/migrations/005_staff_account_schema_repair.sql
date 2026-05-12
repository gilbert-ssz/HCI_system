-- Repair existing Supabase projects so the Municipal Admin staff-account form works.
-- This is intentionally idempotent; it is safe to run after 001_core_database.sql.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.resorts (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.resorts
  add column if not exists id uuid default extensions.gen_random_uuid(),
  add column if not exists name text,
  add column if not exists active boolean default true,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

update public.resorts
set
  id = coalesce(id, extensions.gen_random_uuid()),
  name = coalesce(nullif(trim(name), ''), 'Magallanes Resort'),
  active = coalesce(active, true),
  created_at = coalesce(created_at, now()),
  updated_at = coalesce(updated_at, now());

alter table public.resorts
  alter column id set not null,
  alter column name set not null,
  alter column active set not null,
  alter column created_at set not null,
  alter column updated_at set not null;

insert into public.resorts (name, active)
select 'Magallanes Resort', true
where not exists (
  select 1 from public.resorts where lower(name) = lower('Magallanes Resort')
);

update public.resorts
set active = true, updated_at = now()
where lower(name) = lower('Magallanes Resort');

do $$
begin
  if not exists (select 1 from pg_index where indrelid = 'public.resorts'::regclass and indisprimary) then
    alter table public.resorts add constraint resorts_pkey primary key (id);
  end if;
end;
$$;

create table if not exists public.staff_accounts (
  id uuid primary key default extensions.gen_random_uuid(),
  resort_id uuid not null references public.resorts (id),
  email text not null unique,
  username text not null unique,
  password_hash text not null,
  display_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login timestamptz
);

create table if not exists public.staff_sessions (
  id uuid primary key default extensions.gen_random_uuid(),
  staff_id uuid not null references public.staff_accounts (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours')
);

create table if not exists public.guest_entries (
  id uuid primary key default extensions.gen_random_uuid(),
  staff_account_id uuid references public.staff_accounts (id) on delete set null,
  resort_id uuid not null references public.resorts (id),
  full_name text,
  contact_email text,
  phone text,
  nationality text,
  sex text,
  age int,
  check_in date,
  check_out date,
  party_size int not null default 1,
  notes text,
  created_at timestamptz not null default now(),
  constraint guest_entries_party_size_positive check (party_size >= 1),
  constraint guest_entries_age_range check (age is null or (age >= 0 and age <= 130))
);

alter table public.staff_accounts
  add column if not exists id uuid default extensions.gen_random_uuid(),
  add column if not exists resort_id uuid,
  add column if not exists email text,
  add column if not exists username text,
  add column if not exists password_hash text,
  add column if not exists display_name text,
  add column if not exists active boolean default true,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now(),
  add column if not exists last_login timestamptz;

with default_resort as (
  select id from public.resorts order by created_at limit 1
)
update public.staff_accounts s
set
  id = coalesce(s.id, extensions.gen_random_uuid()),
  resort_id = case
    when s.resort_id is null or not exists (select 1 from public.resorts r where r.id = s.resort_id)
      then (select id from default_resort)
    else s.resort_id
  end,
  email = lower(coalesce(nullif(trim(s.email), ''), concat('staff-', left(coalesce(s.id::text, extensions.gen_random_uuid()::text), 8), '@example.invalid'))),
  username = lower(coalesce(nullif(trim(s.username), ''), concat('staff_', left(coalesce(s.id::text, extensions.gen_random_uuid()::text), 8)))),
  display_name = coalesce(nullif(trim(s.display_name), ''), nullif(trim(s.username), ''), 'Resort Staff'),
  password_hash = coalesce(s.password_hash, extensions.crypt(encode(extensions.gen_random_bytes(16), 'hex'), extensions.gen_salt('bf'))),
  active = coalesce(s.active, true),
  created_at = coalesce(s.created_at, now()),
  updated_at = coalesce(s.updated_at, now());

alter table public.staff_accounts
  alter column id set not null,
  alter column resort_id set not null,
  alter column email set not null,
  alter column username set not null,
  alter column password_hash set not null,
  alter column display_name set not null,
  alter column active set not null,
  alter column created_at set not null,
  alter column updated_at set not null;

alter table public.staff_sessions
  add column if not exists id uuid default extensions.gen_random_uuid(),
  add column if not exists staff_id uuid,
  add column if not exists token_hash text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists expires_at timestamptz default (now() + interval '12 hours');

delete from public.staff_sessions
where staff_id is null
   or token_hash is null
   or not exists (select 1 from public.staff_accounts s where s.id = staff_id);

update public.staff_sessions
set
  id = coalesce(id, extensions.gen_random_uuid()),
  created_at = coalesce(created_at, now()),
  expires_at = coalesce(expires_at, now() + interval '12 hours');

alter table public.staff_sessions
  alter column id set not null,
  alter column staff_id set not null,
  alter column token_hash set not null,
  alter column created_at set not null,
  alter column expires_at set not null;

alter table public.guest_entries
  add column if not exists staff_account_id uuid,
  add column if not exists resort_id uuid,
  add column if not exists full_name text,
  add column if not exists contact_email text,
  add column if not exists phone text,
  add column if not exists nationality text,
  add column if not exists sex text,
  add column if not exists age int,
  add column if not exists check_in date,
  add column if not exists check_out date,
  add column if not exists party_size int default 1,
  add column if not exists notes text,
  add column if not exists created_at timestamptz default now();

with default_resort as (
  select id from public.resorts order by created_at limit 1
)
update public.guest_entries g
set
  resort_id = case
    when g.resort_id is null or not exists (select 1 from public.resorts r where r.id = g.resort_id)
      then (select id from default_resort)
    else g.resort_id
  end,
  party_size = coalesce(g.party_size, 1),
  created_at = coalesce(g.created_at, now());

alter table public.guest_entries
  alter column resort_id set not null,
  alter column party_size set not null,
  alter column created_at set not null;

do $$
begin
  if not exists (select 1 from pg_index where indrelid = 'public.resorts'::regclass and indisprimary) then
    alter table public.resorts add constraint resorts_pkey primary key (id);
  end if;

  if not exists (select 1 from pg_index where indrelid = 'public.staff_accounts'::regclass and indisprimary) then
    alter table public.staff_accounts add constraint staff_accounts_pkey primary key (id);
  end if;

  if not exists (select 1 from pg_index where indrelid = 'public.staff_sessions'::regclass and indisprimary) then
    alter table public.staff_sessions add constraint staff_sessions_pkey primary key (id);
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.staff_accounts'::regclass and conname = 'staff_accounts_resort_id_fkey') then
    alter table public.staff_accounts add constraint staff_accounts_resort_id_fkey foreign key (resort_id) references public.resorts (id);
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.staff_sessions'::regclass and conname = 'staff_sessions_staff_id_fkey') then
    alter table public.staff_sessions add constraint staff_sessions_staff_id_fkey foreign key (staff_id) references public.staff_accounts (id) on delete cascade;
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.guest_entries'::regclass and conname = 'guest_entries_staff_account_id_fkey') then
    alter table public.guest_entries add constraint guest_entries_staff_account_id_fkey foreign key (staff_account_id) references public.staff_accounts (id) on delete set null;
  end if;

  if not exists (select 1 from pg_constraint where conrelid = 'public.guest_entries'::regclass and conname = 'guest_entries_resort_id_fkey') then
    alter table public.guest_entries add constraint guest_entries_resort_id_fkey foreign key (resort_id) references public.resorts (id);
  end if;
end;
$$;

create index if not exists staff_accounts_resort_id_idx on public.staff_accounts (resort_id);
create index if not exists staff_accounts_email_idx on public.staff_accounts (lower(email));
create index if not exists staff_accounts_username_idx on public.staff_accounts (lower(username));
create index if not exists staff_sessions_token_hash_idx on public.staff_sessions (token_hash);
create index if not exists staff_sessions_expires_at_idx on public.staff_sessions (expires_at);
create index if not exists guest_entries_staff_created_idx on public.guest_entries (staff_account_id, created_at desc);
create index if not exists guest_entries_resort_created_idx on public.guest_entries (resort_id, created_at desc);

create or replace function public.admin_create_staff_account(
  p_session_token text,
  p_resort_id uuid,
  p_email text,
  p_username text,
  p_password text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_staff_id uuid;
  v_email text;
  v_username text;
  v_display_name text;
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  v_username := lower(trim(coalesce(p_username, '')));
  v_display_name := trim(coalesce(p_display_name, ''));

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Enter a valid staff email.';
  end if;

  if v_username = '' then
    raise exception 'Enter a staff username.';
  end if;

  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Password must be at least 6 characters.';
  end if;

  if v_display_name = '' then
    v_display_name := v_username;
  end if;

  if not exists (select 1 from public.resorts where id = p_resort_id and active = true) then
    raise exception 'Choose an active resort.';
  end if;

  if exists (
    select 1
    from public.staff_accounts
    where lower(email) = v_email
       or lower(username) = v_username
  ) then
    raise exception 'A staff account with that email or username already exists.';
  end if;

  insert into public.staff_accounts (
    resort_id,
    email,
    username,
    password_hash,
    display_name,
    active
  )
  values (
    p_resort_id,
    v_email,
    v_username,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    v_display_name,
    true
  )
  returning id into v_staff_id;

  return v_staff_id;
exception
  when unique_violation then
    raise exception 'A staff account with that email or username already exists.';
end;
$$;

create or replace function public.admin_update_staff_account(
  p_session_token text,
  p_staff_id uuid,
  p_resort_id uuid,
  p_email text,
  p_username text,
  p_password text,
  p_display_name text,
  p_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_username text;
  v_display_name text;
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  if not exists (select 1 from public.staff_accounts where id = p_staff_id) then
    raise exception 'Staff account not found.';
  end if;

  if not exists (select 1 from public.resorts where id = p_resort_id and active = true) then
    raise exception 'Choose an active resort.';
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  v_username := lower(trim(coalesce(p_username, '')));
  v_display_name := trim(coalesce(p_display_name, ''));

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Enter a valid staff email.';
  end if;

  if v_username = '' then
    raise exception 'Enter a staff username.';
  end if;

  if v_display_name = '' then
    v_display_name := v_username;
  end if;

  if coalesce(p_password, '') <> '' and length(p_password) < 6 then
    raise exception 'Password must be at least 6 characters.';
  end if;

  if exists (
    select 1
    from public.staff_accounts
    where id <> p_staff_id
      and (lower(email) = v_email or lower(username) = v_username)
  ) then
    raise exception 'A staff account with that email or username already exists.';
  end if;

  update public.staff_accounts
  set
    resort_id = p_resort_id,
    email = v_email,
    username = v_username,
    display_name = v_display_name,
    active = coalesce(p_active, true),
    password_hash = case
      when coalesce(p_password, '') = '' then password_hash
      else extensions.crypt(p_password, extensions.gen_salt('bf'))
    end,
    updated_at = now()
  where id = p_staff_id;

  if coalesce(p_active, true) = false then
    delete from public.staff_sessions where staff_id = p_staff_id;
  end if;
exception
  when unique_violation then
    raise exception 'A staff account with that email or username already exists.';
end;
$$;

revoke all on function public.admin_create_staff_account(text, uuid, text, text, text, text) from public;
revoke all on function public.admin_update_staff_account(text, uuid, uuid, text, text, text, text, boolean) from public;

grant execute on function public.admin_create_staff_account(text, uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_update_staff_account(text, uuid, uuid, text, text, text, text, boolean) to anon, authenticated;
