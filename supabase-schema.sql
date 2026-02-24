-- ============================================================
-- Poker Tracker — Supabase Schema
-- Run this in the Supabase SQL Editor to create all tables.
-- ============================================================

-- Players (persistent across tournaments)
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

-- Tournaments (one per game night)
create table if not exists tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz default now()
);

-- Players enrolled in a tournament
create table if not exists tournament_players (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  is_active boolean not null default true,
  final_position int,
  eliminated_at_hand int,
  unique (tournament_id, player_id)
);

-- Individual hands within a tournament
create table if not exists hands (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  hand_number int not null,
  played_at timestamptz default now(),
  dealer_seat int,
  flop_1 text,
  flop_2 text,
  flop_3 text,
  turn text,
  river text,
  unique (tournament_id, hand_number)
);

-- Per-player data for each hand
create table if not exists hand_players (
  id uuid primary key default gen_random_uuid(),
  hand_id uuid not null references hands(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  seat int not null,
  role text,        -- BTN, SB, BB, UTG, HJ, CO, MP
  hole_card_1 text, -- null = unknown (folded without showing)
  hole_card_2 text,
  cards_known boolean not null default false,
  result text check (result in ('won', 'lost', 'folded')),
  chips_won int default 0,
  eliminated boolean not null default false
);

-- ============================================================
-- Row Level Security — allow full anon access (shared app)
-- ============================================================
alter table players enable row level security;
alter table tournaments enable row level security;
alter table tournament_players enable row level security;
alter table hands enable row level security;
alter table hand_players enable row level security;

create policy "anon_all_players" on players for all using (true) with check (true);
create policy "anon_all_tournaments" on tournaments for all using (true) with check (true);
create policy "anon_all_tournament_players" on tournament_players for all using (true) with check (true);
create policy "anon_all_hands" on hands for all using (true) with check (true);
create policy "anon_all_hand_players" on hand_players for all using (true) with check (true);
