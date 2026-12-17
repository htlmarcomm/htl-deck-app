-- User activity: who signed in and what they changed. Read by Creators only (User activity screen).
create table if not exists activity (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  user_id   uuid references users (id) on delete set null,
  username  text,                 -- kept even if the account is later removed / for failed sign-ins
  action    text not null,        -- signin, signin_failed, signout, deck_create, deck_edit, deck_rename, ...
  target    text,                 -- what it happened to (deck name, user, project ...)
  target_id text,
  detail    jsonb not null default '{}'::jsonb,
  ip        text
);
create index if not exists activity_at_idx on activity (at desc);
create index if not exists activity_user_idx on activity (user_id, at desc);
