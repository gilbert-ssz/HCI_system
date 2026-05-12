-- Magallanes Resort core database setup.
-- Run this once in Supabase SQL Editor after setting VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
--
-- Default Municipal Admin:
--   username: admin
--   password: magallanesadmin

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Cleanup from the old public registration/Supabase Auth design.
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists block_public_staff_signup on auth.users;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.reject_public_staff_signup() cascade;
drop table if exists public.registrations cascade;
drop table if exists public.logins cascade;
drop table if exists public.profiles cascade;

create table if not exists public.resorts (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_accounts (
  id uuid primary key default extensions.gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  display_name text not null default 'Municipal Admin',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login timestamptz
);

create table if not exists public.admin_sessions (
  id uuid primary key default extensions.gen_random_uuid(),
  admin_id uuid not null references public.admin_accounts (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours')
);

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

create table if not exists public.contact_messages (
  id uuid primary key default extensions.gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null,
  phone text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'archived')),
  created_at timestamptz not null default now()
);

-- Keep already-created Supabase projects compatible with the current staff-account flow.
-- "create table if not exists" will not add columns to older tables, so repair them here.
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
  select id
  from public.resorts
  order by created_at
  limit 1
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
  select id
  from public.resorts
  order by created_at
  limit 1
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

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.staff_accounts'::regclass
      and conname = 'staff_accounts_resort_id_fkey'
  ) then
    alter table public.staff_accounts
      add constraint staff_accounts_resort_id_fkey
      foreign key (resort_id) references public.resorts (id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.staff_sessions'::regclass
      and conname = 'staff_sessions_staff_id_fkey'
  ) then
    alter table public.staff_sessions
      add constraint staff_sessions_staff_id_fkey
      foreign key (staff_id) references public.staff_accounts (id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.guest_entries'::regclass
      and conname = 'guest_entries_staff_account_id_fkey'
  ) then
    alter table public.guest_entries
      add constraint guest_entries_staff_account_id_fkey
      foreign key (staff_account_id) references public.staff_accounts (id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.guest_entries'::regclass
      and conname = 'guest_entries_resort_id_fkey'
  ) then
    alter table public.guest_entries
      add constraint guest_entries_resort_id_fkey
      foreign key (resort_id) references public.resorts (id);
  end if;
end;
$$;

create index if not exists admin_sessions_token_hash_idx
  on public.admin_sessions (token_hash);

create index if not exists admin_sessions_expires_at_idx
  on public.admin_sessions (expires_at);

create index if not exists staff_accounts_resort_id_idx
  on public.staff_accounts (resort_id);

create index if not exists staff_accounts_email_idx
  on public.staff_accounts (lower(email));

create index if not exists staff_accounts_username_idx
  on public.staff_accounts (lower(username));

create index if not exists staff_sessions_token_hash_idx
  on public.staff_sessions (token_hash);

create index if not exists staff_sessions_expires_at_idx
  on public.staff_sessions (expires_at);

create index if not exists guest_entries_staff_created_idx
  on public.guest_entries (staff_account_id, created_at desc);

create index if not exists guest_entries_resort_created_idx
  on public.guest_entries (resort_id, created_at desc);

create index if not exists contact_messages_created_idx
  on public.contact_messages (created_at desc);

create index if not exists contact_messages_status_idx
  on public.contact_messages (status, created_at desc);

insert into public.resorts (name, active)
select 'Magallanes Resort', true
where not exists (
  select 1 from public.resorts where lower(name) = lower('Magallanes Resort')
);

update public.resorts
set active = true, updated_at = now()
where lower(name) = lower('Magallanes Resort');

alter table public.resorts enable row level security;
alter table public.admin_accounts enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.staff_accounts enable row level security;
alter table public.staff_sessions enable row level security;
alter table public.guest_entries enable row level security;
alter table public.contact_messages enable row level security;

revoke all on table public.resorts from anon, authenticated;
revoke all on table public.admin_accounts from anon, authenticated;
revoke all on table public.admin_sessions from anon, authenticated;
revoke all on table public.staff_accounts from anon, authenticated;
revoke all on table public.staff_sessions from anon, authenticated;
revoke all on table public.guest_entries from anon, authenticated;
revoke all on table public.contact_messages from anon, authenticated;

insert into public.admin_accounts (username, password_hash, display_name, active)
values (
  'admin',
  extensions.crypt('magallanesadmin', extensions.gen_salt('bf')),
  'Municipal Admin',
  true
)
on conflict (username) do update set
  password_hash = excluded.password_hash,
  display_name = excluded.display_name,
  active = true,
  updated_at = now();

drop function if exists public.admin_sign_in(text, text) cascade;
drop function if exists public.admin_get_session(text) cascade;
drop function if exists public.admin_sign_out(text) cascade;
drop function if exists public.staff_sign_in(text, text) cascade;
drop function if exists public.staff_get_session(text) cascade;
drop function if exists public.staff_sign_out(text) cascade;
drop function if exists public.admin_create_resort(text, text) cascade;
drop function if exists public.admin_list_resorts(text) cascade;
drop function if exists public.admin_list_staff_accounts(text) cascade;
drop function if exists public.admin_create_staff_account(text, uuid, text, text, text, text) cascade;
drop function if exists public.admin_update_staff_account(text, uuid, uuid, text, text, text, text, boolean) cascade;
drop function if exists public.admin_delete_staff_account(text, uuid) cascade;
drop function if exists public.staff_create_guest_entry(text, text, text, text, text, text, int, date, date, text) cascade;
drop function if exists public.staff_list_guest_entries(text) cascade;
drop function if exists public.admin_list_guest_entries(text) cascade;
drop function if exists public.public_create_contact_message(text, text, text, text, text) cascade;
drop function if exists public.admin_list_contact_messages(text) cascade;

create or replace function public.admin_sign_in(p_username text, p_password text)
returns table (
  session_token text,
  username text,
  display_name text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin public.admin_accounts%rowtype;
  v_token text;
begin
  delete from public.admin_sessions
  where admin_sessions.expires_at <= now();

  select *
  into v_admin
  from public.admin_accounts
  where lower(admin_accounts.username) = lower(trim(coalesce(p_username, '')))
    and admin_accounts.active = true
  limit 1;

  if v_admin.id is null or v_admin.password_hash <> extensions.crypt(coalesce(p_password, ''), v_admin.password_hash) then
    raise exception 'Invalid admin username or password.';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.admin_sessions (admin_id, token_hash)
  values (v_admin.id, encode(extensions.digest(v_token, 'sha256'), 'hex'));

  update public.admin_accounts
  set last_login = now(), updated_at = now()
  where id = v_admin.id;

  return query
  select
    v_token,
    v_admin.username,
    v_admin.display_name,
    (now() + interval '12 hours')::timestamptz;
end;
$$;

create or replace function public.admin_get_session(p_session_token text)
returns table (
  username text,
  display_name text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.admin_sessions
  where admin_sessions.expires_at <= now();

  return query
  select
    a.username,
    a.display_name,
    s.expires_at
  from public.admin_sessions s
  join public.admin_accounts a on a.id = s.admin_id
  where s.token_hash = encode(extensions.digest(coalesce(p_session_token, ''), 'sha256'), 'hex')
    and s.expires_at > now()
    and a.active = true
  limit 1;
end;
$$;

create or replace function public.admin_sign_out(p_session_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.admin_sessions
  where token_hash = encode(extensions.digest(coalesce(p_session_token, ''), 'sha256'), 'hex');
end;
$$;

create or replace function public.staff_sign_in(p_login text, p_password text)
returns table (
  session_token text,
  staff_id uuid,
  username text,
  email text,
  display_name text,
  resort_id uuid,
  resort_name text,
  active boolean,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_staff public.staff_accounts%rowtype;
  v_resort_name text;
  v_login text;
  v_token text;
begin
  delete from public.staff_sessions
  where staff_sessions.expires_at <= now();

  v_login := lower(trim(coalesce(p_login, '')));

  select s.*
  into v_staff
  from public.staff_accounts s
  where lower(s.email) = v_login
     or lower(s.username) = v_login
  limit 1;

  if v_staff.id is null or v_staff.password_hash <> extensions.crypt(coalesce(p_password, ''), v_staff.password_hash) then
    raise exception 'Invalid staff username/email or password.';
  end if;

  if not v_staff.active then
    raise exception 'This staff account is inactive. Contact the Municipal Admin.';
  end if;

  select r.name
  into v_resort_name
  from public.resorts r
  where r.id = v_staff.resort_id
    and r.active = true;

  if v_resort_name is null then
    raise exception 'The assigned resort is inactive or missing.';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.staff_sessions (staff_id, token_hash)
  values (v_staff.id, encode(extensions.digest(v_token, 'sha256'), 'hex'));

  update public.staff_accounts
  set last_login = now(), updated_at = now()
  where id = v_staff.id;

  return query
  select
    v_token,
    v_staff.id,
    v_staff.username,
    v_staff.email,
    v_staff.display_name,
    v_staff.resort_id,
    v_resort_name,
    v_staff.active,
    (now() + interval '12 hours')::timestamptz;
end;
$$;

create or replace function public.staff_get_session(p_session_token text)
returns table (
  staff_id uuid,
  username text,
  email text,
  display_name text,
  resort_id uuid,
  resort_name text,
  active boolean,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.staff_sessions
  where staff_sessions.expires_at <= now();

  return query
  select
    a.id,
    a.username,
    a.email,
    a.display_name,
    a.resort_id,
    r.name,
    a.active,
    s.expires_at
  from public.staff_sessions s
  join public.staff_accounts a on a.id = s.staff_id
  join public.resorts r on r.id = a.resort_id
  where s.token_hash = encode(extensions.digest(coalesce(p_session_token, ''), 'sha256'), 'hex')
    and s.expires_at > now()
    and a.active = true
    and r.active = true
  limit 1;
end;
$$;

create or replace function public.staff_sign_out(p_session_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.staff_sessions
  where token_hash = encode(extensions.digest(coalesce(p_session_token, ''), 'sha256'), 'hex');
end;
$$;

create or replace function public.admin_create_resort(
  p_session_token text,
  p_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_resort_id uuid;
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  v_name := trim(coalesce(p_name, ''));

  if v_name = '' then
    raise exception 'Enter a resort or hotel name.';
  end if;

  select id
  into v_resort_id
  from public.resorts
  where lower(name) = lower(v_name)
  limit 1;

  if v_resort_id is not null then
    update public.resorts
    set active = true, updated_at = now()
    where id = v_resort_id;

    return v_resort_id;
  end if;

  insert into public.resorts (name, active)
  values (v_name, true)
  returning id into v_resort_id;

  return v_resort_id;
end;
$$;

create or replace function public.admin_list_resorts(p_session_token text)
returns table (
  id uuid,
  name text,
  active boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  return query
  select r.id, r.name, r.active, r.created_at
  from public.resorts r
  order by r.name;
end;
$$;

create or replace function public.admin_list_staff_accounts(p_session_token text)
returns table (
  id uuid,
  resort_id uuid,
  resort_name text,
  email text,
  username text,
  display_name text,
  active boolean,
  created_at timestamptz,
  updated_at timestamptz,
  last_login timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  return query
  select
    s.id,
    s.resort_id,
    r.name,
    s.email,
    s.username,
    s.display_name,
    s.active,
    s.created_at,
    s.updated_at,
    s.last_login
  from public.staff_accounts s
  join public.resorts r on r.id = s.resort_id
  order by s.created_at desc;
end;
$$;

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
    delete from public.staff_sessions
    where staff_id = p_staff_id;
  end if;
exception
  when unique_violation then
    raise exception 'A staff account with that email or username already exists.';
end;
$$;

create or replace function public.admin_delete_staff_account(
  p_session_token text,
  p_staff_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  delete from public.staff_accounts
  where id = p_staff_id;
end;
$$;

create or replace function public.staff_create_guest_entry(
  p_session_token text,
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
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
  v_entry_id uuid;
begin
  select *
  into v_session
  from public.staff_get_session(p_session_token)
  limit 1;

  if v_session.staff_id is null then
    raise exception 'Invalid or expired staff session.';
  end if;

  insert into public.guest_entries (
    staff_account_id,
    resort_id,
    full_name,
    contact_email,
    phone,
    nationality,
    sex,
    age,
    check_in,
    check_out,
    notes
  )
  values (
    v_session.staff_id,
    v_session.resort_id,
    nullif(trim(coalesce(p_full_name, '')), ''),
    nullif(trim(coalesce(p_contact_email, '')), ''),
    nullif(trim(coalesce(p_phone, '')), ''),
    nullif(trim(coalesce(p_nationality, '')), ''),
    nullif(trim(coalesce(p_sex, '')), ''),
    p_age,
    p_check_in,
    p_check_out,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning id into v_entry_id;

  return v_entry_id;
end;
$$;

create or replace function public.staff_list_guest_entries(p_session_token text)
returns table (
  id uuid,
  staff_account_id uuid,
  resort_id uuid,
  resort_name text,
  full_name text,
  contact_email text,
  phone text,
  nationality text,
  sex text,
  age int,
  check_in date,
  check_out date,
  notes text,
  created_at timestamptz
)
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

  return query
  select
    g.id,
    g.staff_account_id,
    g.resort_id,
    r.name,
    g.full_name,
    g.contact_email,
    g.phone,
    g.nationality,
    g.sex,
    g.age,
    g.check_in,
    g.check_out,
    g.notes,
    g.created_at
  from public.guest_entries g
  join public.resorts r on r.id = g.resort_id
  where g.resort_id = v_session.resort_id
  order by g.created_at desc
  limit 100;
end;
$$;

create or replace function public.admin_list_guest_entries(p_session_token text)
returns table (
  id uuid,
  staff_account_id uuid,
  staff_name text,
  staff_username text,
  resort_id uuid,
  resort_name text,
  full_name text,
  contact_email text,
  phone text,
  nationality text,
  sex text,
  age int,
  check_in date,
  check_out date,
  notes text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  return query
  select
    g.id,
    g.staff_account_id,
    s.display_name,
    s.username,
    g.resort_id,
    r.name,
    g.full_name,
    g.contact_email,
    g.phone,
    g.nationality,
    g.sex,
    g.age,
    g.check_in,
    g.check_out,
    g.notes,
    g.created_at
  from public.guest_entries g
  left join public.staff_accounts s on s.id = g.staff_account_id
  left join public.resorts r on r.id = g.resort_id
  order by g.created_at desc
  limit 500;
end;
$$;

create or replace function public.public_create_contact_message(
  p_first_name text,
  p_last_name text,
  p_email text,
  p_phone text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_message_id uuid;
  v_first_name text;
  v_last_name text;
  v_email text;
  v_message text;
begin
  v_first_name := trim(coalesce(p_first_name, ''));
  v_last_name := trim(coalesce(p_last_name, ''));
  v_email := lower(trim(coalesce(p_email, '')));
  v_message := trim(coalesce(p_message, ''));

  if v_first_name = '' then
    raise exception 'First name is required.';
  end if;

  if v_last_name = '' then
    raise exception 'Last name is required.';
  end if;

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Enter a valid email address.';
  end if;

  if v_message = '' then
    raise exception 'Message is required.';
  end if;

  insert into public.contact_messages (
    first_name,
    last_name,
    email,
    phone,
    message
  )
  values (
    v_first_name,
    v_last_name,
    v_email,
    nullif(trim(coalesce(p_phone, '')), ''),
    v_message
  )
  returning id into v_message_id;

  return v_message_id;
end;
$$;

create or replace function public.admin_list_contact_messages(p_session_token text)
returns table (
  id uuid,
  first_name text,
  last_name text,
  email text,
  phone text,
  message text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.admin_get_session(p_session_token)) then
    raise exception 'Invalid or expired admin session.';
  end if;

  return query
  select
    c.id,
    c.first_name,
    c.last_name,
    c.email,
    c.phone,
    c.message,
    c.status,
    c.created_at
  from public.contact_messages c
  order by c.created_at desc
  limit 500;
end;
$$;

revoke all on function public.admin_sign_in(text, text) from public;
revoke all on function public.admin_get_session(text) from public;
revoke all on function public.admin_sign_out(text) from public;
revoke all on function public.staff_sign_in(text, text) from public;
revoke all on function public.staff_get_session(text) from public;
revoke all on function public.staff_sign_out(text) from public;
revoke all on function public.admin_create_resort(text, text) from public;
revoke all on function public.admin_list_resorts(text) from public;
revoke all on function public.admin_list_staff_accounts(text) from public;
revoke all on function public.admin_create_staff_account(text, uuid, text, text, text, text) from public;
revoke all on function public.admin_update_staff_account(text, uuid, uuid, text, text, text, text, boolean) from public;
revoke all on function public.admin_delete_staff_account(text, uuid) from public;
revoke all on function public.staff_create_guest_entry(text, text, text, text, text, text, int, date, date, text) from public;
revoke all on function public.staff_list_guest_entries(text) from public;
revoke all on function public.admin_list_guest_entries(text) from public;
revoke all on function public.public_create_contact_message(text, text, text, text, text) from public;
revoke all on function public.admin_list_contact_messages(text) from public;

grant execute on function public.admin_sign_in(text, text) to anon, authenticated;
grant execute on function public.admin_get_session(text) to anon, authenticated;
grant execute on function public.admin_sign_out(text) to anon, authenticated;
grant execute on function public.staff_sign_in(text, text) to anon, authenticated;
grant execute on function public.staff_get_session(text) to anon, authenticated;
grant execute on function public.staff_sign_out(text) to anon, authenticated;
grant execute on function public.admin_create_resort(text, text) to anon, authenticated;
grant execute on function public.admin_list_resorts(text) to anon, authenticated;
grant execute on function public.admin_list_staff_accounts(text) to anon, authenticated;
grant execute on function public.admin_create_staff_account(text, uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_update_staff_account(text, uuid, uuid, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_delete_staff_account(text, uuid) to anon, authenticated;
grant execute on function public.staff_create_guest_entry(text, text, text, text, text, text, int, date, date, text) to anon, authenticated;
grant execute on function public.staff_list_guest_entries(text) to anon, authenticated;
grant execute on function public.admin_list_guest_entries(text) to anon, authenticated;
grant execute on function public.public_create_contact_message(text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_list_contact_messages(text) to anon, authenticated;
