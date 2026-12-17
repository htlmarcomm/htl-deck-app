-- One shared, current version of each master slide. When a Creator edits a
-- slide in any deck, the edited slide lands here; every deck (and share link)
-- that has the same slide shows this version from then on.
create sequence if not exists shared_slides_rev_seq;
create table if not exists shared_slides (
  key        text primary key,
  html       text not null,
  rev        bigint not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references users (id) on delete set null
);
