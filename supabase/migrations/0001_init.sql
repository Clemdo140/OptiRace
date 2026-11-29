-- Jauge de course : schéma initial.
-- Chaque table porte user_id ; la sécurité par ligne (RLS) garantit que chacun ne voit que ses données.
-- Les jetons des connexions (Strava, Google, intervals.icu) ne sont lisibles que par le serveur (clé service).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  tz text default 'Europe/Paris',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.connections (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('strava','google','intervals')),
  external_id text,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'ok',
  last_sync timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);
create index if not exists connections_external on public.connections(provider, external_id);

-- Vue sans jetons, lisible par l'utilisateur lui-même.
create or replace view public.connection_status with (security_invoker = true) as
  select user_id, provider, external_id, meta, status, last_sync, updated_at from public.connections;

create table if not exists public.activities (
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null,            -- strava | intervals
  source_id text not null,
  date date not null,              -- jour local de l'athlète
  t char(1) not null,              -- R course, B vélo, V home-trainer, M muscu, O autre
  name text,
  km double precision default 0,
  dp double precision default 0,
  mt integer default 0,            -- temps en mouvement (s)
  et integer default 0,            -- temps écoulé (s)
  re double precision default 0,   -- charge (effort relatif Strava ou charge intervals.icu)
  best_efforts jsonb,              -- meilleurs efforts de l'activité (course)
  raw_type text,
  updated_at timestamptz not null default now(),
  primary key (user_id, source, source_id)
);
create index if not exists activities_user_date on public.activities(user_id, date);

create table if not exists public.wellness (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  hrv double precision,
  resting_hr double precision,
  sleep_secs integer,
  sleep_score double precision,
  vo2max double precision,
  weight double precision,
  ctl double precision,
  atl double precision,
  source text default 'intervals',
  primary key (user_id, date)
);

create table if not exists public.athlete (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ftp double precision,
  kg double precision,
  run_zones jsonb,     -- vitesses (m/s) des bornes de zones, comme Strava
  hr_zones jsonb,
  power_zones jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  sport text not null check (sport in ('course','velo','trail')),
  date date not null,
  km double precision not null,
  dp double precision default 0,
  prio char(1) default 'A',
  th integer default 0, tm integer default 0, ts integer default 0,
  jauge integer default 70,
  out text default 'auto',
  note text,
  created date default current_date
);
create index if not exists competitions_user on public.competitions(user_id, date);

create table if not exists public.weeks (
  user_id uuid not null references auth.users(id) on delete cascade,
  mon date not null,
  sessions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, mon)
);

create table if not exists public.gcal_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  event_id text not null,
  hash text,
  date date,
  primary key (user_id, session_id)
);

-- Sécurité par ligne
alter table public.profiles enable row level security;
alter table public.connections enable row level security;
alter table public.activities enable row level security;
alter table public.wellness enable row level security;
alter table public.athlete enable row level security;
alter table public.competitions enable row level security;
alter table public.weeks enable row level security;
alter table public.gcal_events enable row level security;

create policy "profil perso" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "compet perso" on public.competitions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "semaines perso" on public.weeks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "activites lecture" on public.activities for select using (auth.uid() = user_id);
create policy "forme lecture" on public.wellness for select using (auth.uid() = user_id);
create policy "athlete lecture" on public.athlete for select using (auth.uid() = user_id);
create policy "gcal lecture" on public.gcal_events for select using (auth.uid() = user_id);
-- connections : aucune politique pour les utilisateurs → jetons invisibles côté navigateur.
-- La vue connection_status passe par une politique dédiée :
create policy "connexions statut" on public.connections for select using (auth.uid() = user_id);
revoke all on public.connections from authenticated, anon;
grant select (user_id, provider, external_id, meta, status, last_sync, updated_at) on public.connections to authenticated;
grant select on public.connection_status to authenticated;

-- Profil créé automatiquement à l'inscription
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
