-- Guest players (online play, 2026-11-30): no password, the client keeps a random token and the server keys the player
-- by its sha256 (hex). Existing rows keep a null hash; a unique index still allows many nulls.
alter table players add column token_hash text;
create unique index players_token_hash_key on players (token_hash);

-- A starter deck remembers which of the 10 it was seeded from (null for a deck the player builds later).
alter table decks add column starter_id text;
