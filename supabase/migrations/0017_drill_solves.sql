-- 3x3 and 3x3 OH drill solves from the Trainer tab: Cross, F2L, Cross + F2L, PLL, OLL + PLL.
--
-- Their own table, for the same reason as smart_solves (0016): a 1.5 s cross is not a 3x3 solve,
-- and must never reach personal bests, badges, goals or Analytics. A separate table makes that
-- structural rather than a filter every query has to remember.
--
-- Rows are written with an upsert on (cuber_id, idempotency_key), from the offline outbox. The
-- key is minted on the device the moment a solve is timed, so the same solve can be edited (or
-- deleted) before it has ever reached the server, and the newest version simply overwrites.

create table drill_solves (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users(id) on delete cascade,
  cuber_id        uuid not null references cubers(id) on delete cascade,
  event_id        text not null references events(id) check (event_id in ('333', '333oh')),
  drill           text not null check (drill in ('cross', 'f2l', 'xf2l', 'pll', 'll')),
  time_cs         int not null check (time_cs > 0),
  penalty         text not null default 'none' check (penalty in ('none', 'plus2', 'dnf')),
  -- Per-drill extras: moves, planned, pauses, mistake, pllOrder. See DrillDetails in
  -- lib/trainer/drills.ts.
  details         jsonb not null default '{}'::jsonb,
  -- The local calendar day the solve belongs to: a session is one drill on one day, and the
  -- session editor can move a session to another date.
  session_date    date not null,
  idempotency_key uuid not null,
  solved_at       timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (cuber_id, idempotency_key)
);

create index drill_solves_recent_idx on drill_solves (cuber_id, event_id, drill, solved_at desc);
create index drill_solves_owner_idx on drill_solves (owner_id);

alter table drill_solves enable row level security;
drop policy if exists "owner_all" on drill_solves;
create policy "owner_all" on drill_solves
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
