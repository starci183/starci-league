alter table players add column card_back text not null default 'c'
  check (card_back in ('a','b','c','d','e','f','g','h','i','j'));
