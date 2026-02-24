-- Migration: add seat_order to tournament_players
-- Run this in the Supabase SQL Editor once.

alter table tournament_players
  add column if not exists seat_order int;

-- Backfill existing rows with a sequential value per tournament
update tournament_players tp
set seat_order = sub.rn
from (
  select id, row_number() over (partition by tournament_id order by id) as rn
  from tournament_players
) sub
where tp.id = sub.id;
