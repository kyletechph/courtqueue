-- CourtQueue schema. Reads go through row level security.
-- Every change goes through the functions in 0002_functions.sql, never direct writes.

create type sport as enum ('badminton', 'pickleball');
create type match_format as enum ('winners_losers', 'mix', 'fixed', 'stay_on');
create type player_status as enum ('going', 'waitlist', 'here', 'left');
create type queue_side as enum ('new', 'winners', 'losers');
create type entry_state as enum ('waiting', 'playing', 'done');
create type match_status as enum ('called', 'playing', 'done');

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'New player' check (char_length(name) between 1 and 60),
  level int not null default 1 check (level between 1 and 5),
  side text not null default 'either' check (side in ('left', 'right', 'either')),
  days text[] not null default '{}',
  show_record boolean not null default true,
  created_at timestamptz not null default now()
);

create table venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area text not null,
  lat double precision not null,
  lng double precision not null,
  courts int not null check (courts > 0),
  sports sport[] not null
);

create table clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  sport sport not null,
  venue_id uuid not null references venues (id),
  created_by uuid not null references profiles (id)
);

create table club_members (
  club_id uuid not null references clubs (id) on delete cascade,
  profile_id uuid not null references profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'member')),
  primary key (club_id, profile_id)
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs (id) on delete cascade,
  host_id uuid not null references profiles (id),
  name text not null check (char_length(name) between 2 and 60),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  courts int not null check (courts between 1 and 12),
  player_limit int not null check (player_limit between 4 and 96),
  minutes_per_game int not null check (minutes_per_game between 5 and 60),
  fee int not null default 0 check (fee >= 0),
  format match_format not null default 'winners_losers',
  check (ends_at > starts_at)
);
create index on sessions (starts_at);

create table session_players (
  session_id uuid not null references sessions (id) on delete cascade,
  profile_id uuid not null references profiles (id) on delete cascade,
  status player_status not null default 'going',
  paused boolean not null default false,
  paid boolean not null default false,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (session_id, profile_id)
);

-- One row per pair in line. player2 is null while someone waits for a partner.
create table queue_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  player1 uuid not null references profiles (id),
  player2 uuid references profiles (id),
  side queue_side not null default 'new',
  state entry_state not null default 'waiting',
  seq bigint not null
);
create sequence queue_seq;
alter table queue_entries alter column seq set default nextval('queue_seq');
create index on queue_entries (session_id, state, seq);

create table matches (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  court int not null,
  entry_a uuid not null references queue_entries (id),
  entry_b uuid not null references queue_entries (id),
  a1 uuid not null references profiles (id),
  a2 uuid not null references profiles (id),
  b1 uuid not null references profiles (id),
  b2 uuid not null references profiles (id),
  on_my_way uuid[] not null default '{}',
  status match_status not null default 'called',
  score_a int check (score_a between 0 and 99),
  score_b int check (score_b between 0 and 99),
  called_at timestamptz not null default clock_timestamp(),
  started_at timestamptz,
  ended_at timestamptz,
  check (status <> 'done' or (score_a is not null and score_b is not null and score_a <> score_b))
);
-- The database itself refuses to put two games on one court.
create unique index one_game_per_court on matches (session_id, court) where status <> 'done';

create table messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id) on delete cascade,
  profile_id uuid not null references profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default clock_timestamp()
);
create index on messages (session_id, created_at);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  session_id uuid references sessions (id) on delete cascade,
  match_id uuid references matches (id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index on notifications (profile_id, created_at desc);

create table invites (
  session_id uuid not null references sessions (id) on delete cascade,
  from_id uuid not null references profiles (id) on delete cascade,
  to_id uuid not null references profiles (id) on delete cascade,
  primary key (session_id, from_id, to_id)
);

create table push_tokens (
  token text primary key,
  profile_id uuid not null references profiles (id) on delete cascade
);
