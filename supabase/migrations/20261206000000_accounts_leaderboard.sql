-- Accounts, leaderboard and stats (spec 0009).
-- Apply once in Supabase > SQL Editor (or `supabase db push` with the CLI).

-- Profiles: one per auth user, created only by the trigger below.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 24),
  created_at timestamptz not null default now()
);

-- Scores: append only. user_id defaults to the caller, so the client never sends it.
create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_mode  text not null check (game_mode in ('classic', 'syntax-rush', 'word-rush', 'library')),
  score      integer not null check (score between 0 and 1000000),
  wpm        smallint check (wpm between 0 and 400),
  accuracy   smallint check (accuracy between 0 and 100),
  created_at timestamptz not null default now()
);
create index scores_mode_user_idx on public.scores (game_mode, user_id);
create index scores_user_created_idx on public.scores (user_id, created_at desc);

-- Profile on sign up. Never fails: a missing or too short name becomes 'Player'.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  typed text := btrim(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 24));
begin
  insert into public.profiles (id, name)
  values (new.id, case when char_length(typed) >= 2 then typed else 'Player' end);
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security.
alter table public.profiles enable row level security;
alter table public.scores   enable row level security;

create policy "profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "edit own profile"    on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "scores are public"   on public.scores   for select to anon, authenticated using (true);
create policy "insert own scores"   on public.scores   for insert to authenticated
  with check ((select auth.uid()) = user_id);
-- No insert policy on profiles, no update/delete policy on scores: denied.

-- Table grants: stated explicitly (do not rely on Supabase's default grants), then narrowed per column.
grant select on public.profiles, public.scores to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.profiles, public.scores from anon, authenticated;
grant  update (name) on public.profiles to authenticated;
grant  insert (id, game_mode, score, wpm, accuracy) on public.scores to authenticated;

-- Leaderboard: one row per player per mode. Library sums finished chapters; every other mode takes the best run.
-- security_invoker: the view runs under the caller's RLS, not the owner's.
create view public.leaderboard with (security_invoker = true) as
select
  s.game_mode,
  s.user_id,
  p.name,
  case when s.game_mode = 'library' then sum(s.score) else max(s.score) end as score,
  count(*)::int as runs,
  max(s.created_at) as last_played_at,
  rank() over (
    partition by s.game_mode
    order by case when s.game_mode = 'library' then sum(s.score) else max(s.score) end desc
  ) as rank
from public.scores s
join public.profiles p on p.id = s.user_id
group by s.game_mode, s.user_id, p.name;

revoke all on public.leaderboard from anon, authenticated;
grant select on public.leaderboard to anon, authenticated;
