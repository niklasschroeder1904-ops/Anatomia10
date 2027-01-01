-- Anatomin online: accounts, the learning progress of each account (sync between devices), friends and their
-- leaderboard. Applied to the Supabase project through the Management API. Every table has row level security:
-- an account reads and changes only its own rows; friends and the leaderboard go through the functions below.

-- a number from a JSON text, or 0 when it is none (the progress comes from the app; a broken value must not break
-- the leaderboard of the whole group)
create or replace function public.num(t text) returns bigint
language sql immutable set search_path = '' as $$
  select case when t ~ '^-?[0-9]{1,12}(\.[0-9]+)?$' then greatest(0, least(1000000000, floor(t::numeric)))::bigint else 0 end;
$$;

-- profiles: the nickname friends see and the code to be added as a friend
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 24),
  friend_code text not null unique check (friend_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

-- progress: the app's whole saved state of the account, with a revision for the sync (each write adds one)
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rev integer not null default 0,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 3000000),
  device text check (device is null or char_length(device) <= 60),
  updated_at timestamptz not null default now()
);

-- friends: stored both ways (adding someone makes both friends of each other)
create table if not exists public.friends (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.friends enable row level security;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "own profile name" on public.profiles;
drop policy if exists "own progress read" on public.progress;
drop policy if exists "own progress insert" on public.progress;
drop policy if exists "own progress update" on public.progress;
drop policy if exists "own friends" on public.friends;
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile name" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own progress read" on public.progress for select to authenticated using (user_id = (select auth.uid()));
create policy "own progress insert" on public.progress for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own progress update" on public.progress for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own friends" on public.friends for select to authenticated using (user_id = (select auth.uid()));

-- what the app's API may do with the tables (new tables are not exposed on their own)
revoke all on public.profiles, public.progress, public.friends from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, insert, update on public.progress to authenticated;
grant select on public.friends to authenticated;

-- each write of the progress: the next revision and the time (the app writes "where rev = the one it knows", so a
-- write from another device in between is noticed and merged first)
create or replace function public.progress_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.rev := 1; else new.rev := old.rev + 1; new.user_id := old.user_id; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists progress_stamp on public.progress;
create trigger progress_stamp before insert or update on public.progress
  for each row execute function public.progress_stamp();

-- a friend code: 8 letters and digits without the look-alikes 0/O and 1/I
create or replace function public.new_friend_code() returns text
language plpgsql set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea; c text;
begin
  loop
    b := extensions.gen_random_bytes(8); c := '';
    for i in 0..7 loop c := c || substr(abc, 1 + get_byte(b, i) % 32, 1); end loop;
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end $$;

-- a new account gets its profile: the nickname given at sign-up, else the first name of a Google/Apple account
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  v := btrim(coalesce(new.raw_user_meta_data ->> 'nickname',
                      split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1)));
  if char_length(v) < 2 then v := 'Anatomie-Fan'; end if;
  insert into public.profiles (id, name, friend_code) values (new.id, left(v, 24), public.new_friend_code());
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- add a friend by their code (both become friends of each other)
create or replace function public.add_friend(code text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); f record;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  select id, name into f from public.profiles
   where friend_code = upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  if f.id is null then return json_build_object('ok', false, 'error', 'unknown'); end if;
  if f.id = me then return json_build_object('ok', false, 'error', 'self'); end if;
  if (select count(*) from public.friends where user_id = me) >= 200 then return json_build_object('ok', false, 'error', 'full'); end if;
  insert into public.friends (user_id, friend_id) values (me, f.id), (f.id, me) on conflict do nothing;
  return json_build_object('ok', true, 'id', f.id, 'name', f.name);
end $$;

-- remove a friend (both ways)
create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends
   where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid());
$$;

-- the leaderboard of me and my friends: XP in all, XP of this week (from the days in the progress, the caller's
-- Monday to today) and the streak (only while it runs: last day today or yesterday)
-- (dropped first: section 5 gives it a column more, and with that one there this file could not be run a second time)
drop function if exists public.leaderboard(date, date);
create or replace function public.leaderboard(week_start date, today date)
returns table (id uuid, name text, me boolean, xp bigint, week_xp bigint, streak bigint)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id where auth.uid() is not null
    union
    select f.friend_id from public.friends f where f.user_id = auth.uid()
  )
  select p.id, pr.name, p.id = auth.uid(),
         public.num(g.data ->> 'xp'),
         coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(g.data -> 'log') = 'object' then g.data -> 'log' else '{}'::jsonb end) l
                    where l.key >= to_char(week_start, 'YYYY-MM-DD') and l.key <= to_char(today, 'YYYY-MM-DD')), 0)::bigint
       + coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(g.data -> 'xlog') = 'object' then g.data -> 'xlog' else '{}'::jsonb end) l
                    where l.key >= to_char(week_start, 'YYYY-MM-DD') and l.key <= to_char(today, 'YYYY-MM-DD')), 0)::bigint,
         case when coalesce(g.data ->> 'lastDay', '') >= to_char(today - 1, 'YYYY-MM-DD') then public.num(g.data ->> 'streak') else 0 end
    from people p
    join public.profiles pr on pr.id = p.id
    left join public.progress g on g.user_id = p.id;
$$;

-- delete my account with everything in it (profile, progress, friends go with it)
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- who may call which function through the API
revoke execute on function public.num(text), public.progress_stamp(), public.new_friend_code(), public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.add_friend(text), public.remove_friend(uuid), public.leaderboard(date, date), public.delete_account() from public, anon;
grant execute on function public.add_friend(text), public.remove_friend(uuid), public.leaderboard(date, date), public.delete_account() to authenticated;

-- ---- 2. the global leaderboard: everyone who shows their nickname, by XP in all or this week ----

-- shown in the global leaderboard (each account can switch it off)
alter table public.profiles add column if not exists public boolean not null default true;
grant update (name, public) on public.profiles to authenticated;

-- the numbers of each account for the leaderboard, worked out from its progress at each write
create table if not exists public.stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  xp bigint not null default 0,
  week_start date,
  week_xp bigint not null default 0,
  streak bigint not null default 0,
  last_day text,
  updated_at timestamptz not null default now()
);
alter table public.stats enable row level security;
revoke all on public.stats from anon, authenticated;
create index if not exists stats_xp on public.stats (xp desc);
create index if not exists stats_week on public.stats (week_start, week_xp desc);

-- today in German time: the global leaderboard's weeks run from Monday
create or replace function public.berlin_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

-- an account's numbers from its progress: XP in all, XP of this week (log and xlog), the streak with its last day;
-- values nobody reaches by learning count as nothing
create or replace function public.stats_put(uid uuid, d jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws date := date_trunc('week', public.berlin_today())::date;
  a text := to_char(ws, 'YYYY-MM-DD'); z text := to_char(ws + 6, 'YYYY-MM-DD');
  x bigint := public.num(d ->> 'xp'); w bigint;
begin
  w := coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(d -> 'log') = 'object' then d -> 'log' else '{}'::jsonb end) l where l.key between a and z), 0)
     + coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(d -> 'xlog') = 'object' then d -> 'xlog' else '{}'::jsonb end) l where l.key between a and z), 0);
  if x > 10000000 then x := 0; end if;
  if w > 100000 then w := 0; end if;
  insert into public.stats (user_id, xp, week_start, week_xp, streak, last_day, updated_at)
  values (uid, x, ws, w, public.num(d ->> 'streak'), left(coalesce(d ->> 'lastDay', ''), 10), now())
  on conflict (user_id) do update set xp = excluded.xp, week_start = excluded.week_start, week_xp = excluded.week_xp,
    streak = excluded.streak, last_day = excluded.last_day, updated_at = now();
end $$;
create or replace function public.progress_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.stats_put(new.user_id, new.data);
  return new;
end $$;
drop trigger if exists progress_stats on public.progress;
create trigger progress_stats after insert or update on public.progress
  for each row execute function public.progress_stats();
-- the accounts that have progress already
select public.stats_put(user_id, data) from public.progress;

-- the global leaderboard (period 'week' or 'all'): how many are on it, my place, the first lim (up to 100).
-- On it: everyone shown with XP above 0; I always see my own place, also when I am not shown to others.
create or replace function public.global_board(period text, lim integer default 50) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
  ),
  shown as (select * from v where val > 0 and (public or user_id = auth.uid())),
  ranked as (select user_id, name, val, streak, rank() over (order by val desc) rk from shown)
  select json_build_object(
    'total', (select count(*) from shown),
    'me', (select json_build_object('rank', rk, 'value', val, 'streak', streak) from ranked where user_id = auth.uid()),
    'top', coalesce((select json_agg(json_build_object('rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from ranked order by rk, name limit greatest(1, least(coalesce(lim, 50), 100))) t), '[]'::json))
  where auth.uid() is not null;
$$;

revoke execute on function public.berlin_today(), public.stats_put(uuid, jsonb), public.progress_stats() from public, anon, authenticated;
revoke execute on function public.global_board(text, integer) from public, anon;
grant execute on function public.global_board(text, integer) to authenticated;

-- ---- 3. groups: everyone says which group they belong to; the groups are compared by the XP per person ----

alter table public.profiles add column if not exists grp text
  check (grp is null or grp in ('medstud', 'doctor', 'dental', 'nursing', 'physio', 'ems', 'health', 'self'));
grant update (name, public, grp) on public.profiles to authenticated;

-- a new account: also its group, when the app sends a known one
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; g text := new.raw_user_meta_data ->> 'grp';
begin
  v := btrim(coalesce(new.raw_user_meta_data ->> 'nickname',
                      split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1)));
  if char_length(v) < 2 then v := 'Anatomie-Fan'; end if;
  if g is null or g not in ('medstud', 'doctor', 'dental', 'nursing', 'physio', 'ems', 'health', 'self') then g := null; end if;
  insert into public.profiles (id, name, friend_code, grp) values (new.id, left(v, 24), public.new_friend_code(), g);
  return new;
end $$;

-- the groups compared (period 'week' or 'all'): per group the people who learnt (shown accounts with XP above 0),
-- their XP together and the XP per person; the groups in order of XP per person (then together). Also my group, my
-- place in it and the first 10 of it (shown accounts and me).
create or replace function public.group_board(period text) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public, p.grp,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
     where p.grp is not null
  ),
  mine as (select grp from public.profiles where id = auth.uid()),
  g as (select grp, count(*) n, sum(val) total, round(avg(val))::bigint per from v where val > 0 and public group by grp),
  gr as (select grp, n, total, per, rank() over (order by per desc, total desc) rk from g),
  mem as (select user_id, name, val, streak, rank() over (order by val desc) rk from v
           where grp = (select grp from mine) and val > 0 and (public or user_id = auth.uid()))
  select json_build_object(
    'mine', (select grp from mine),
    'groups', coalesce((select json_agg(json_build_object('grp', grp, 'n', n, 'total', total, 'per', per, 'rank', rk) order by rk, grp) from gr), '[]'::json),
    'me', (select json_build_object('rank', rk, 'value', val) from mem where user_id = auth.uid()),
    'size', (select count(*) from mem),
    'top', coalesce((select json_agg(json_build_object('rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from mem order by rk, name limit 10) t), '[]'::json))
  where auth.uid() is not null;
$$;
revoke execute on function public.group_board(text) from public, anon;
grant execute on function public.group_board(text) to authenticated;

-- ---- 4. reports: something wrong in a lesson, a question or elsewhere, sent from the app ----
-- Written only by the function "report" (with the service key); nobody reads them through the app's API.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references auth.users (id) on delete set null,
  ip_hash text,
  kind text check (kind is null or char_length(kind) <= 40),
  lesson_id text check (lesson_id is null or char_length(lesson_id) <= 120),
  lesson_title text check (lesson_title is null or char_length(lesson_title) <= 300),
  reason text check (reason is null or char_length(reason) <= 60),
  message text not null check (char_length(message) between 3 and 2000),
  ctx jsonb check (ctx is null or pg_column_size(ctx) < 20000),
  lang text check (lang is null or char_length(lang) <= 8),
  emailed_at timestamptz,
  done boolean not null default false
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
create index if not exists reports_ip on public.reports (ip_hash, created_at);
create index if not exists reports_unsent on public.reports (created_at) where emailed_at is null;

-- ---- 5. avatars: each account's avatar (looks and clothes from its progress), shown in the leaderboards ----

alter table public.stats add column if not exists look jsonb;

-- the avatar in a progress (avSkin, avTop, ...): only the known parts, each a short name of lower-case letters, digits
-- and dashes (the app draws what it knows and the default for the rest)
create or replace function public.avatar_of(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k.slot, d ->> k.field), '{}'::jsonb)
    from (values ('skin', 'avSkin'), ('eyes', 'avEyes'), ('hair', 'avHair'), ('hairColor', 'avHairColor'), ('beard', 'avBeard'),
                 ('top', 'avTop'), ('bottom', 'avBottom'), ('shoes', 'avShoes'), ('head', 'avHead'), ('face', 'avFace'),
                 ('neck', 'avNeck'), ('hand', 'avHand')) k (slot, field)
   where jsonb_typeof(d -> k.field) = 'string' and (d ->> k.field) ~ '^[a-z0-9-]{1,24}$';
$$;

-- an account's numbers from its progress, now with its avatar
create or replace function public.stats_put(uid uuid, d jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws date := date_trunc('week', public.berlin_today())::date;
  a text := to_char(ws, 'YYYY-MM-DD'); z text := to_char(ws + 6, 'YYYY-MM-DD');
  x bigint := public.num(d ->> 'xp'); w bigint;
begin
  w := coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(d -> 'log') = 'object' then d -> 'log' else '{}'::jsonb end) l where l.key between a and z), 0)
     + coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(d -> 'xlog') = 'object' then d -> 'xlog' else '{}'::jsonb end) l where l.key between a and z), 0);
  if x > 10000000 then x := 0; end if;
  if w > 100000 then w := 0; end if;
  insert into public.stats (user_id, xp, week_start, week_xp, streak, last_day, look, updated_at)
  values (uid, x, ws, w, public.num(d ->> 'streak'), left(coalesce(d ->> 'lastDay', ''), 10), public.avatar_of(d), now())
  on conflict (user_id) do update set xp = excluded.xp, week_start = excluded.week_start, week_xp = excluded.week_xp,
    streak = excluded.streak, last_day = excluded.last_day, look = excluded.look, updated_at = now();
end $$;

-- the leaderboard of me and my friends, with everyone's avatar (a new column: the function is made anew)
drop function if exists public.leaderboard(date, date);
create function public.leaderboard(week_start date, today date)
returns table (id uuid, name text, me boolean, xp bigint, week_xp bigint, streak bigint, look jsonb)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id where auth.uid() is not null
    union
    select f.friend_id from public.friends f where f.user_id = auth.uid()
  )
  select p.id, pr.name, p.id = auth.uid(),
         public.num(g.data ->> 'xp'),
         coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(g.data -> 'log') = 'object' then g.data -> 'log' else '{}'::jsonb end) l
                    where l.key >= to_char(week_start, 'YYYY-MM-DD') and l.key <= to_char(today, 'YYYY-MM-DD')), 0)::bigint
       + coalesce((select sum(public.num(l.value)) from jsonb_each_text(case when jsonb_typeof(g.data -> 'xlog') = 'object' then g.data -> 'xlog' else '{}'::jsonb end) l
                    where l.key >= to_char(week_start, 'YYYY-MM-DD') and l.key <= to_char(today, 'YYYY-MM-DD')), 0)::bigint,
         case when coalesce(g.data ->> 'lastDay', '') >= to_char(today - 1, 'YYYY-MM-DD') then public.num(g.data ->> 'streak') else 0 end,
         case when g.data is null then '{}'::jsonb else public.avatar_of(g.data) end
    from people p
    join public.profiles pr on pr.id = p.id
    left join public.progress g on g.user_id = p.id;
$$;

-- the global leaderboard, with the avatars of the first ones
create or replace function public.global_board(period text, lim integer default 50) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public, s.look,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
  ),
  shown as (select * from v where val > 0 and (public or user_id = auth.uid())),
  ranked as (select user_id, name, val, streak, look, rank() over (order by val desc) rk from shown)
  select json_build_object(
    'total', (select count(*) from shown),
    'me', (select json_build_object('rank', rk, 'value', val, 'streak', streak) from ranked where user_id = auth.uid()),
    'top', coalesce((select json_agg(json_build_object('rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'look', coalesce(t.look, '{}'::jsonb), 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from ranked order by rk, name limit greatest(1, least(coalesce(lim, 50), 100))) t), '[]'::json))
  where auth.uid() is not null;
$$;

-- the groups compared, with the avatars of the first ones of my group
create or replace function public.group_board(period text) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public, p.grp, s.look,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
     where p.grp is not null
  ),
  mine as (select grp from public.profiles where id = auth.uid()),
  g as (select grp, count(*) n, sum(val) total, round(avg(val))::bigint per from v where val > 0 and public group by grp),
  gr as (select grp, n, total, per, rank() over (order by per desc, total desc) rk from g),
  mem as (select user_id, name, val, streak, look, rank() over (order by val desc) rk from v
           where grp = (select grp from mine) and val > 0 and (public or user_id = auth.uid()))
  select json_build_object(
    'mine', (select grp from mine),
    'groups', coalesce((select json_agg(json_build_object('grp', grp, 'n', n, 'total', total, 'per', per, 'rank', rk) order by rk, grp) from gr), '[]'::json),
    'me', (select json_build_object('rank', rk, 'value', val) from mem where user_id = auth.uid()),
    'size', (select count(*) from mem),
    'top', coalesce((select json_agg(json_build_object('rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'look', coalesce(t.look, '{}'::jsonb), 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from mem order by rk, name limit 10) t), '[]'::json))
  where auth.uid() is not null;
$$;

revoke execute on function public.avatar_of(jsonb), public.stats_put(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.leaderboard(date, date), public.global_board(text, integer), public.group_board(text) from public, anon;
grant execute on function public.leaderboard(date, date), public.global_board(text, integer), public.group_board(text) to authenticated;

-- the avatars of the accounts that have progress already
select public.stats_put(user_id, data) from public.progress;

-- ---- 6. avatars: the figure (male or female) is part of the avatar too ----
create or replace function public.avatar_of(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k.slot, d ->> k.field), '{}'::jsonb)
    from (values ('skin', 'avSkin'), ('eyes', 'avEyes'), ('hair', 'avHair'), ('hairColor', 'avHairColor'), ('beard', 'avBeard'),
                 ('top', 'avTop'), ('bottom', 'avBottom'), ('shoes', 'avShoes'), ('head', 'avHead'), ('face', 'avFace'),
                 ('neck', 'avNeck'), ('hand', 'avHand'), ('body', 'avBody')) k (slot, field)
   where jsonb_typeof(d -> k.field) = 'string' and (d ->> k.field) ~ '^[a-z0-9-]{1,24}$';
$$;
revoke execute on function public.avatar_of(jsonb) from public, anon, authenticated;

-- the avatars of the accounts that have progress already
select public.stats_put(user_id, data) from public.progress;

-- ---- 7. names: no insults, slurs, obscene or Nazi words as nicknames, in all the app's languages ----
-- The same check as in the app (nameBad): letters with marks as plain letters, digits as letters (4 for a, 0 for o …),
-- everything but letters taken out; the words inside any name, some short ones only as a word of their own
create or replace function public.name_bad(n text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare s text; c text; t text;
begin
  n := coalesce(n, '');
  if regexp_replace(n, '[^0-9]', '', 'g') like '%1488%' then return true; end if;
  if exists (select 1 from regexp_split_to_table(lower(n), '[^[:alpha:]]+') x where x in ('coño', 'bög')) then return true; end if;
  s := lower(regexp_replace(n, '([[:lower:]])([[:upper:]])', '\1 \2', 'g'));
  s := replace(s, 'ß', 'ss'); s := replace(s, 'æ', 'ae'); s := replace(s, 'œ', 'oe'); s := replace(s, 'þ', 'th'); s := replace(s, 'ð', 'd'); 
  s := translate(s, 'àáâãäåāăąçćčďèéêëēėęěìíîïīįłñńňòóôõöøōőřśšşťţùúûüūůűýÿžźż', 'aaaaaaaaacccdeeeeeeeeiiiiiilnnnoooooooorsssttuuuuuuuyyzzz');
  s := translate(s, '013457@$!', 'oieastasi');
  c := regexp_replace(s, '[^a-z]', '', 'g');
  if c ~ 'a+r+s+c+h+l+o+c+h+|a+r+s+c+h+g+e+i+g+e+|a+r+s+c+h+k+r+i+e+c+h+e+r+|a+r+s+c+h+f+i+c+k+e+r+|a+r+s+c+h+g+e+s+i+c+h+t+|w+i+c+h+s+e+r+|w+i+x+e+r+|w+i+c+h+s+e+n+|h+u+r+e+n+s+o+h+n+|h+u+r+e+n+k+i+n+d+|h+u+r+e+n+b+o+c+k+|f+o+t+z+e+|v+o+t+z+e+|s+c+h+l+a+m+p+e+|m+i+s+s+g+e+b+u+r+t+|m+i+s+t+g+e+b+u+r+t+|b+e+h+i+n+d+e+r+t+|s+c+h+w+u+c+h+t+e+l+|k+a+n+a+k+e+|k+a+n+a+c+k+e+|n+e+g+e+r+|n+i+g+g+e+r+|n+i+g+g+a+|n+i+g+g+a+h+|n+i+g+g+u+h+|d+r+e+c+k+s+a+u+|d+r+e+c+k+s+a+c+k+|d+r+e+c+k+s+t+u+c+k+|s+c+h+e+i+s+s+e+|s+c+h+e+i+s+s+|k+a+c+k+b+r+a+t+z+e+|k+a+c+k+e+|p+i+s+s+e+r+|v+o+l+l+i+d+i+o+t+|i+d+i+o+t+|t+r+o+t+t+e+l+|b+a+s+t+a+r+d+|n+u+t+t+e+|f+l+i+t+t+c+h+e+n+|p+i+m+m+e+l+|s+c+h+w+a+n+z+l+u+t+s+c+h+|s+c+h+w+a+n+z+g+e+s+i+c+h+t+|t+i+t+t+e+n+|f+i+c+k+e+n+|f+i+c+k+e+r+|f+i+c+k+t+|f+i+c+k+d+i+c+h+|f+i+c+k+f+r+e+s+s+e+|g+e+f+i+c+k+t+|h+a+c+k+f+r+e+s+s+e+|h+a+l+t+d+i+e+f+r+e+s+s+e+|d+u+m+m+k+o+p+f+|b+l+o+d+m+a+n+n+|v+o+l+l+p+f+o+s+t+e+n+|s+p+a+c+k+o+|s+p+a+c+k+e+n+|m+o+n+g+o+l+o+i+d+|k+r+u+p+p+e+l+|z+i+g+e+u+n+e+r+|j+u+d+e+n+s+a+u+|p+a+d+o+p+h+i+l+|k+i+n+d+e+r+s+c+h+a+n+d+e+r+|v+e+r+g+e+w+a+l+t+i+g+|f+e+t+t+s+a+c+k+|n+e+o+n+a+z+i+|h+i+t+l+e+r+|s+i+e+g+h+e+i+l+|g+o+e+b+b+e+l+s+|h+i+m+m+l+e+r+|n+s+d+a+p+|h+a+k+e+n+k+r+e+u+z+|w+h+i+t+e+p+o+w+e+r+|f+u+c+k+|f+v+c+k+|p+h+u+c+k+|s+h+i+t+|b+i+t+c+h+|b+i+a+t+c+h+|c+u+n+t+|a+s+s+h+o+l+e+|a+r+s+e+h+o+l+e+|d+i+c+k+h+e+a+d+|c+o+c+k+s+u+c+k+e+r+|p+u+s+s+y+|w+h+o+r+e+|s+l+u+t+|r+e+t+a+r+d+|f+a+g+g+o+t+|w+e+t+b+a+c+k+|w+a+n+k+e+r+|t+w+a+t+|c+u+m+s+h+o+t+|p+o+r+n+|p+e+d+o+p+h+i+l+|p+a+e+d+o+p+h+i+l+|d+u+m+b+a+s+s+|j+a+c+k+a+s+s+|d+o+u+c+h+e+b+a+g+|k+i+l+l+y+o+u+r+s+e+l+f+|b+l+o+w+j+o+b+|h+a+n+d+j+o+b+|d+i+l+d+o+|j+e+r+k+o+f+f+|t+i+t+t+i+e+s+|s+k+a+n+k+|h+i+j+o+d+e+p+u+t+a+|h+i+j+u+e+p+u+t+a+|h+i+j+a+p+u+t+a+|m+a+l+p+a+r+i+d+o+|m+a+l+p+a+r+i+d+a+|c+a+b+r+o+n+|p+e+n+d+e+j+o+|p+e+n+d+e+j+a+|g+i+l+i+p+o+l+l+a+|j+o+d+e+t+e+|m+i+e+r+d+a+|c+u+l+e+r+o+|m+a+r+i+c+o+n+|m+a+m+a+d+a+|i+m+b+e+c+i+l+|e+s+t+u+p+i+d+o+|e+s+t+u+p+i+d+a+|s+u+b+n+o+r+m+a+l+|r+e+t+r+a+s+a+d+o+|f+o+l+l+a+r+|c+h+i+n+g+a+d+a+|c+h+i+n+g+a+r+|m+o+n+g+o+l+o+|m+o+g+o+l+i+c+o+|b+o+l+u+d+o+|p+e+l+o+t+u+d+o+|c+o+n+c+h+e+t+u+m+a+r+e+|c+o+n+c+h+a+t+u+m+a+d+r+e+|p+u+t+a+m+a+d+r+e+|f+i+t+t+a+|f+i+t+t+k+a+r+r+i+n+g+|k+u+k+h+u+v+u+d+|k+u+k+s+u+g+|h+o+r+u+n+g+e+|j+a+v+l+a+|e+f+t+e+r+b+l+i+v+e+n+|s+v+a+r+t+s+k+a+l+l+e+|k+n+u+l+l+a+|r+u+n+k+a+|d+u+m+s+k+a+l+l+e+|s+k+i+t+s+t+o+v+e+l+|s+k+i+t+u+n+g+e+|p+i+k+k+h+o+d+e+|h+e+s+t+k+u+k+|d+r+i+t+t+s+e+k+k+|r+a+s+s+h+o+l+|k+n+u+l+l+e+' or c ~ '^(?:s+p+a+s+t+|s+p+a+s+t+i+|m+o+n+g+o+|h+o+n+k+|d+e+p+p+|p+e+n+n+e+r+|o+p+f+e+r+|h+u+r+e+|m+u+s+c+h+i+|s+c+h+w+a+n+z+|f+i+c+k+|f+r+e+s+s+e+|s+a+u+|n+a+z+i+|n+a+z+i+s+|p+a+d+o+|p+i+s+s+|a+r+s+c+h+|a+r+s+e+|d+i+c+k+|c+o+c+k+|f+a+g+|f+a+g+s+|d+y+k+e+|t+r+a+n+n+y+|c+h+i+n+k+|g+o+o+k+|k+i+k+e+|s+p+i+c+|p+a+k+i+|p+r+i+c+k+|r+a+p+e+|r+a+p+i+s+t+|s+e+x+|p+e+d+o+|p+a+e+d+o+|k+k+k+|d+o+u+c+h+e+|m+o+r+o+n+|k+y+s+|f+u+k+|f+c+k+|p+h+u+k+|t+i+t+s+|b+o+o+b+s+|b+o+o+b+i+e+s+|h+o+r+n+y+|m+i+l+f+|a+n+a+l+|p+e+n+i+s+|v+a+g+i+n+a+|p+u+t+a+|p+u+t+o+|p+u+t+a+s+|p+u+t+o+s+|p+u+t+i+t+a+|h+d+p+|j+o+d+e+r+|p+o+l+l+a+|v+e+r+g+a+|p+i+n+c+h+e+|c+u+l+o+|z+o+r+r+a+|m+a+r+i+c+a+|m+a+m+o+n+|t+o+n+t+o+|t+o+n+t+a+|c+h+i+n+g+a+|s+u+d+a+c+a+|p+a+n+o+c+h+a+|t+a+r+a+d+o+|w+e+o+n+|h+u+e+v+o+n+|c+a+r+a+j+o+|c+o+j+o+n+e+s+|k+u+k+|j+a+v+e+l+|b+l+a+t+t+e+|k+n+u+l+l+|s+l+y+n+a+|s+u+b+b+a+|k+a+r+r+i+n+g+|s+k+i+t+|f+i+t+t+e+|p+i+k+k+|h+o+r+e+|f+a+e+n+|d+r+i+t+t+|h+o+m+s+e+|s+o+p+e+r+|k+o+d+d+|s+v+a+r+t+i+n+g+|p+a+k+k+i+s+)$' then return true; end if;
  foreach t in array regexp_split_to_array(btrim(regexp_replace(s, '[^a-z]+', ' ', 'g')), ' ') loop
    if t <> '' and t ~ '^(?:s+p+a+s+t+|s+p+a+s+t+i+|m+o+n+g+o+|h+o+n+k+|d+e+p+p+|p+e+n+n+e+r+|o+p+f+e+r+|h+u+r+e+|m+u+s+c+h+i+|s+c+h+w+a+n+z+|f+i+c+k+|f+r+e+s+s+e+|s+a+u+|n+a+z+i+|n+a+z+i+s+|p+a+d+o+|p+i+s+s+|a+r+s+c+h+|a+r+s+e+|d+i+c+k+|c+o+c+k+|f+a+g+|f+a+g+s+|d+y+k+e+|t+r+a+n+n+y+|c+h+i+n+k+|g+o+o+k+|k+i+k+e+|s+p+i+c+|p+a+k+i+|p+r+i+c+k+|r+a+p+e+|r+a+p+i+s+t+|s+e+x+|p+e+d+o+|p+a+e+d+o+|k+k+k+|d+o+u+c+h+e+|m+o+r+o+n+|k+y+s+|f+u+k+|f+c+k+|p+h+u+k+|t+i+t+s+|b+o+o+b+s+|b+o+o+b+i+e+s+|h+o+r+n+y+|m+i+l+f+|a+n+a+l+|p+e+n+i+s+|v+a+g+i+n+a+|p+u+t+a+|p+u+t+o+|p+u+t+a+s+|p+u+t+o+s+|p+u+t+i+t+a+|h+d+p+|j+o+d+e+r+|p+o+l+l+a+|v+e+r+g+a+|p+i+n+c+h+e+|c+u+l+o+|z+o+r+r+a+|m+a+r+i+c+a+|m+a+m+o+n+|t+o+n+t+o+|t+o+n+t+a+|c+h+i+n+g+a+|s+u+d+a+c+a+|p+a+n+o+c+h+a+|t+a+r+a+d+o+|w+e+o+n+|h+u+e+v+o+n+|c+a+r+a+j+o+|c+o+j+o+n+e+s+|k+u+k+|j+a+v+e+l+|b+l+a+t+t+e+|k+n+u+l+l+|s+l+y+n+a+|s+u+b+b+a+|k+a+r+r+i+n+g+|s+k+i+t+|f+i+t+t+e+|p+i+k+k+|h+o+r+e+|f+a+e+n+|d+r+i+t+t+|h+o+m+s+e+|s+o+p+e+r+|k+o+d+d+|s+v+a+r+t+i+n+g+|p+a+k+k+i+s+)$' then return true; end if;
  end loop;
  return false;
end $$;

-- a name that is not allowed is not saved (the app shows why); at sign-up it becomes the default name
create or replace function public.profile_name_ok() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.name_bad(new.name) then
    raise exception 'name_not_allowed' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists profile_name_ok on public.profiles;
create trigger profile_name_ok before insert or update of name on public.profiles
  for each row execute function public.profile_name_ok();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; g text := new.raw_user_meta_data ->> 'grp';
begin
  v := btrim(coalesce(new.raw_user_meta_data ->> 'nickname',
                      split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1)));
  if char_length(v) < 2 or public.name_bad(v) then v := 'Anatomie-Fan'; end if;
  if g is null or g not in ('medstud', 'doctor', 'dental', 'nursing', 'physio', 'ems', 'health', 'self') then g := null; end if;
  insert into public.profiles (id, name, friend_code, grp) values (new.id, left(v, 24), public.new_friend_code(), g);
  return new;
end $$;
revoke execute on function public.name_bad(text), public.profile_name_ok(), public.handle_new_user() from public, anon, authenticated;

-- names already given that are not allowed become the default name
update public.profiles set name = 'Anatomie-Fan' where public.name_bad(name);

-- ---- 8. avatars: the pose (standing, waving, thumbs up, hands on the hips) is part of the avatar too ----
create or replace function public.avatar_of(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k.slot, d ->> k.field), '{}'::jsonb)
    from (values ('skin', 'avSkin'), ('eyes', 'avEyes'), ('hair', 'avHair'), ('hairColor', 'avHairColor'), ('beard', 'avBeard'),
                 ('top', 'avTop'), ('bottom', 'avBottom'), ('shoes', 'avShoes'), ('head', 'avHead'), ('face', 'avFace'),
                 ('neck', 'avNeck'), ('hand', 'avHand'), ('body', 'avBody'), ('pose', 'avPose')) k (slot, field)
   where jsonb_typeof(d -> k.field) = 'string' and (d ->> k.field) ~ '^[a-z0-9-]{1,24}$';
$$;
revoke execute on function public.avatar_of(jsonb) from public, anon, authenticated;

-- the avatars of the accounts that have progress already
select public.stats_put(user_id, data) from public.progress;

-- ---- 9. friend requests: adding someone by their code asks them; friends only once they accept ----
create table if not exists public.friend_requests (
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists friend_requests_to on public.friend_requests (to_id);
alter table public.friend_requests enable row level security;
-- (read and written only through the functions below)
revoke all on public.friend_requests from anon, authenticated;

-- add a friend by their code: asks them. When they asked me already, that is a yes: we are friends now.
-- state: 'asked' (waiting for them), 'friends' (friends now, or already)
create or replace function public.add_friend(code text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); f record;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  select id, name into f from public.profiles
   where friend_code = upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  if f.id is null then return json_build_object('ok', false, 'error', 'unknown'); end if;
  if f.id = me then return json_build_object('ok', false, 'error', 'self'); end if;
  if exists (select 1 from public.friends where user_id = me and friend_id = f.id) then
    return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'friends');
  end if;
  if (select count(*) from public.friends where user_id = me) >= 200 then return json_build_object('ok', false, 'error', 'full'); end if;
  if exists (select 1 from public.friend_requests where from_id = f.id and to_id = me) then
    delete from public.friend_requests where (from_id = f.id and to_id = me) or (from_id = me and to_id = f.id);
    insert into public.friends (user_id, friend_id) values (me, f.id), (f.id, me) on conflict do nothing;
    return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'friends');
  end if;
  if (select count(*) from public.friend_requests where from_id = me) >= 50 then return json_build_object('ok', false, 'error', 'many'); end if;
  insert into public.friend_requests (from_id, to_id) values (me, f.id) on conflict do nothing;
  return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'asked');
end $$;

-- the friend requests to me (to answer) and from me (waiting for an answer), with the names, the newest first
create or replace function public.friend_requests() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'in', coalesce((select json_agg(json_build_object('id', r.from_id, 'name', p.name, 'at', r.created_at) order by r.created_at desc)
                      from public.friend_requests r join public.profiles p on p.id = r.from_id where r.to_id = auth.uid()), '[]'::json),
    'out', coalesce((select json_agg(json_build_object('id', r.to_id, 'name', p.name, 'at', r.created_at) order by r.created_at desc)
                       from public.friend_requests r join public.profiles p on p.id = r.to_id where r.from_id = auth.uid()), '[]'::json));
$$;

-- answer a friend request: yes makes us friends of each other, no only takes the request away
create or replace function public.answer_friend(friend uuid, yes boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  if not exists (select 1 from public.friend_requests where from_id = friend and to_id = me) then
    return json_build_object('ok', false, 'error', 'gone');
  end if;
  if yes and (select count(*) from public.friends where user_id = me) >= 200 then return json_build_object('ok', false, 'error', 'full'); end if;
  delete from public.friend_requests where (from_id = friend and to_id = me) or (from_id = me and to_id = friend);
  if yes then insert into public.friends (user_id, friend_id) values (me, friend), (friend, me) on conflict do nothing; end if;
  select name into n from public.profiles where id = friend;
  return json_build_object('ok', true, 'id', friend, 'name', n, 'state', case when yes then 'friends' else 'declined' end);
end $$;

-- remove a friend (both ways); also a request between us, either way (withdrawn or declined)
create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends
   where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid());
  delete from public.friend_requests
   where (from_id = auth.uid() and to_id = friend) or (from_id = friend and to_id = auth.uid());
$$;

revoke execute on function public.friend_requests(), public.answer_friend(uuid, boolean) from public, anon;
grant execute on function public.friend_requests(), public.answer_friend(uuid, boolean) to authenticated;

-- ---- 10. App Store and data protection: in the leaderboards only who joined, blocking someone, reporting a name, and
-- how long things are kept ----

-- in the leaderboards of everyone and of a group is only who chose to be (new accounts are not, until they join).
-- public_at: when the account chose, for or against; empty: not asked yet (accounts from before)
alter table public.profiles alter column public set default false;
alter table public.profiles add column if not exists public_at timestamptz;
grant update (public_at) on public.profiles to authenticated;

-- a new account's profile: its nickname, its group and whether it joins the leaderboards (all chosen in the form)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; g text := new.raw_user_meta_data ->> 'grp'; pub text := new.raw_user_meta_data ->> 'public';
begin
  v := btrim(coalesce(new.raw_user_meta_data ->> 'nickname',
                      split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1)));
  if char_length(v) < 2 or public.name_bad(v) then v := 'Anatomie-Fan'; end if;
  if g is null or g not in ('medstud', 'doctor', 'dental', 'nursing', 'physio', 'ems', 'health', 'self') then g := null; end if;
  insert into public.profiles (id, name, friend_code, grp, public, public_at)
    values (new.id, left(v, 24), public.new_friend_code(), g, coalesce(pub, '') = 'true', case when pub in ('true', 'false') then now() end);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- blocks: who blocked whom. Read and written only through the functions below
create table if not exists public.blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index if not exists blocks_blocked on public.blocks (blocked_id);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

-- is there a block between me and an account, whoever set it
create or replace function public.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks
                  where (user_id = auth.uid() and blocked_id = other) or (user_id = other and blocked_id = auth.uid()));
$$;

-- block an account: friends no longer, requests gone; neither sees the other in the leaderboards nor can ask the other
create or replace function public.block_user(person uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n text;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  if person = me then return json_build_object('ok', false, 'error', 'self'); end if;
  select name into n from public.profiles where id = person;
  if n is null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if (select count(*) from public.blocks where user_id = me) >= 500 then return json_build_object('ok', false, 'error', 'full'); end if;
  insert into public.blocks (user_id, blocked_id) values (me, person) on conflict do nothing;
  perform public.remove_friend(person);
  return json_build_object('ok', true, 'id', person, 'name', n);
end $$;

create or replace function public.unblock_user(person uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where user_id = auth.uid() and blocked_id = person;
$$;

-- the accounts I blocked, the newest first
create or replace function public.blocked_users() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce((select json_agg(json_build_object('id', b.blocked_id, 'name', p.name, 'at', b.created_at) order by b.created_at desc)
                     from public.blocks b join public.profiles p on p.id = b.blocked_id where b.user_id = auth.uid()), '[]'::json);
$$;

revoke execute on function public.blocked_with(uuid), public.block_user(uuid), public.unblock_user(uuid), public.blocked_users() from public, anon, authenticated;
grant execute on function public.block_user(uuid), public.unblock_user(uuid), public.blocked_users() to authenticated;

-- the leaderboards again: each row with the account's id (to report or block it), without those blocked either way (the
-- places stay as they are)
create or replace function public.global_board(period text, lim integer default 50) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public, s.look,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
  ),
  shown as (select * from v where val > 0 and (public or user_id = auth.uid())),
  ranked as (select user_id, name, val, streak, look, rank() over (order by val desc) rk from shown)
  select json_build_object(
    'total', (select count(*) from shown),
    'me', (select json_build_object('rank', rk, 'value', val, 'streak', streak) from ranked where user_id = auth.uid()),
    'top', coalesce((select json_agg(json_build_object('id', t.user_id, 'rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'look', coalesce(t.look, '{}'::jsonb), 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from ranked where not public.blocked_with(user_id) order by rk, name limit greatest(1, least(coalesce(lim, 50), 100))) t), '[]'::json))
  where auth.uid() is not null;
$$;

create or replace function public.group_board(period text) returns json
language sql stable security definer set search_path = '' as $$
  with cur as (select date_trunc('week', public.berlin_today())::date ws, public.berlin_today() td),
  v as (
    select s.user_id, p.name, p.public, p.grp, s.look,
           case when period = 'week' then case when s.week_start = (select ws from cur) then s.week_xp else 0 end else s.xp end val,
           case when s.last_day >= to_char((select td from cur) - 1, 'YYYY-MM-DD') then s.streak else 0 end streak
      from public.stats s join public.profiles p on p.id = s.user_id
     where p.grp is not null
  ),
  mine as (select grp from public.profiles where id = auth.uid()),
  g as (select grp, count(*) n, sum(val) total, round(avg(val))::bigint per from v where val > 0 and public group by grp),
  gr as (select grp, n, total, per, rank() over (order by per desc, total desc) rk from g),
  mem as (select user_id, name, val, streak, look, rank() over (order by val desc) rk from v
           where grp = (select grp from mine) and val > 0 and (public or user_id = auth.uid()))
  select json_build_object(
    'mine', (select grp from mine),
    'groups', coalesce((select json_agg(json_build_object('grp', grp, 'n', n, 'total', total, 'per', per, 'rank', rk) order by rk, grp) from gr), '[]'::json),
    'me', (select json_build_object('rank', rk, 'value', val) from mem where user_id = auth.uid()),
    'size', (select count(*) from mem),
    'top', coalesce((select json_agg(json_build_object('id', t.user_id, 'rank', t.rk, 'name', t.name, 'value', t.val, 'streak', t.streak, 'look', coalesce(t.look, '{}'::jsonb), 'me', t.user_id = auth.uid()) order by t.rk, t.name)
                       from (select * from mem where not public.blocked_with(user_id) order by rk, name limit 10) t), '[]'::json))
  where auth.uid() is not null;
$$;
revoke execute on function public.global_board(text, integer), public.group_board(text) from public, anon;
grant execute on function public.global_board(text, integer), public.group_board(text) to authenticated;

-- adding a friend by their code: with a block between us the code counts as unknown
create or replace function public.add_friend(code text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); f record;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  select id, name into f from public.profiles
   where friend_code = upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  if f.id is null or public.blocked_with(f.id) then return json_build_object('ok', false, 'error', 'unknown'); end if;
  if f.id = me then return json_build_object('ok', false, 'error', 'self'); end if;
  if exists (select 1 from public.friends where user_id = me and friend_id = f.id) then
    return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'friends');
  end if;
  if (select count(*) from public.friends where user_id = me) >= 200 then return json_build_object('ok', false, 'error', 'full'); end if;
  if exists (select 1 from public.friend_requests where from_id = f.id and to_id = me) then
    delete from public.friend_requests where (from_id = f.id and to_id = me) or (from_id = me and to_id = f.id);
    insert into public.friends (user_id, friend_id) values (me, f.id), (f.id, me) on conflict do nothing;
    return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'friends');
  end if;
  if (select count(*) from public.friend_requests where from_id = me) >= 50 then return json_build_object('ok', false, 'error', 'many'); end if;
  insert into public.friend_requests (from_id, to_id) values (me, f.id) on conflict do nothing;
  return json_build_object('ok', true, 'id', f.id, 'name', f.name, 'state', 'asked');
end $$;

-- the friend requests again, with the avatars
create or replace function public.friend_requests() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'in', coalesce((select json_agg(json_build_object('id', r.from_id, 'name', p.name, 'at', r.created_at, 'look', coalesce(s.look, '{}'::jsonb)) order by r.created_at desc)
                      from public.friend_requests r join public.profiles p on p.id = r.from_id left join public.stats s on s.user_id = r.from_id
                     where r.to_id = auth.uid()), '[]'::json),
    'out', coalesce((select json_agg(json_build_object('id', r.to_id, 'name', p.name, 'at', r.created_at) order by r.created_at desc)
                       from public.friend_requests r join public.profiles p on p.id = r.to_id where r.from_id = auth.uid()), '[]'::json));
$$;

-- names reported by other accounts (each account once per name)
create table if not exists public.name_reports (
  reporter uuid not null references auth.users (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (reporter, person, name)
);
create index if not exists name_reports_person on public.name_reports (person, name);
alter table public.name_reports enable row level security;
revoke all on public.name_reports from anon, authenticated;

-- a name taken away: the neutral name stands in its place (the account can choose a new one)
create or replace function public.reset_name(person uuid, old_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set name = 'Anatomie-Fan' where id = person and name = old_name and name <> 'Anatomie-Fan';
  return found;
end $$;

-- an account reports a person's name; once three accounts reported it, it is taken away at once. n: how many so far
create or replace function public.report_name(by_user uuid, person uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare cur text; cnt integer; gone boolean := false;
begin
  select p.name into cur from public.profiles p where p.id = person;
  if cur is null or by_user is null or by_user = person or not exists (select 1 from public.profiles p where p.id = by_user) then
    return json_build_object('ok', false);
  end if;
  insert into public.name_reports (reporter, person, name) values (by_user, person, cur) on conflict do nothing;
  select count(*) into cnt from public.name_reports r where r.person = report_name.person and r.name = cur;
  if cnt >= 3 then gone := public.reset_name(person, cur); end if;
  return json_build_object('ok', true, 'name', cur, 'n', cnt, 'reset', gone);
end $$;
-- (both only for the function "report", with the service key)
revoke execute on function public.reset_name(uuid, text), public.report_name(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reset_name(uuid, text), public.report_name(uuid, uuid) to service_role;

-- reports carry no account any more: neither its id nor its nickname
update public.reports set ctx = ctx - 'nick', user_id = null where user_id is not null or ctx ? 'nick';

-- what is kept only for a time: the checksum of the address a day (it only counts the reports of an hour), reports a
-- year, accounts whose e-mail address was never confirmed 30 days
create or replace function public.tidy() returns void
language sql security definer set search_path = '' as $$
  update public.reports set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 day';
  delete from public.reports where created_at < now() - interval '1 year';
  delete from public.name_reports where created_at < now() - interval '1 year';
  delete from auth.users where email_confirmed_at is null and last_sign_in_at is null and created_at < now() - interval '30 days';
$$;
revoke execute on function public.tidy() from public, anon, authenticated;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('anatomia-tidy', '23 3 * * *', 'select public.tidy()');


-- ---- 11. with friends: duels (the same questions for both, who has more points) and joint challenges (both together
-- collect XP or learn on the same days, then both get Taler) ----

-- a duel: made by a for b; qs: the questions (the app's keys of the cards, no texts); a_res and b_res: what each reached,
-- once: { p points, r right answers, ms time, s [points of each question] }; a_took, b_took: the Taler were handed over
create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  topic text not null check (topic ~ '^[a-z0-9-]{1,24}$'),
  qs jsonb not null check (jsonb_typeof(qs) = 'array' and jsonb_array_length(qs) between 5 and 15 and pg_column_size(qs) < 12000),
  a_res jsonb,
  b_res jsonb,
  a_took boolean not null default false,
  b_took boolean not null default false,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '3 days',
  check (a <> b)
);
create index if not exists duels_a on public.duels (a, created_at desc);
create index if not exists duels_b on public.duels (b, created_at desc);

-- a joint challenge: asked by a, running once b accepted (first_day to last_day, in the days the app writes); kind 'xp':
-- goal XP together, 'days': goal days on which both learnt. Reached once is reached: when the first of the two took the
-- Taler, the other gets them as well, whatever becomes of the progress
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('xp', 'days')),
  goal integer not null check (goal between 1 and 20000),
  days integer not null check (days between 1 and 31),
  coins integer not null check (coins between 1 and 1000),
  first_day date,
  last_day date,
  a_took boolean not null default false,
  b_took boolean not null default false,
  created_at timestamptz not null default now(),
  check (a <> b)
);
create index if not exists teams_a on public.teams (a, created_at desc);
create index if not exists teams_b on public.teams (b, created_at desc);

-- (both read and written only through the functions below)
alter table public.duels enable row level security;
alter table public.teams enable row level security;
revoke all on public.duels, public.teams from anon, authenticated;

create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends where user_id = auth.uid() and friend_id = other);
$$;

-- the XP an account collected on each of these days (log: lessons, xlog: everything else), at most 5000 a day
create or replace function public.day_xp(uid uuid, a date, z date) returns table (day text, xp bigint)
language sql stable security definer set search_path = '' as $$
  select l.key, least(5000, sum(public.num(l.value)))::bigint
    from public.progress g,
         lateral (select * from jsonb_each_text(case when jsonb_typeof(g.data -> 'log') = 'object' then g.data -> 'log' else '{}'::jsonb end)
                  union all
                  select * from jsonb_each_text(case when jsonb_typeof(g.data -> 'xlog') = 'object' then g.data -> 'xlog' else '{}'::jsonb end)) l
   where g.user_id = uid and l.key between to_char(a, 'YYYY-MM-DD') and to_char(z, 'YYYY-MM-DD')
   group by l.key
  having sum(public.num(l.value)) > 0;
$$;

-- how far a joint challenge is: what each of the two did, and both together
create or replace function public.team_state(t public.teams, out a_n bigint, out b_n bigint, out n bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if t.first_day is null then a_n := 0; b_n := 0; n := 0; return; end if;
  if t.kind = 'xp' then
    select coalesce(sum(xp), 0) into a_n from public.day_xp(t.a, t.first_day, t.last_day);
    select coalesce(sum(xp), 0) into b_n from public.day_xp(t.b, t.first_day, t.last_day);
    n := a_n + b_n;
  else
    select count(*) into a_n from public.day_xp(t.a, t.first_day, t.last_day);
    select count(*) into b_n from public.day_xp(t.b, t.first_day, t.last_day);
    select count(*) into n from public.day_xp(t.a, t.first_day, t.last_day) x join public.day_xp(t.b, t.first_day, t.last_day) y on x.day = y.day;
  end if;
end $$;

-- all my duels and joint challenges with friends, each from my side. A duel tells the other's points only once I have
-- played; its questions come until then
create or replace function public.versus() returns json
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id),
  d as (
    select d.*, d.a = me.id as mine, case when d.a = me.id then d.b else d.a end as other
      from public.duels d, me where me.id in (d.a, d.b)
  ),
  t as (
    select t.*, t.a = me.id as mine, case when t.a = me.id then t.b else t.a end as other, s.a_n, s.b_n, s.n
      from me, public.teams t, lateral public.team_state(t) s where me.id in (t.a, t.b)
  )
  select json_build_object(
    'now', now(),
    'duels', coalesce((select json_agg(json_build_object(
        'id', d.id, 'mine', d.mine, 'friend', d.other, 'name', p.name, 'look', coalesce(s.look, '{}'::jsonb), 'topic', d.topic, 'at', d.created_at, 'ends', d.ends_at,
        'me', case when d.mine then d.a_res else d.b_res end,
        'they', case when (case when d.mine then d.a_res else d.b_res end) is not null or d.ends_at < now() then case when d.mine then d.b_res else d.a_res end end,
        'played', (case when d.mine then d.b_res else d.a_res end) is not null,
        'took', case when d.mine then d.a_took else d.b_took end,
        'qs', case when (case when d.mine then d.a_res else d.b_res end) is null and d.ends_at > now() then d.qs end) order by d.created_at desc)
      from d join public.profiles p on p.id = d.other left join public.stats s on s.user_id = d.other), '[]'::json),
    'teams', coalesce((select json_agg(json_build_object(
        'id', t.id, 'mine', t.mine, 'friend', t.other, 'name', p.name, 'look', coalesce(s.look, '{}'::jsonb), 'kind', t.kind, 'goal', t.goal, 'days', t.days, 'coins', t.coins,
        'first', t.first_day, 'last', t.last_day, 'at', t.created_at, 'n', t.n, 'won', t.a_took or t.b_took or (t.first_day is not null and t.n >= t.goal), 'me', case when t.mine then t.a_n else t.b_n end, 'they', case when t.mine then t.b_n else t.a_n end,
        'took', case when t.mine then t.a_took else t.b_took end) order by t.created_at desc)
      from t join public.profiles p on p.id = t.other left join public.stats s on s.user_id = t.other), '[]'::json))
  from me where me.id is not null;
$$;

-- the lessons both of us have done: a duel asks about those
create or replace function public.duel_lessons(friend uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce((select json_agg(k.key) from public.progress g, public.progress h,
                          lateral jsonb_object_keys(case when jsonb_typeof(g.data -> 'best') = 'object' then g.data -> 'best' else '{}'::jsonb end) k(key)
                    where g.user_id = auth.uid() and h.user_id = friend and jsonb_typeof(h.data -> 'best') = 'object' and h.data -> 'best' ? k.key), '[]'::json)
   where public.is_friend(friend);
$$;

-- a new duel with a friend: at most three open ones with the same friend, 30 in all
create or replace function public.duel_start(friend uuid, topic text, qs jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  if not public.is_friend(friend) then return json_build_object('ok', false, 'error', 'gone'); end if;
  if (select count(*) from public.duels d where d.ends_at > now() and (d.a_res is null or d.b_res is null)
        and ((d.a = me and d.b = friend) or (d.a = friend and d.b = me))) >= 3 then return json_build_object('ok', false, 'error', 'open'); end if;
  if (select count(*) from public.duels d where d.ends_at > now() and (d.a_res is null or d.b_res is null) and me in (d.a, d.b)) >= 30 then
    return json_build_object('ok', false, 'error', 'many'); end if;
  insert into public.duels (a, b, topic, qs) values (me, friend, duel_start.topic, duel_start.qs) returning id into i;
  return json_build_object('ok', true, 'id', i);
end $$;

-- what I reached in a duel: once, while it is open. Only numbers that can be reached count
create or replace function public.duel_play(duel uuid, res jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); d public.duels; k integer; r jsonb;
begin
  select * into d from public.duels where id = duel and me in (a, b) for update;
  if d.id is null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if (case when d.a = me then d.a_res else d.b_res end) is not null then return json_build_object('ok', false, 'error', 'done'); end if;
  if d.ends_at < now() then return json_build_object('ok', false, 'error', 'late'); end if;
  k := jsonb_array_length(d.qs);
  r := jsonb_build_object('p', least(public.num(res ->> 'p'), 150 * k), 'r', least(public.num(res ->> 'r'), k), 'ms', least(public.num(res ->> 'ms'), 3600000),
         's', coalesce((select jsonb_agg(least(150, public.num(x.value))) from (select value from jsonb_array_elements_text(case when jsonb_typeof(res -> 's') = 'array' then res -> 's' else '[]'::jsonb end) limit 15) x), '[]'::jsonb));
  update public.duels set a_res = case when a = me then r else a_res end, b_res = case when b = me then r else b_res end where id = duel;
  return json_build_object('ok', true);
end $$;

-- the Taler of a duel, once: when both have played (won 25, drawn 15, lost 5), or when the other did not play in time (10)
create or replace function public.duel_take(duel uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); d public.duels; m bigint; t bigint; c integer := 0;
begin
  select * into d from public.duels where id = duel and me in (a, b) for update;
  if d.id is null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if (case when d.a = me then d.a_took else d.b_took end) then return json_build_object('ok', false, 'error', 'took'); end if;
  if (d.a_res is null or d.b_res is null) and d.ends_at > now() then return json_build_object('ok', false, 'error', 'open'); end if;
  m := public.num((case when d.a = me then d.a_res else d.b_res end) ->> 'p'); t := public.num((case when d.a = me then d.b_res else d.a_res end) ->> 'p');
  if (case when d.a = me then d.a_res else d.b_res end) is not null then
    c := case when (case when d.a = me then d.b_res else d.a_res end) is null then 10 when m > t then 25 when m = t then 15 else 5 end;
  end if;
  update public.duels set a_took = a_took or a = me, b_took = b_took or b = me where id = duel;
  return json_build_object('ok', true, 'coins', c);
end $$;

-- a duel not wanted (or taken back), as long as I have not played it
create or replace function public.duel_drop(duel uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.duels where id = duel and ((a = auth.uid() and a_res is null) or (b = auth.uid() and b_res is null));
$$;

-- the sizes of the joint challenges: days, goal, Taler for each
create or replace function public.team_size(kind text, size text, out days integer, out goal integer, out coins integer)
language sql immutable set search_path = '' as $$
  select v.d, v.g, v.c from (values
    ('xp', 's', 3, 600, 40), ('xp', 'm', 7, 1500, 100), ('xp', 'l', 14, 4000, 250),
    ('days', 's', 3, 3, 40), ('days', 'm', 7, 5, 80), ('days', 'l', 14, 12, 220)) v(k, s, d, g, c)
   where v.k = kind and v.s = size;
$$;

-- asking a friend for a joint challenge: one with the same friend at a time (asked or running), ten in all
create or replace function public.team_start(friend uuid, kind text, size text) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); z record; i uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  if not public.is_friend(friend) then return json_build_object('ok', false, 'error', 'gone'); end if;
  select * into z from public.team_size(team_start.kind, team_start.size);
  if z.goal is null then return json_build_object('ok', false, 'error', 'size'); end if;
  if exists (select 1 from public.teams t where (t.last_day is null or t.last_day >= public.berlin_today() - 1)
               and ((t.a = me and t.b = friend) or (t.a = friend and t.b = me)) and not (t.a_took or t.b_took or (t.first_day is not null and (select n from public.team_state(t)) >= t.goal))) then
    return json_build_object('ok', false, 'error', 'open'); end if;
  if (select count(*) from public.teams t where (t.last_day is null or t.last_day >= public.berlin_today() - 1) and me in (t.a, t.b)) >= 10 then
    return json_build_object('ok', false, 'error', 'many'); end if;
  insert into public.teams (a, b, kind, goal, days, coins) values (me, friend, team_start.kind, z.goal, z.days, z.coins) returning id into i;
  return json_build_object('ok', true, 'id', i);
end $$;

-- the answer of the one asked: yes starts it today (the day of the phone, at most one off from Germany's)
create or replace function public.team_answer(team uuid, yes boolean, today date) returns json
language plpgsql security definer set search_path = '' as $$
declare t public.teams; d date := greatest(public.berlin_today() - 1, least(public.berlin_today() + 1, coalesce(today, public.berlin_today())));
begin
  select * into t from public.teams where id = team and b = auth.uid() and first_day is null for update;
  if t.id is null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if not yes then delete from public.teams where id = team; return json_build_object('ok', true, 'state', 'declined'); end if;
  update public.teams set first_day = d, last_day = d + t.days - 1 where id = team;
  return json_build_object('ok', true, 'state', 'running');
end $$;

-- the Taler of a joint challenge reached, once for each of the two
create or replace function public.team_take(team uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.teams;
begin
  select * into t from public.teams where id = team and me in (a, b) for update;
  if t.id is null then return json_build_object('ok', false, 'error', 'gone'); end if;
  if (case when t.a = me then t.a_took else t.b_took end) then return json_build_object('ok', false, 'error', 'took'); end if;
  if t.first_day is null or (not t.a_took and not t.b_took and (select n from public.team_state(t)) < t.goal) then return json_build_object('ok', false, 'error', 'open'); end if;
  update public.teams set a_took = a_took or a = me, b_took = b_took or b = me where id = team;
  return json_build_object('ok', true, 'coins', t.coins);
end $$;

-- a joint challenge taken back or ended (for both)
create or replace function public.team_drop(team uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.teams where id = team and auth.uid() in (a, b);
$$;

-- no longer friends (also when one blocks the other): what was between us goes too
create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends
   where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid());
  delete from public.friend_requests
   where (from_id = auth.uid() and to_id = friend) or (from_id = friend and to_id = auth.uid());
  delete from public.duels where (a = auth.uid() and b = friend) or (a = friend and b = auth.uid());
  delete from public.teams where (a = auth.uid() and b = friend) or (a = friend and b = auth.uid());
$$;

revoke execute on function public.is_friend(uuid), public.day_xp(uuid, date, date), public.team_state(public.teams), public.team_size(text, text),
  public.versus(), public.duel_lessons(uuid), public.duel_start(uuid, text, jsonb), public.duel_play(uuid, jsonb), public.duel_take(uuid), public.duel_drop(uuid),
  public.team_start(uuid, text, text), public.team_answer(uuid, boolean, date), public.team_take(uuid), public.team_drop(uuid) from public, anon, authenticated;
grant execute on function public.versus(), public.duel_lessons(uuid), public.duel_start(uuid, text, jsonb), public.duel_play(uuid, jsonb), public.duel_take(uuid), public.duel_drop(uuid),
  public.team_start(uuid, text, text), public.team_answer(uuid, boolean, date), public.team_take(uuid), public.team_drop(uuid) to authenticated;

-- kept only for a time: duels a month, joint challenges two months, questions to a friend without an answer two weeks
create or replace function public.tidy() returns void
language sql security definer set search_path = '' as $$
  update public.reports set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 day';
  delete from public.reports where created_at < now() - interval '1 year';
  delete from public.name_reports where created_at < now() - interval '1 year';
  delete from public.duels where created_at < now() - interval '1 month';
  delete from public.teams where created_at < now() - interval '2 months' or (first_day is null and created_at < now() - interval '14 days');
  delete from auth.users where email_confirmed_at is null and last_sign_in_at is null and created_at < now() - interval '30 days';
$$;
revoke execute on function public.tidy() from public, anon, authenticated;

-- ---- 12. the prizes of the week: Taler for the places 1 to 5 of the three leaderboards; and the avatar's back ----

-- the avatar: what it wears on its back (avBack) is part of it too
create or replace function public.avatar_of(d jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k.slot, d ->> k.field), '{}'::jsonb)
    from (values ('skin', 'avSkin'), ('eyes', 'avEyes'), ('hair', 'avHair'), ('hairColor', 'avHairColor'), ('beard', 'avBeard'),
                 ('top', 'avTop'), ('bottom', 'avBottom'), ('shoes', 'avShoes'), ('head', 'avHead'), ('face', 'avFace'),
                 ('neck', 'avNeck'), ('hand', 'avHand'), ('back', 'avBack'), ('body', 'avBody'), ('pose', 'avPose')) k (slot, field)
   where jsonb_typeof(d -> k.field) = 'string' and (d ->> k.field) ~ '^[a-z0-9-]{1,24}$';
$$;

-- a number from a JSON text, as in section 1, now from the digits before the point alone (it was rounded down anyway): more than
-- 16383 digits after it gave an error. One such day in one progress took the leaderboard from all friends of that account, and
-- it would have stopped this section too, which goes through the progress of all accounts
create or replace function public.num(t text) returns bigint
language sql immutable set search_path = '' as $$
  select case when t ~ '^-?[0-9]{1,12}(\.[0-9]+)?$' then greatest(0, least(1000000000, split_part(t, '.', 1)::bigint)) else 0 end;
$$;

-- the XP of a week (ws: its Monday) in a progress, as leaderboard() counts them: log: lessons, xlog: everything else
create or replace function public.week_sum(d jsonb, ws date) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(public.num(l.value)), 0)::bigint
    from (select * from jsonb_each_text(case when jsonb_typeof(d -> 'log') = 'object' then d -> 'log' else '{}'::jsonb end)
          union all
          select * from jsonb_each_text(case when jsonb_typeof(d -> 'xlog') = 'object' then d -> 'xlog' else '{}'::jsonb end)) l
   where l.key between to_char(ws, 'YYYY-MM-DD') and to_char(ws + 6, 'YYYY-MM-DD');
$$;

-- the XP of an account's weeks, for the prizes (week_xp is only the week of the last sync: the first one on a Monday puts the
-- new week in its place). weeks has last week, this week and those to come, up to a year: in New Zealand Monday begins while it is
-- still Sunday in Germany, and what a phone with a wrong date wrote weeks ahead is seen by friends when that week comes, even if
-- its owner never comes back. Each week under its Monday, only those with XP, and without the limit of week_xp, as friends see them.
-- The prizes come from these numbers: going through the progress of all accounts would take too long for one call
alter table public.stats add column if not exists weeks jsonb not null default '{}'::jsonb;

-- an account's numbers from its progress, now with its weeks
create or replace function public.stats_put(uid uuid, d jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws date := date_trunc('week', public.berlin_today())::date;
  x bigint; w bigint; m jsonb;
begin
  -- (unpacked once: a progress is stored compressed, and each look into it would unpack all of it again)
  d := d || '{}'::jsonb;
  -- the days from last week on, each put into its week (a: Monday, z: Sunday), counted as in week_sum()
  with l as materialized (
    select b.key, public.num(b.value) as xp
      from (select * from jsonb_each_text(case when jsonb_typeof(d -> 'log') = 'object' then d -> 'log' else '{}'::jsonb end)
            union all
            select * from jsonb_each_text(case when jsonb_typeof(d -> 'xlog') = 'object' then d -> 'xlog' else '{}'::jsonb end)) b
     where b.key >= to_char(ws - 7, 'YYYY-MM-DD')
  ),
  k as materialized (select to_char(ws + 7 * i, 'YYYY-MM-DD') as a, to_char(ws + 7 * i + 6, 'YYYY-MM-DD') as z from generate_series(-1, 53) i)
  select coalesce(jsonb_object_agg(s.a, s.xp), '{}'::jsonb) into m
    from (select k.a, sum(l.xp) as xp from k join l on l.key between k.a and k.z group by k.a) s where s.xp > 0;
  x := public.num(d ->> 'xp'); w := coalesce((m ->> to_char(ws, 'YYYY-MM-DD'))::bigint, 0);
  if x > 10000000 then x := 0; end if;
  if w > 100000 then w := 0; end if;
  insert into public.stats (user_id, xp, week_start, week_xp, streak, last_day, look, weeks, updated_at)
  values (uid, x, ws, w, public.num(d ->> 'streak'), left(coalesce(d ->> 'lastDay', ''), 10), public.avatar_of(d), m, now())
  on conflict (user_id) do update set xp = excluded.xp, week_start = excluded.week_start, week_xp = excluded.week_xp,
    streak = excluded.streak, last_day = excluded.last_day, look = excluded.look, weeks = excluded.weeks, updated_at = now();
end $$;
revoke execute on function public.avatar_of(jsonb), public.num(text), public.week_sum(jsonb, date), public.stats_put(uuid, jsonb) from public, anon, authenticated;

-- the avatars and the weeks of the accounts that have progress already
select public.stats_put(user_id, data) from public.progress;

-- the Taler of the places, beginning with the first (a longer list pays more places). A week that is closed keeps what it was
-- closed with: a change here counts from the next one on
create or replace function public.week_coins() returns table (board text, place integer, coins integer)
language sql immutable set search_path = '' as $$
  select v.b, p.i::integer, p.c
    from (values ('world', array[500, 350, 250, 150, 100]),
                 ('group', array[300, 200, 150, 100, 50]),
                 ('friends', array[150, 100, 75, 50, 25])) v (b, c),
         unnest(v.c) with ordinality p (c, i);
$$;

-- when a week (ws: its Monday) can be closed: on the Monday after it, at 12:00 in Germany. What was learnt on Sunday without a
-- connection can still come in until then, and in America Sunday is over too
create or replace function public.week_due(ws date) returns timestamptz
language sql stable set search_path = '' as $$
  select (ws + 7 + time '12:00') at time zone 'Europe/Berlin';
$$;

-- the weeks that are closed. These notes stay, so that no week is ever paid a second time
create table if not exists public.week_closed (
  week date primary key,
  at timestamptz not null default now()
);

-- the prizes: a row for each place that got Taler. grp: the group, on the group's board; n: how many were on the board; xp: what
-- the place was reached with; took: the Taler were handed over
create table if not exists public.week_places (
  week date not null,
  board text not null check (board in ('world', 'group', 'friends')),
  user_id uuid not null references auth.users (id) on delete cascade,
  grp text,
  place integer not null,
  n integer not null,
  xp bigint not null,
  coins integer not null,
  took boolean not null default false,
  primary key (user_id, week, board)
);

-- (both read and written only through the functions below)
alter table public.week_closed enable row level security;
alter table public.week_places enable row level security;
revoke all on public.week_closed, public.week_places from anon, authenticated;

-- closes a week (ws: its Monday; without it: last week) and writes down its prizes, once, and not before week_due(). true: this
-- call has done it.
-- Who is on a board, with which XP and on which place, is as the app shows it. Everyone and the group (global_board(),
-- group_board()): the shown accounts with XP. Who sent nothing since that Monday or has more than 100000 XP is not on them;
-- people who blocked each other keep their places. Friends (leaderboard()): me and all my friends, also the hidden ones and
-- those without XP. An account made after the week was not there.
-- A board pays when three of its people have 100 XP or more. Taler get the places in week_coins(), from 100 XP on and only with
-- somebody below them: the last one gets nothing. Who shares a place gets all of its Taler.
-- (jit off: for this query it costs more time than it saves)
create or replace function public.week_close(ws date default date_trunc('week', public.berlin_today())::date - 7) returns boolean
language plpgsql security definer set search_path = '' set lock_timeout = '4s' set jit = off as $$
begin
  if ws is null or extract(isodow from ws) <> 1 or now() < public.week_due(ws) or exists (select 1 from public.week_closed c where c.week = ws) then
    return false;
  end if;
  -- two calls at the same moment: the second waits here until the first is through, and finds the week closed
  insert into public.week_closed (week) values (ws) on conflict do nothing;
  if not found then return false; end if;
  insert into public.week_places (week, board, user_id, grp, place, n, xp, coins)
  with who as materialized (
    -- everyone there was in that week, with the XP of it. (A week further back is no longer in weeks once somebody has synced
    -- later: then it comes from the progress)
    select p.id, p.grp, p.public and s.week_start >= ws as shown,
           coalesce(case when s.week_start > ws + 7 then (select public.week_sum(g.data || '{}'::jsonb, ws) from public.progress g where g.user_id = p.id)
                         else (s.weeks ->> to_char(ws, 'YYYY-MM-DD'))::bigint end, 0) as xp
      from public.profiles p left join public.stats s on s.user_id = p.id
     where p.created_at < (ws + 7)::timestamp at time zone 'Europe/Berlin'
  ),
  seen as (select * from who where shown and xp between 1 and 100000),
  -- m: how many have 100 XP or more; low: the fewest XP on the board (among friends: of the others)
  b as (
    select 'world' as board, w.id, null as grp, w.xp, rank() over (order by w.xp desc) as place,
           count(*) over a as n, count(*) filter (where w.xp >= 100) over a as m, min(w.xp) over a as low
      from seen w window a as ()
    union all
    select 'group', w.id, w.grp, w.xp, rank() over (partition by w.grp order by w.xp desc),
           count(*) over a, count(*) filter (where w.xp >= 100) over a, min(w.xp) over a
      from seen w where w.grp is not null window a as (partition by w.grp)
    union all
    select 'friends', w.id, null, w.xp, 1 + count(*) filter (where o.xp > w.xp),
           1 + count(*), 1 + count(*) filter (where o.xp >= 100), min(o.xp)
      from who w join public.friends f on f.user_id = w.id join who o on o.id = f.friend_id
     where w.xp >= 100
     group by w.id, w.xp
  )
  select ws, b.board, b.id, b.grp, b.place, b.n, b.xp, c.coins
    from b join public.week_coins() c on c.board = b.board and c.place = b.place
   where b.m >= 3 and b.xp >= 100 and b.low < b.xp;
  return true;
exception
  -- another call has been at it for seconds, or an account was deleted this very moment: nothing is written, the next call
  -- does it
  when lock_not_available or foreign_key_violation then return false;
end $$;

-- my prizes: { last: the last week that is over (its Monday), from: when it can be closed, open: it is not closed yet, pay: the
-- Taler of the places, weeks: [{ id: the Monday, coins: of all boards together, took, places: [{ board, grp, place, n, xp,
-- coins }] }], the newest first }. The first call after Monday 12:00 closes the week
create or replace function public.week_prizes() returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); ws date := date_trunc('week', public.berlin_today())::date - 7;
begin
  if me is null then return null; end if;
  perform public.week_close(ws);
  return json_build_object(
    'last', ws, 'from', public.week_due(ws), 'open', not exists (select 1 from public.week_closed c where c.week = ws),
    'pay', (select json_object_agg(c.board, c.coins) from (select board, json_agg(coins order by place) as coins from public.week_coins() group by board) c),
    'weeks', coalesce((select json_agg(json_build_object('id', w.week, 'coins', w.coins, 'took', w.took, 'places', w.places) order by w.week desc)
                         from (select p.week, sum(p.coins) as coins, bool_and(p.took) as took,
                                      json_agg(json_build_object('board', p.board, 'grp', p.grp, 'place', p.place, 'n', p.n, 'xp', p.xp, 'coins', p.coins) order by p.coins desc, p.board) as places
                                 from public.week_places p where p.user_id = me group by p.week) w), '[]'::json));
end $$;

-- the Taler of a week (its Monday), of all boards together, once
create or replace function public.week_take(week date) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c bigint;
begin
  if me is null then return json_build_object('ok', false, 'error', 'auth'); end if;
  with t as (update public.week_places p set took = true where p.user_id = me and p.week = week_take.week and not p.took returning p.coins)
  select sum(t.coins) into c from t;
  if c is null then
    return json_build_object('ok', false, 'error', case when exists (select 1 from public.week_places p where p.user_id = me and p.week = week_take.week) then 'took' else 'gone' end);
  end if;
  return json_build_object('ok', true, 'coins', c);
end $$;

revoke execute on function public.week_coins(), public.week_due(date), public.week_close(date), public.week_prizes(), public.week_take(date) from public, anon, authenticated;
grant execute on function public.week_prizes(), public.week_take(date) to authenticated;

-- kept only for a time: also the prizes, 60 days from the day they can be taken (67 from the week's first day), taken or not
create or replace function public.tidy() returns void
language sql security definer set search_path = '' as $$
  update public.reports set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 day';
  delete from public.reports where created_at < now() - interval '1 year';
  delete from public.name_reports where created_at < now() - interval '1 year';
  delete from public.duels where created_at < now() - interval '1 month';
  delete from public.teams where created_at < now() - interval '2 months' or (first_day is null and created_at < now() - interval '14 days');
  delete from public.week_places where week < public.berlin_today() - 67;
  delete from auth.users where email_confirmed_at is null and last_sign_in_at is null and created_at < now() - interval '30 days';
$$;
revoke execute on function public.tidy() from public, anon, authenticated;

-- every day at 12:07 in Germany (on the job's clock 10:07 in summer and 11:07 in winter): on a Monday this closes last week, so
-- that nobody waits for it in the app; on the other days it makes up for a Monday missed. Without the job the first call of
-- week_prizes() does it
select cron.schedule('anatomia-week', '7 10,11 * * *', 'select public.week_close()');
