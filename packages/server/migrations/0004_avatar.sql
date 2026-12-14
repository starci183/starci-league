alter table players add column avatar text not null default 'sangrath'
  check (avatar in ('sangrath','lirien','pyrra','sylvaren','orrund')
    or (avatar like 'data:image/jpeg;base64,%' and octet_length(avatar) <= 131072));
