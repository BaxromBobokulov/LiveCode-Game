# 0009. Accounts, Leaderboard and Stats: rationale

## Context

Until now LiveCode Game is a static frontend: every number lives in `localStorage`, and `AGENTS.md` lists "no user accounts, no leaderboard backend" as a v1 constraint. The product owner now wants accounts (email code sign in, no passwords), a shared leaderboard and a working Stats tab. That reverses a written constraint, adds the first runtime backend and the first network dependency a run can touch.

Forces:
- One person maintains this alongside the main app, so anything that needs a server to operate is a real cost.
- Students play on school Wi‑Fi and phones; a run must never wait on, or be lost to, the network.
- The first download must not grow (`AGENTS.md` lazy chunk rule; PostHog already loads this way).
- Four modes measure different things: Classic and Syntax Rush points per run, Word Rush's personal best is WPM (its points just equal passage length), and Library points build up across chapters and save sessions.
- A Supabase project already exists with email OTP enabled; its built in mailer only delivers to project team addresses.
- No server side gameplay validation exists or is planned for v1, so any score from the client is trusted.

## Options considered

### Option 1: Raw top N rows, client side everything (the original proposal, literally)
Leaderboard = `select * from scores where game_mode = m order by score desc limit 20`.
- **Pros**: no view, simplest SQL.
- **Cons**: one player can fill all 20 rows; Library has no sensible "single run" score; Word Rush points reward passage length.

### Option 2: Supabase direct, RLS + column grants + one aggregating view (chosen)
The proposal's tables and policies, plus column grants, a `user_id` default, and a `leaderboard` view (one row per player per mode, per mode aggregate).
- **Pros**: still zero server code; fair one row per player boards; every rule in one SQL file.
- **Cons**: the view aggregates on every read; still trusts client scores.

### Option 3: Edge Function for score submission
Clients call a Supabase Edge Function that validates and inserts.
- **Pros**: one place to add rate limits or plausibility checks later.
- **Cons**: deploy pipeline and Deno code to maintain; without real gameplay proofs it validates almost nothing today.

### Option 4: Separate hosted auth provider plus own API
- **Pros**: maximum control.
- **Cons**: two vendors and a server for a break time game; ignores the already configured Supabase.

## Rationale

Option 2 keeps your design's spirit (no server, RLS as the guard) and fixes the three places where the literal version gives wrong answers: grinders filling the board, Library having no per run score, and Word Rush points measuring passage length. An Edge Function (Option 3) would only be worth it once there is something to validate; it is noted as the upgrade path.

### Deviations from your proposed design, and why

1. **Leaderboard is one row per player** (best run; Library: sum of finished chapters), through a `leaderboard` view with `security_invoker`, instead of raw top N scores. You chose this in the interview.
2. **Classic Runner is included** (`classic`); your list had only the three typing modes, but Classic is built and on the dashboard.
3. **Word Rush `score` stores WPM**, not points; `wpm` and `accuracy` columns were added (nullable) for the typing modes.
4. **Column grants on top of RLS**: clients can only update `profiles.name` and only insert `id, game_mode, score, wpm, accuracy`. `user_id` defaults to `auth.uid()` so the client never sends it, and `created_at` cannot be backdated. RLS alone would let a user rewrite their own `created_at`.
5. **CHECK constraints** on `game_mode` (closed list; adding a mode = one migration line) and value ranges, instead of fully open `game_mode` text. Open text lets typos create phantom boards.
6. **`scores.id` may be supplied by the client** (UUID) so retries from the offline queue are idempotent.
7. **Trigger never fails**: a missing or too short name becomes `Player`, because a failing trigger would block sign up entirely.
8. **Publishable key only**: `VITE_SUPABASE_PUBLISHABLE_KEY`; the legacy anon JWT is not used.
9. **Library submits correct characters, not points** (points are 0.4 × characters), so its "chars read" board is literally true.
10. **Returning players keep their saved name**; the Name field is ignored after the first sign in (Supabase only stores `options.data` on sign up anyway). Renames happen in Settings.
11. **A second Zustand store** (`authStore`) instead of adding auth to `gameStore`, so run logic and session logic stay separate. Same library, no new pattern.
12. **English copy** on the auth screens (the images are in Uzbek; the app is English). You chose this.

## References

None requested.
