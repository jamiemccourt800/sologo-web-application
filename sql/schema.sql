-- SoloGo database schema (Supabase / PostgreSQL)
-- Run once in the Supabase SQL Editor.
-- Security is enforced here (constraints + Row Level Security), not in the browser.

-- ---------- Tables ----------

create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null constraint trips_name_length check (char_length(name) between 1 and 80),
  notes       text constraint trips_notes_length check (char_length(notes) <= 1000),
  trip_date   date, -- optional; used for the weather forecast (added 20 Nov, see below)
  created_at  timestamptz not null default now()
);
-- Already-created databases (20 Nov 2026 enhancement): run once in the SQL Editor
-- alter table public.trips add column trip_date date;

create table public.activities (
  id             uuid primary key default gen_random_uuid(),
  trip_id        uuid not null references public.trips (id) on delete cascade,
  title          text not null constraint activities_title_length check (char_length(title) between 1 and 120),
  duration_mins  integer not null constraint activities_duration_range check (duration_mins between 1 and 1440),
  cost_eur       numeric(8,2) not null default 0 constraint activities_cost_not_negative check (cost_eur >= 0),
  energy         smallint not null constraint activities_energy_range check (energy between 1 and 3), -- 1 low, 2 medium, 3 high
  booking_status text not null default 'not_booked' constraint activities_booking_status_valid check (booking_status in ('not_booked', 'booked')),
  address        text constraint activities_address_length check (char_length(address) <= 200),
  place_id       text, -- not stored yet (pending Google terms review, see CA1)
  source_url     text constraint activities_source_url_http check (source_url ~* '^https?://'), -- set when saved from an RSS idea
  created_at     timestamptz not null default now()
);

create index trips_owner_id_idx on public.trips (owner_id);
create index activities_trip_id_idx on public.activities (trip_id);

-- ---------- Row Level Security ----------

alter table public.trips enable row level security;
alter table public.activities enable row level security;

-- trips: only the owner can see or change their trips
create policy "trips_select_own" on public.trips
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "trips_insert_own" on public.trips
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "trips_update_own" on public.trips
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "trips_delete_own" on public.trips
  for delete to authenticated using (owner_id = (select auth.uid()));

-- activities: only allowed when the activity's trip belongs to the signed-in user
-- (the with check on update also stops moving an activity into someone else's trip)
create policy "activities_select_own" on public.activities
  for select to authenticated using (
    exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
create policy "activities_insert_own" on public.activities
  for insert to authenticated with check (
    exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
create policy "activities_update_own" on public.activities
  for update to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
create policy "activities_delete_own" on public.activities
  for delete to authenticated using (
    exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
