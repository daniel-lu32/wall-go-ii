-- Genius Games schema. The API server applies this on startup (every
-- statement is idempotent), so you never need to run it by hand. It lives in
-- its own schema, "gg", which Supabase does not expose through its public
-- Data API; row level security is also enabled with no policies, so only the
-- server's own database connection can read or write these tables.

create schema if not exists gg;

create table if not exists gg.profiles (
  id          uuid primary key,
  name        text not null,
  avatar      text,
  guest       boolean not null default true,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  games       integer not null default 0,   -- rated matches (2+ humans)
  wins        integer not null default 0,
  practice    integer not null default 0,   -- matches against bots only
  mu          double precision not null default 25,
  sigma       double precision not null default 8.333333333333334
);
create index if not exists profiles_rating_idx
  on gg.profiles ((mu - 3 * sigma) desc) where games > 0;

create table if not exists gg.matches (
  id            bigint generated always as identity primary key,
  game_id       text not null,
  room_code     text,
  started_at    timestamptz,
  ended_at      timestamptz not null default now(),
  rated         boolean not null,
  player_count  smallint not null,
  summary       jsonb not null default '{}'::jsonb
);
create index if not exists matches_game_idx on gg.matches (game_id, ended_at desc);
create index if not exists matches_time_idx on gg.matches (ended_at desc);

create table if not exists gg.match_players (
  match_id       bigint not null references gg.matches (id) on delete cascade,
  seat           smallint not null,
  player_id      uuid,
  name           text not null,
  bot            boolean not null default false,
  rank           smallint not null,
  score          double precision not null default 0,
  won            boolean not null default false,
  rating_before  integer,
  rating_after   integer,
  primary key (match_id, seat)
);
create index if not exists match_players_player_idx
  on gg.match_players (player_id, match_id desc) where player_id is not null;

create table if not exists gg.player_game_stats (
  player_id    uuid not null,
  game_id      text not null,
  played       integer not null default 0,
  wins         integer not null default 0,
  practice     integer not null default 0,
  best_score   double precision,
  mu           double precision not null default 25,
  sigma        double precision not null default 8.333333333333334,
  last_played  timestamptz,
  primary key (player_id, game_id)
);
create index if not exists player_game_stats_board_idx
  on gg.player_game_stats (game_id, (mu - 3 * sigma) desc) where played > 0;

alter table gg.profiles          enable row level security;
alter table gg.matches           enable row level security;
alter table gg.match_players     enable row level security;
alter table gg.player_game_stats enable row level security;

-- Anonymous site statistics. A visitor is a keyed hash that changes every day
-- (no address or cookie is stored), so these give daily visitor counts only.
create table if not exists gg.visits (
  day       date not null,
  visitor   text not null,
  path      text not null,
  views     integer not null default 1,
  referrer  text,
  device    text,
  primary key (day, visitor, path)
);

-- Daily counters: tables opened, games started and finished, seats, minutes, ...
create table if not exists gg.usage_daily (
  day      date not null,
  game_id  text not null default '',
  metric   text not null,
  value    bigint not null default 0,
  primary key (day, game_id, metric)
);

create table if not exists gg.online_daily (
  day   date primary key,
  peak  integer not null,
  at    timestamptz not null
);

alter table gg.visits       enable row level security;
alter table gg.usage_daily  enable row level security;
alter table gg.online_daily enable row level security;
