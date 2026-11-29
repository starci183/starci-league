-- Players and their decks. A player owns many decks; a deck is a named list of card ids kept as jsonb, so the
-- coming "10 starter decks per player" feature can seed them without a schema change.
create table players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table decks (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players (id) on delete cascade,
  name text not null,
  cards jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index decks_player_id_idx on decks (player_id);
