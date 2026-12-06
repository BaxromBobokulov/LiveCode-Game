# 0009. Accounts, Leaderboard and Stats on Supabase

**Date**: 2026-12-06
**Status**: In Progress

## Summary

Players can now sign in with just their email and a 6 digit code (no password), using Supabase (a hosted Postgres database with built in sign in). When a signed in player finishes a run, its score goes to a shared table, and the Stats tab shows a leaderboard per game. Everything saved on the device today keeps working exactly as before, signed in or not; nothing old is copied to the account. The "Your stats" part of Stats ships as a stub until you confirm its scope (proposal at the end of *Feature design*).

## Requirements

**User stories**:
- As a student, I want to sign in with only my email and a code, so I don't need another password.
- As a signed in student, I want my finished runs to count on a leaderboard, so I can compare with classmates.
- As any visitor, I want to see the leaderboard without signing in, so I know what I'm playing for.
- As a student, I want my device progress to stay exactly as it is, whether I sign in or not.

**Acceptance criteria**:
- **AC-1**: With `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` unset, the app behaves exactly as today: no Sign in button, no nudge, no Account card, no "Your stats" section; Stats shows only a Leaderboard section reading "Leaderboard isn't available right now."; the Supabase chunk is never downloaded.
- **AC-2**: The Supabase client loads with a dynamic `import()` after first paint (its own chunk, like PostHog). The dashboard never waits for it. While status is `loading` or `unavailable`, the account area shows a neutral placeholder of fixed size (no layout jump) and the results screen nudge is hidden. If the chunk fails to load, status becomes `unavailable` and the import is retried once on the browser `online` event.
- **AC-3**: Sign in screen (email step): fields Name and Email, button Continue. Name is trimmed and must be 2 to 24 characters; Email is trimmed and lowercased once, then must look like an email (`type="email"` plus a simple check); that normalised string is used for send, verify and the mask. Errors show inline under the field. Continue calls `signInWithOtp({ email, options: { data: { full_name: name } } })`, is disabled while sending, then shows the code step. If a code was sent to the same email less than 60 s ago (`authStore.lastSent`), Continue skips the send and goes to the code step with the countdown still running. A hint under Name reads "Only used the first time you sign in."
- **AC-4**: Code step: masked email (`ba••••@gmail.com`: first 2 characters of the local part, or the whole local part if shorter, then `••••`, then `@` and the full domain), six single digit boxes, button Verify, link Resend code, link Back. Typing a digit moves to the next box; Backspace on an empty box moves back; pasting 6 digits into any box fills all six; the 6th digit submits automatically. Only digits are accepted. Back returns to the email step with both fields kept.
- **AC-5**: A wrong or expired code shows "That code didn't work. Check it or send a new one.", clears the boxes and focuses the first. Resend is disabled for 60 seconds after each send, showing the countdown. A rate limit error from Supabase shows "Too many tries. Wait a minute and try again." A network error shows "Can't reach the server. Check your connection." Errors are sorted by one helper, `authErrorKind(error)` in `src/lib/supabase.ts`: `status === 429` → rate limit; `isAuthRetryableFetchError(error)` or no status → network; `code === 'otp_expired'` or status 403 → wrong code; anything else → "Something went wrong. Try again."
- **AC-6**: On a correct code the session is saved, the auth screen closes back to the dashboard view it was opened from, and the account area shows the profile name. A new account's profile is created by the database trigger when the code is first sent; on that first verify (`new_user`, see Value sourcing) the profile name is also updated to the Name field's current value, so an edit made before verifying sticks. A returning account keeps its saved name (the typed name is ignored).
- **AC-7**: Account area placement: desktop (lg and up) in the sidebar, directly above the "Beat Your High Score!" card; below lg on the right of the top bar. Signed out it shows a "Sign in" button that opens the auth screen. Signed in it shows the name (truncated) and opens a small menu with "Log out". Log out ends the session and returns the area to "Sign in", even offline: if `signOut` returns an error, the session key is removed from localStorage directly and status is set to `signedOut`.
- **AC-8**: The session survives a reload and a closed tab (Supabase's default localStorage session); tokens refresh on their own.
- **AC-9**: Signing in or out never reads, changes, merges or uploads existing local progress (bests, total, typing totals, Library). Reset Progress in Settings still clears only local progress; it does not sign out and does not touch the score queue.
- **AC-10**: When a signed in run ends, exactly one score is submitted: Classic Runner Game Over (`classic`, score = run score), Syntax Rush Game Over (`syntax-rush`, score = run score, plus wpm and accuracy), Word Rush results (`word-rush`, score = WPM, wpm = the same WPM, plus accuracy), Library chapter finished (`library`, score = that chapter's correct characters, `correctChars(text, entry.typed)`). Before sending, wpm and a Word Rush score are clamped to 0 to 400, accuracy to 0 to 100, all rounded to integers; a null accuracy is sent as null. Nothing is submitted for: a run quit from pause, Library Save and Quit or its periodic saves, a Library replay, a score of 0, or a run finished while signed out (no retroactive submit after signing in). Exception: while status is `unavailable` (chunk failed) and a Supabase session key exists in localStorage, the run is queued (AC-11) instead of dropped.
- **AC-11**: Submission is fire and forget; it never blocks or delays the results screen. A submit that fails with a network error, a 5xx or a 401 goes into a localStorage queue (`livecode-game-score-queue`, max 20 entries, oldest dropped); a duplicate key (`23505`) counts as sent; any other database error (check, foreign key, RLS, bad input) is dropped, never queued. The queue is flushed on app load once the session is known and right after each sign in, one flush at a time (a module flag), one row per request, each entry removed after its own success or duplicate, and only for entries whose `userId` matches the signed in user; other users' entries wait. Every entry carries a client made UUID as its row `id`, so a retry after a lost response never creates a duplicate. A queued entry made while `unavailable` has `userId: null` and is sent by whoever signs in next on this device.
- **AC-12**: The database refuses: an insert with any `user_id` other than the caller's, any update or delete of scores from the client, a score outside 0 to 1 000 000, a `game_mode` outside the four known values, wpm outside 0 to 400, accuracy outside 0 to 100, a client set `created_at`, and any profile change other than the caller's own `name` (2 to 24 characters).
- **AC-13**: The Stats nav item loses its "Soon" badge and opens a Stats view with a Leaderboard section: four mode tabs (Library, Classic Runner, Syntax Rush, Word Rush, in the dashboard's `GAMES` order, Library open by default), each showing the top 20 players, one row per player: rank, name, score. Score label per mode: Classic and Syntax Rush "points", Word Rush "WPM" (their best run), Library "chars read" (sum of all their finished chapters). Works signed out.
- **AC-14**: Equal scores share a rank (1, 2, 2, 4). Rows with equal scores are ordered by name, then by `user_id`, so the order is stable.
- **AC-15**: Signed in, the player's own row is highlighted. If they are not in the top 20 but have a score in that mode, a separated "You" row shows their rank (the shared rank when tied) and score under the list. Signed in with no score in that mode: "Finish a run to get on the board."
- **AC-16**: Leaderboard states: loading shows skeleton rows; an error shows "Couldn't load the leaderboard." with a Try again button; an empty mode shows "No scores yet. Be the first!". Switching tabs fetches that mode (no cache needed beyond the open view).
- **AC-17**: Only profile names are ever shown publicly; emails never appear in the leaderboard or in any public query.
- **AC-18**: Signed out (and accounts enabled), each results screen (Classic Game Over, Syntax Rush Game Over, Word Rush results, Library results) shows one quiet line "Sign in to join the leaderboard". It obeys the 400 ms input lock and is never auto focused. It returns to the menu and opens the auth screen over the dashboard view the shell mounts on (Home, or Library after a Library run); the run just finished is not submitted.
- **AC-19**: Settings gets an Account card when signed in: Name (editable, trimmed, 2 to 24 characters, Save button, inline error on failure, including when the update matches no row), Email (read only), Log out. A saved name updates the account area at once and the leaderboard on its next fetch. Signed out, the card shows a Sign in button instead.
- **AC-20**: Stats "Your stats" section ships as a stub: signed out it shows "Sign in to see your stats" with a Sign in button; signed in it shows a "Coming soon" card. It is built past the stub only after the Stats v1 scope below is confirmed.
- **AC-21**: Analytics (through `src/lib/analytics.ts` only): `auth_code_sent` (`resend`: boolean, fired on Continue sends and on Resend), `auth_signed_in` (`new_user`: boolean, fired only on a successful `verifyOtp`, never from `onAuthStateChange`), `auth_signed_out` (only when the player chooses Log out, not when a refresh is rejected), `leaderboard_viewed` (`mode`, once each time a tab is shown). PostHog `identify()` is never called, so anonymous players still get no person profile.
- **AC-22**: The auth screens match the two images in `src/assets/design/` (dark navy page, soft blue glow, centered rounded card with a glowing border, mascot sitting on the card's top edge, "LiveCode" wordmark with the gold underline, pill shaped blue primary button, quiet decorative `</>` and `{ }` and stars) with English copy: "Welcome to LiveCode", Name, Email, Continue, "No password. Sign in with your email."; then "We sent a code to your email", Verify, Resend code, Back. Mascot image: `src/assets/start-mascot.webp`. Works at 360 px wide; Esc and Back both leave.

## Decision

**Chosen option**: Option 2: Supabase direct from the client, with RLS, column grants, and one leaderboard view.

The browser talks to Supabase through `@supabase/supabase-js` (approved 2026-12-06, lazy loaded). Row level security (Postgres rules that decide per row who may read or write) and column level grants guard every table, a trigger creates profiles, and a single SQL view computes the leaderboard. No server code of our own.

## Rationale

Reasoning, options and the changes from your proposed design: see [rationale.md](rationale.md).

## Feature design

### Data model

| Table / view | Column | Type | Rules |
|---|---|---|---|
| `profiles` | `id` | uuid | PK, FK `auth.users(id)` on delete cascade |
| | `name` | text | not null, 2 to 24 characters |
| | `created_at` | timestamptz | not null, default `now()` |
| `scores` | `id` | uuid | PK, default `gen_random_uuid()`, client may supply (retry key) |
| | `user_id` | uuid | not null, default `auth.uid()`, FK `profiles(id)` on delete cascade |
| | `game_mode` | text | not null, one of `classic`, `syntax-rush`, `word-rush`, `library` |
| | `score` | integer | not null, 0 to 1 000 000 (Word Rush: WPM; Library: correct characters of the chapter) |
| | `wpm` | smallint | null; Syntax Rush and Word Rush only, 0 to 400 |
| | `accuracy` | smallint | null; Syntax Rush and Word Rush only, 0 to 100 |
| | `created_at` | timestamptz | not null, default `now()`, never set by the client |
| `leaderboard` (view) | `game_mode`, `user_id`, `name`, `score`, `runs`, `last_played_at`, `rank` | | one row per player per mode |

Relationships: `auth.users` 1:1 `profiles` 1:N `scores`. Scores are append only. Indexes: `scores (game_mode, user_id)` for the view, `scores (user_id, created_at desc)` for a player's history.

### Migration (schema + RLS as written)

File: `supabase/migrations/20261206000000_accounts_leaderboard.sql`, applied with the Supabase SQL editor (or `supabase db push` if you use the CLI; the CLI is not a project dependency).

```sql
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

create policy "profiles are public"   on public.profiles for select to anon, authenticated using (true);
create policy "edit own profile"      on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "scores are public"     on public.scores   for select to anon, authenticated using (true);
create policy "insert own scores"     on public.scores   for insert to authenticated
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
```

### State transitions

Auth status (in `authStore`): `disabled` (env unset, final) · `loading` → `signedOut` | `signedIn` (on the `INITIAL_SESSION` event) | `unavailable` (chunk failed to load); `unavailable` → `loading` (browser `online` event, one retry); `signedOut` → `signedIn` (verify succeeds); `signedIn` → `signedOut` (Log out, or a refresh token Supabase rejects). The auth screen has two steps: `email` → `code` (send succeeds), `code` → `email` (Back), `code` → closed (verify succeeds), any → closed (Esc / Back on email step).

### Interface surface (supabase-js calls; no endpoints of our own)

| Call | Where | Key inputs | Key outputs | Auth | Key errors → handling |
|---|---|---|---|---|---|
| `auth.signInWithOtp` | email step | `email`, `options.data.full_name` | none | public | 429 rate limit, network → AC-5 messages |
| `auth.verifyOtp` | code step | `email`, `token` (6 digits), `type: 'email'` | session, user | public | 403/expired, 429, network → AC-5 |
| `auth.onAuthStateChange` | `authStore` init | none | session events (`INITIAL_SESSION` = session known) | none | the callback only sets state; profile load and queue flush are deferred with `setTimeout(…, 0)` (awaiting a Supabase call inside the callback can hang the auth lock) |
| `auth.signOut({ scope: 'local' })` | account menu, Settings | none | none | session | it still calls the network: on any error remove the session key (`SUPABASE_STORAGE_KEY`, passed as `auth.storageKey` to `createClient`) through `storage.ts` and set `signedOut` |
| `from('profiles').select('name').eq('id', uid).single()` | on `signedIn` | uid | name | public read | any error → show "Player", retry on next load |
| `from('profiles').update({ name }).eq('id', uid).select('name').single()` | Settings Account; first verify (AC-6) | name | name | own row | check violation or no row → inline error (Settings); ignored on first verify (trigger name stays) |
| `from('scores').insert({ id, game_mode, score, wpm, accuracy })` (no `.select()`) | store end actions, queue | row | none | signed in | `23505` → sent; network, 5xx, 401 → queue; any other Postgres code → drop (AC-11) |
| `from('leaderboard').select('rank,user_id,name,score').eq('game_mode', m).order('score', { ascending: false }).order('name').order('user_id').limit(20)` | Stats | mode | top 20 | public | error → AC-16 error state |
| `from('leaderboard').select('rank,score').eq('game_mode', m).eq('user_id', uid).maybeSingle()` | Stats, signed in, not in top 20 | mode, uid | own rank | public | null → AC-15 empty line |

### Value sourcing

| Action | Value | Source |
|---|---|---|
| Submit | `game_mode` | `GameMode` mapped in `src/lib/scores.ts`: `classic`→`classic`, `syntax`→`syntax-rush`, `word`→`word-rush`, `library`→`library` (the one place the mapping lives) |
| Submit Classic / Syntax | `score` | `finalScore` passed to `endGame` / `endSyntaxGame` |
| Submit Syntax | `wpm`, `accuracy` | `stats: TypingStats` passed to `endSyntaxGame` (rounded to integers) |
| Submit Word Rush | `score` (= WPM), `wpm` (same), `accuracy` | `wordRushStats(...)` result in `endWordGame` (`result.wpm`, `result.accuracy`), rounded and clamped (AC-10) |
| Submit Library | `score` | `correctChars(text, entry.typed)` (the `correct` value) in the non replay branch of `endLibraryGame`; not `points`, which is 0.4 × that |
| Code step | skip resend? | `authStore.lastSent: { email, at }`, set on each successful send |
| `auth_signed_in` | `new_user` | `verifyOtp` result: `user.email_confirmed_at` within 10 s of `user.last_sign_in_at` (first ever confirmation) |
| First verify | profile name | the Name field's current value (AC-6) |
| Account area / queue while `unavailable` | session exists? | presence of `SUPABASE_STORAGE_KEY` in localStorage (read through `storage.ts`) |
| Submit | `user_id` | column default `auth.uid()` (server); the queue keeps `userId` from the session only to match entries to the signed in user |
| Submit | `id` | `crypto.randomUUID()` made once when the run ends, kept through retries |
| Submit | `created_at` | server `now()` at insert (a queued run is timestamped when it finally arrives; accepted) |
| Submit gate | signed in? | `useAuthStore.getState().status === 'signedIn'` read inside the store end action |
| Account area | name | `profiles.name` loaded into `authStore` |
| Settings | email | `session.user.email` |
| Code step | masked email | derived from the typed email (AC-4 rule) |
| Leaderboard | rank, name, score | `leaderboard` view |
| Leaderboard | own highlight | `authStore.userId === row.user_id` |
| Leaderboard | score label | per mode constant next to the mode tabs (AC-13) |
| Resend countdown | seconds left | client timer started at each successful send (60 s, matches Supabase's per email limit) |

### Key invariants

- Only `src/lib/supabase.ts` imports `@supabase/supabase-js` (same rule as `analytics.ts` and `posthog-js`). It exports `getSupabase(): Promise<SupabaseClient | null>`; null when env is unset or the load fails.
- Every function in `src/lib/supabase.ts` and `src/lib/scores.ts` never throws (same contract as `storage.ts` and `sound.ts`).
- At most one score row per finished run, guaranteed by the client UUID.
- `src/engine/` stays untouched; queue logic that needs testing lives as pure functions in `src/lib/scoreQueue.ts` (no Supabase import).
- Auth state lives in a new `src/store/authStore.ts` (Zustand): `status`, `userId`, `email`, `name`, `authOpen`, plus actions. `gameStore` stays about runs and only reads `useAuthStore.getState()` at run end.
- The auth screen renders from `App.tsx` as a full screen layer over the still mounted `DashboardShell` while `authOpen` is true and status is `menu`; no router. Closing it reveals the same dashboard view.
- `createClient` gets an explicit `auth.storageKey` (`SUPABASE_STORAGE_KEY = 'sb-livecode-game-auth'`, defined in `src/lib/supabase.ts`) so the app can find and clear the session key without loading the chunk.
- Score values are clamped and rounded in `src/lib/scores.ts` before any insert, so a legal run never breaks a CHECK.

### Security model

- Anonymous: read `profiles` (id, name, created_at), `scores`, `leaderboard`. Nothing else.
- Signed in: the same reads; insert scores only as themselves, only the allowed columns; update only their own `name`.
- Nobody on the client updates or deletes scores, inserts profiles, or touches `created_at`.
- Emails live only in `auth.users`, which the Data API does not expose.
- Public by design: every player's name, sign up date (`profiles.created_at`) and full run history (`scores`: mode, score, wpm, accuracy, time). Nothing else.
- Personal data: email (private) and a chosen display name (public). Supabase holds it; no extra compliance scope for a hobby scale school game, but players can't delete their account in v1 (Follow-up).
- Known limitation (accepted): a signed in player can insert any in range score for themselves through the API; nothing checks it against real gameplay. Library's sum ranking makes repeated fake inserts especially easy to stack.

### Configuration required

- `VITE_SUPABASE_URL`: `https://nukowgslokheisicbwdh.supabase.co`. In `.env.local` (gitignored) and the deployment build env.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the `sb_publishable_...` key. The legacy anon JWT is not used anywhere.
- `.env.example` (already committed): add both names with placeholder values.
- Supabase dashboard (manual, before launch): (1) Auth → SMTP: custom SMTP via Resend (the built in sender only delivers to your project team's addresses and is heavily rate limited). (2) Auth → Email templates: the "Magic Link" and "Confirm signup" templates must show `{{ .Token }}` (the 6 digit code), not just a link. (3) Confirm OTP length is 6.

### Critical test scenarios

- Happy path: new email → code → signed in with the typed name → finish a Classic run → row appears, leaderboard shows the player highlighted. Verifies **AC-3, AC-4, AC-6, AC-10, AC-13, AC-15**.
- Returning player types a different name → saved name kept. Verifies **AC-6**.
- Offline at Game Over → entry queued → reload online → sent once; force a duplicate send → still one row. Verifies **AC-11**.
- Queue holds another user's entry → signed in as a different user → that entry is not sent. Verifies **AC-11**.
- Quit from pause, Library Save and Quit, Library replay, score 0 → no row. Verifies **AC-10**.
- With the anon key over raw REST: insert with another `user_id`, update a score, delete a score, insert `created_at`, update someone else's name → all refused. Verifies **AC-12, AC-17**.
- Env unset → no Supabase chunk requested, no Sign in. Verifies **AC-1**.
- Wrong code, then Resend inside 60 s. Verifies **AC-5**.
- Unit (Vitest, node): mode mapping, clamping, email normalise and mask, error sorting (`authErrorKind`, insert error → sent/queue/drop), queue add/cap/filter/remove, digit paste parsing. Verifies **AC-3, AC-4, AC-5, AC-10, AC-11**.
- Chunk blocked at start with a saved session → status `unavailable`, a finished run is queued, sent after reconnect. Verifies **AC-2, AC-10, AC-11**.
- Log out with the network off → area shows "Sign in", reload stays signed out. Verifies **AC-7**.

### Stats v1 scope (confirmed 2026-12-06: build it as written, Build plan step 13)

Signed in "Your stats" section, all from data already in the database (no new tables):
1. **Totals row**: total runs (all modes) and member since (`profiles.created_at`).
2. **Per mode card** (four): runs played, best (Library: chars read), last played, and current leaderboard rank. One query: `leaderboard` filtered by `user_id`.
3. **Recent activity**: last 10 runs (mode, score, relative time). One query on `scores` by `user_id`, newest first.

Not in v1: charts, WPM trends, streaks, per book Library stats, comparing with friends.

## Build plan

Build approach: none recorded in `AGENTS.md`; assumed Tracer Bullet (one thin end to end thread first, then widen).

Progress (2026-12-06): steps 2 to 13 built (typecheck, lint, 765 tests and build green; screens checked in the browser). Step 1 is half done: the migration file, env vars and `.env.example` are in, but the migration is **not applied** yet and the email setup (Resend SMTP, `{{ .Token }}` templates) is still to do in the Supabase dashboard. The AC checks that need the tables (AC-6, AC-10 to AC-17, AC-19, Your stats) wait on that.

1. Supabase setup: write the migration file and apply it; set the email templates and Resend SMTP; add `VITE_SUPABASE_*` to `.env.local`, `.env.example`, `vite-env.d.ts`. Satisfies **AC-12, AC-17**, prerequisite for all.
2. Install `@supabase/supabase-js`; add `src/lib/supabase.ts` (lazy `getSupabase()`, null when unset) and `src/store/authStore.ts` (session load, `onAuthStateChange`, profile name). Satisfies **AC-1, AC-2, AC-8**.
3. Thin thread: plain auth screen (both steps, no styling yet) + account area "Sign in" / name + Log out + Classic Game Over submit through `src/lib/scores.ts`. Satisfies **AC-3, AC-6, AC-7, AC-10** (classic).
4. Submit from the other three end actions; quit, replay, Save and Quit and zero paths submit nothing. Satisfies **AC-10**.
5. Retry queue: `src/lib/scoreQueue.ts` (pure) + storage key in `storage.ts`, flush on load and sign in, duplicate as success; unit tests. Satisfies **AC-11**.
6. Auth screen polish to the design: card, glow, mascot, wordmark, six box input with paste and auto submit, masked email, resend countdown, error messages, Esc. Satisfies **AC-4, AC-5, AC-22**.
7. Stats view: remove Soon badge, Leaderboard section with mode tabs, highlight, "You" row, loading/error/empty states. Satisfies **AC-13, AC-14, AC-15, AC-16**.
8. "Your stats" stub (signed out prompt, signed in Coming soon). Satisfies **AC-20**.
9. Results screen nudge on all four results screens. Satisfies **AC-18**.
10. Settings Account card (rename, email, Log out). Satisfies **AC-19**.
11. Analytics events in `analytics.ts`; confirm no `identify`. Satisfies **AC-21**.
12. Verify Reset Progress and sign in/out leave local progress alone; bundle check that the Supabase chunk is separate. Satisfies **AC-9, AC-2**.
13. Build "Your stats" per the confirmed Stats v1 scope (replaces the signed in stub). Extends **AC-20**.

## Consequences

**Positive**:
- No server code to run: Supabase hosts auth, database and API; RLS and grants carry all authorization in one SQL file you can read.
- The game stays fully playable offline and signed out; accounts are purely additive.
- First screen weight unchanged (lazy chunk); accounts switch off cleanly when env is unset.

**Negative / tradeoffs**:
- Scores are trust the client: anyone signed in can post fake scores via the API. Library sums make fakes stack. Moderation means deleting rows in the Supabase dashboard.
- A second Zustand store, a second persisted key family (`sb-*-auth-token` from Supabase, outside the `livecode-game-*` namespace), and a first runtime backend dependency: Supabase downtime hides the leaderboard and queues scores.
- The leaderboard view aggregates the whole `scores` table per request; fine for thousands of rows, needs a materialized table later at large scale.
- Queued scores get the arrival time, not the play time.
- Email delivery now depends on Resend plus Supabase; a misconfigured template sends a link instead of a code.

**Neutral**:
- `AGENTS.md` is now out of date in several places (see Follow-up); /sync owns those edits.
- Game mode names in the database (`syntax-rush`, `word-rush`) match neither `GameMode` (`syntax`, `word`) nor `GameId` (`syntax`, `word-rush`) exactly; the mapping in `src/lib/scores.ts` is the only bridge.

## Follow-up

- [x] Stats v1 scope confirmed as written (2026-12-06); build step 13.
- [ ] /sync: update `AGENTS.md` "Important Constraints" (accounts and a leaderboard backend now exist, approved 2026-12-06), Tech Stack (`@supabase/supabase-js`), architecture tree (`features/auth/`, `StatsView.tsx`, `store/authStore.ts`, `lib/supabase.ts`, `lib/scores.ts`, `lib/scoreQueue.ts`, `supabase/migrations/`), Persistence (queue key, Supabase session key), Analytics events, and the "one store" rule.
- [ ] Before launch: Resend SMTP plus both email templates with `{{ .Token }}` (send a real code to a non team address to confirm).
- [ ] Later: a simple insert rate guard (a trigger rejecting more than about 30 scores per user per 10 minutes) if fake scores show up.
- [ ] Later: account deletion ("Delete my account" in Settings via an Edge Function), and local to cloud migration on first sign in.
- [ ] Optional later: a book holding mascot image for the auth card (the design shows one; v1 reuses `start-mascot.webp`).
