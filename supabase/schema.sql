-- FriendAwards schema. Run once in Supabase > SQL Editor, then run seed.sql.
-- The app talks to the database only from the server with the service role key,
-- so RLS is enabled with no policies: the public anon key can read nothing.

create extension if not exists pgcrypto;

create table if not exists participants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  pin_hash text not null,
  photo_url text,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists awards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists votes (
  id uuid primary key default gen_random_uuid(),
  voter_id uuid not null references participants(id) on delete cascade,
  award_id uuid not null references awards(id) on delete cascade,
  -- null = the voter abstained on this award (answered, but no point for anyone).
  nominee_id uuid references participants(id) on delete cascade,
  created_at timestamptz not null default now(),
  -- One vote per person per award: sending the ballot again replaces it.
  unique (voter_id, award_id)
);
-- Databases created before abstentions existed.
alter table votes alter column nominee_id drop not null;

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

alter table participants enable row level security;
alter table awards enable row level security;
alter table votes enable row level security;
alter table settings enable row level security;

-- Sets or changes someone's PIN:  select set_pin('Rania', '1234');
create or replace function set_pin(p_name text, p_pin text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update participants
     set pin_hash = crypt(p_pin, gen_salt('bf')), failed_attempts = 0, locked_until = null
   where name = p_name;
$$;

-- Checks a PIN. Returns 'ok', 'bad' or 'locked'.
-- After 5 wrong PINs the account is locked for 10 minutes (no brute force on 4 digits).
create or replace function login_attempt(p_participant uuid, p_pin text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  p participants%rowtype;
begin
  select * into p from participants where id = p_participant for update;
  if not found then
    return 'bad';
  end if;

  if p.locked_until is not null and p.locked_until > now() then
    return 'locked';
  end if;

  if p.pin_hash = crypt(p_pin, p.pin_hash) then
    update participants set failed_attempts = 0, locked_until = null where id = p.id;
    return 'ok';
  end if;

  update participants
     set failed_attempts = case when p.failed_attempts + 1 >= 5 then 0 else p.failed_attempts + 1 end,
         locked_until = case when p.failed_attempts + 1 >= 5 then now() + interval '10 minutes' else null end
   where id = p.id;
  return 'bad';
end;
$$;

-- Only the server (service role) may call these.
revoke execute on function set_pin(text, text) from public, anon, authenticated;
revoke execute on function login_attempt(uuid, text) from public, anon, authenticated;
grant execute on function set_pin(text, text) to service_role;
grant execute on function login_attempt(uuid, text) to service_role;

-- Profile photos (public bucket: the URLs are shown on the site).
-- Uploads go through the server with the service role key only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 1048576, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
