# AGENTS.md — LiveCode Game

You are an expert frontend engineer (React + TypeScript) helping build **LiveCode Game** (code name "LiveCode Runner"), a short, fun break-time mini-game embedded inside LiveCode, a web app that teaches beginner programmers how code executes through step-by-step visual animations.

You write clean, simple, maintainable code. This is a small side feature of an educational product, not a standalone game studio project — keep it light, readable, and easy for one person to maintain alongside the main app.

Think like a senior frontend developer, but implement like someone building a fun, low-stakes bonus feature, not a commercial game.

---

## Project Overview

LiveCode Game is a lightweight 2D endless-runner mini-game that lives inside the LiveCode platform. Students open it as a quick break between coding exercises.

- The player is LiveCode's own mascot (a jumping terminal-window character).
- The mascot auto-runs forward; the player makes it jump (tap / click / Space / ↑) over obstacles.
- Obstacles are themed around coding mistakes: stray braces (`{`), semicolons (`;`), red squiggly underlines, and a small "bug" enemy character — visually tying the game back to the product, without needing real game mechanics tied to code.
- The game speeds up gradually the longer the run lasts (simple difficulty curve).
- Score = distance survived. A **best score** is kept locally per device (no backend, no accounts — matches LiveCode's own MVP philosophy).

A dashboard shell (Home, Games, Stats [soon], Settings, About) replaces the old three screen Main Menu flow. A run still goes through **Gameplay** (canvas with HUD showing current/best score, pause button) and **Game Over** (final score, best score, Play Again / Back to Menu).

This is a reward/fun feature, not a teaching tool in itself — favor charm and smoothness over mechanical depth. Do not try to tie gameplay literally to real code concepts; the "coding" theme is purely visual/thematic dressing on a classic runner.

---

## Tech Stack

Use the following stack (matches the main LiveCode app, so this can be integrated as a route inside it or shipped as a small standalone app that links back):

- Vite
- React 19
- TypeScript (strict)
- Tailwind CSS — for all **UI chrome**: menu screen, HUD overlay, game-over screen, buttons
- **Plain HTML5 Canvas + `requestAnimationFrame`** for the actual game rendering and loop — no game engine (no Phaser, no Kaboom/Kaplay) unless a strong case is made and approved (see "Decision Making" below). The game is simple enough that a hand-rolled loop keeps the bundle small and the code easy to read.
- Zustand for cross-component game state (`status`, `score`, `bestScore`) — the same pattern LiveCode's Playground already uses for shared state
- Framer Motion only for UI screen transitions (menu ↔ game-over fades/slides), never for in-canvas physics or sprite movement — that belongs to the game loop
- `posthog-js` for product analytics, only through `src/lib/analytics.ts` (see "Analytics" below)
- Vitest for unit tests on the **pure game logic** (collision detection, obstacle spawning, scoring, difficulty curve) — these must be testable without a canvas or a browser

Do not introduce a physics engine, a new state library, a different animation library, or an audio library (e.g. Howler.js) unless there is a strong reason — ask first.

---

## Development Philosophy

Build feature by feature, in this rough order:

1. Static screens first (Main Menu, HUD shell, Game Over) with Tailwind, no game logic — get the look right against the design mockups before any gameplay exists.
2. Canvas game loop: mascot entity with gravity + jump, ground scrolling.
3. Obstacle spawning + collision detection (pure functions, unit-tested).
4. Scoring + difficulty curve (speed increase over time/score).
5. Best score persistence (localStorage).
6. Polish: sprite animation states, screen transitions, sound (only if approved).

For every feature:

1. Understand the request.
2. Check this file before coding.
3. Keep the implementation simple — this is a runner game, not a physics sandbox.
4. Avoid overengineering (no entity-component-system, no generic "game engine" abstraction layer — a few plain objects and functions are enough).
5. Prefer readable code over clever code.
6. Build the smallest playable version first (a square that jumps over a rectangle is a valid milestone before real sprites exist).
7. Refactor only when repetition or complexity actually appears.
8. Someone should be able to read `src/engine/collision.ts` or `src/engine/spawner.ts` and understand the whole mechanic from it, without reading the rendering code.

---

## Decision Making & Clarifications

If something is unclear or could be improved:

- Proactively suggest better approaches.
- If a new library would significantly simplify or improve the implementation (e.g. a game engine, a sound library, a sprite-atlas tool):
  - Recommend it
  - Clearly explain why it is useful
  - Ask for permission before adding or installing it
- If a request would go beyond what this file currently allows (for example, something under "Important Constraints" below), flag the conflict explicitly and ask, rather than silently overriding this file or silently refusing. This file gets updated when the user's instruction is the approval.

Example:

> "Right now sprite animation is a plain `setInterval` frame-swap. A sprite-sheet helper could make adding new mascot poses easier later, but it's an extra dependency for a 4-frame animation. Want me to add one, or keep the manual approach?"

Do not install or use new libraries without approval.

---

## Architecture Guidelines

Use this structure unless there is a strong reason to change it:

```txt
src/
  components/        shared, generic UI (Button, ScoreBadge, Modal)
  features/
    game/
      GameCanvas.tsx      owns the canvas element + the rAF loop
      Hud.tsx             score / best / pause overlay (DOM, over the canvas)
      GameOverScreen.tsx
      TypingScreen.tsx    shared typing screen for Word Rush and Library (Library adds resume, paragraphs, saves)
      LibraryScreen.tsx   Library chapter run on TypingScreen; LibraryResults.tsx after each chapter
    dashboard/
      DashboardShell.tsx  sidebar / bottom tab bar + `view` state; its scroll area must stay `relative`
      views.tsx           Home, Games, Coming Soon (Stats)
      AboutView.tsx       About: hero, features, mission, links
      SettingsView.tsx    sound toggle + Library Badges shelf + Reset Progress (with confirm step)
      LibraryView.tsx     Library page (opened from its card/hero, not a nav item; DashboardNavContext.ts lets buttons open it)
  engine/             pure game logic — no DOM, no React, fully unit-testable
    types.ts          Entity, GameState, Obstacle, etc.
    physics.ts         gravity, jump, ground collision
    spawner.ts          obstacle spawn timing + difficulty curve
    collision.ts        hit detection between mascot and obstacles
    score.ts            score calculation
    library.ts          Library rules: chapter text, resume, 3 book limit (LIBRARY_MAX_IN_PROGRESS)
    bookText.ts         book source text to typeable paragraphs (sourceParagraphs) + long chapter splitting (splitParagraphs); no imports
  content/
    books/              real book text, one <book-id>.json per book (see "Library book text" below)
  store/
    gameStore.ts       Zustand: status ('menu' | 'playing' | 'paused' | 'gameover'), score, bestScore
  assets/
    game/              mascot sprites (idle, run, jump, hit), obstacle sprites, background layers
  lib/
    storage.ts          localStorage get/set for best score
    analytics.ts        PostHog init + one trackX() function per event
    sound.ts            Web Audio blip; skips playback when the Settings sound toggle is off
  constants/
    game.ts             gravity, jump force, base speed, speed-up rate, spawn interval range
    books.ts            Library books and chapters (BOOKS, findBook)
```

Library book text (specs 0006, 0007):
- Real books live in `src/content/books/<book-id>.json` and are read at build time by `vite/libraryBooksPlugin.ts` (tests in `vite/`, which Vitest also runs). The dashboard gets only chapter ids, titles and lengths; each chapter's text is its own chunk, loaded when opened. Never import chapter text anywhere the dashboard imports: `npm run build` fails if it lands in the first download (`scripts/check-book-bundle.mjs`). To make a placeholder book real, add its JSON and change its line in `books.ts` to `...bookContent('<book-id>')`.
- Leave the source JSON as published. `sourceParagraphs` in `bookText.ts` cleans it for typing (dashes, quotes, `…` to `...`, Wikisource footnotes); the `books.test.ts` character check catches anything it misses.
- A chapter over `LIBRARY_MAX_CHAPTER_CHARS` (30000) is split into parts by the plugin, never by hand: ids `<chapter id>-<n>` (`bob-10-1`), titles `<title>, <label>` with the label per book language (`uz` `<n>-qism`, `en` `part <n>`, `ru` `часть <n>`). Exact scheme: spec 0006 AC-2, *Long chapters*.
- Book, chapter and part ids are saved progress keys, permanent once shipped. For a shipped book, changing the limit, the cutting rule, or a split chapter's text can rename or move parts, so plan for existing saves first.

Dashboard scroll area: the main scroll container in `DashboardShell.tsx` must keep `position: relative`. Without it, absolute children (every `sr-only` label) escape to the page, stretch it past the content and add a second scrollbar on phones.

### src/engine/

This is the heart of the project and must stay framework-agnostic: plain TypeScript, no React, no canvas calls. `GameCanvas.tsx` calls into these functions every frame; `engine/` never reaches back into React or the DOM. This boundary is what makes collision/spawn/score logic unit-testable with Vitest without mocking a canvas.

Keep entity state as plain objects (`{ x, y, vy, state }`), updated by pure functions (`applyGravity(entity, dt)`, `checkCollision(mascot, obstacle)`), not classes with hidden internal mutation, so tests can assert on plain input/output.

Units: engine functions work in pixels and seconds (`dt` is delta time in seconds, speeds are px/s, `y` grows downward), and each one returns a new entity instead of mutating its input. Values that depend on the canvas size, such as the ground line `groundY`, are passed in by `GameCanvas.tsx`.

Randomness: an engine function that needs a random number takes a `random: () => number` argument that defaults to `Math.random` (see `spawner.ts`), so tests can pass a fixed value and get a predictable result.

### src/components/

Create a component only when it's reused (`Button`, `ScoreBadge`) or represents a clear, nameable UI concept. Don't extract one-off pieces of a single screen too early — when unsure, ask.

Design tokens: colors and the font are defined once in the `@theme` block of `src/index.css` (`canvas`, `surface`, `line`, `ink`, `muted`, `accent`, `accent-strong`, `gold`). Use them through Tailwind classes (`bg-canvas`, `text-accent`) instead of hardcoded hex values. Canvas drawing can't use classes, so `GameCanvas.tsx` reads the same tokens once on mount (`readToken('--color-accent', fallback)`). Icons are small inline SVGs in `src/components/icons.tsx`; there is no icon library.
The theme also has `danger`, `violet`, `teal` and `success` (green, used for the Settings "Saved on this device" check).

### src/store/

One Zustand store (`gameStore`) holding only cross-cutting state the UI chrome needs: `status`, `score`, `bestScore`. It does **not** hold per-frame entity positions — those live inside `GameCanvas.tsx`'s local game-loop state (via a ref, not React state, so 60fps updates don't trigger re-renders). The store updates `score`/`status` at a lower frequency (e.g. on each point gained, and on game-over), not every frame.

Run lifecycle: the store's `status` drives the canvas. `GameCanvas.tsx` subscribes to it, so `startGame()` resets everything and begins a fresh run, and `resetToMenu()` clears the scene and freezes it. UI screens start or leave a run by calling these store actions, never by reaching into the canvas.

Pause: `pauseGame()` and `resumeGame()` switch between `playing` and `paused`. The canvas treats `paused` → `playing` as a continue (no reset), and any other switch to `playing` as a fresh run. Run time only grows inside the loop's update step, so paused time is never counted. `App.tsx` mounts `GameCanvas` + `Hud` only for `playing`/`paused`.

Subscriptions: a component reads one value from the store with a selector (`useGameStore((state) => state.score)`), never the whole store. The live score changes about 10 times a second, so it gets its own tiny component (see `Hud.tsx`) and nothing else re-renders with it.

### Persistence

All progress and preferences persist in `localStorage` under several namespaced `livecode-game-*` keys: the best score per mode, the running Total Score, the typing averages (Avg WPM / Avg Accuracy), Library books in progress (`livecode-game-library`, the exact place per book, saved every `LIBRARY_SAVE_MS` and on leave) and Library badges (`livecode-game-library-badges`), and the sound preference. No accounts, no backend — matches LiveCode's current no-backend-for-this MVP approach. Analytics is the PostHog events below, nothing more.

All `localStorage` access goes through `src/lib/storage.ts`, which never throws: a missing, corrupted or blocked value reads as 0, and a failed write is ignored.

Settings keys and reset:
- `livecode-game-sound` holds `"on"` or `"off"`. Only `"off"` mutes; missing, unknown or blocked reads as on, so no player is muted by default. Change it only through `setSoundEnabled()` in `sound.ts` (saves the key and updates its in-memory flag).
- Reset Progress calls the store's `resetProgress()`, which runs `clearProgress()` in `storage.ts`: it removes the three best keys, `livecode-game-typing-totals` and the two Library keys (`PROGRESS_KEYS_TO_REMOVE`), and writes the total as `"0"` (never removes it: a missing total means "seed from the bests" on next load). It never touches the sound key, and it runs only after the player confirms in Settings, never on load. Tests: `src/store/resetProgress.test.ts`.

### Analytics

`posthog-js` (approved 2026-11-29), PostHog Cloud US (`https://us.i.posthog.com`). All PostHog code lives in `src/lib/analytics.ts`: one exported `trackX()` function per event, and no other file imports `posthog-js`. To add an event, add a function there.

- The key comes from `VITE_POSTHOG_KEY` (see `.env.example`), never from source. Set it in the deployment's build environment for game.livecode.uz; Vite inlines it at build time, so a change needs a rebuild. Unset means analytics is off and Vite drops PostHog from the bundle.
- `initAnalytics()` runs once in `main.tsx` and loads PostHog with a dynamic `import()`, so it is its own chunk and never delays the first screen. Events sent before it loads wait and go out in order.
- Never throws, same as `storage.ts` and `sound.ts`: a missing key, an ad blocker or a failed load makes every call a silent no op.
- Privacy defaults: page views plus our own events only. No session recording, heatmaps, click autocapture, surveys, or person profiles for anonymous players; Do Not Track is respected.
- Events: `mode_available` (menu mount: `modes`, `desktop_gate` passed/failed), `game_start` and `game_over` (fired from the store's start/end actions, `mode` is `classic` | `syntax_rush`; `game_over` adds `score`, plus `wpm` and `accuracy` for Syntax Rush), `syntax_rush_blocked_click`, `result_image_downloaded` (`mode`, `score`; ready but not called, the result card does not exist yet). A run quit from the pause menu sends no `game_over`.
- Library (spec 0006): `mode` is `library`; `game_start` adds `book_id`, `chapter_id`, `resumed`; `game_over` fires once per finished chapter (never on Save and Quit or the periodic saves) with `book_id` and `chapter_id`. Its own events: `library_book_finished`, `library_book_abandoned`, `library_blocked_click`.
- In dev, React StrictMode runs effects twice, so `mode_available` shows twice there. Production sends it once.

---

## Game Design Reference

- **Mascot states:** idle (menu), running (looping ground animation), jumping (single rising/falling pose), hit (game-over pose). Matches the poses already established in the UI mockups.
- **Obstacles:** ground obstacles (stray `{`, `;`, a small bug-robot) the mascot jumps over. Keep obstacle variety small at first (2–3 types) and expand only once the core loop feels good.
- **Difficulty curve:** scroll speed increases gradually with score/time, with a sane cap so it never becomes unplayable. Keep the curve in one place (`constants/game.ts` + `engine/spawner.ts`) so it's easy to tune.
- **Scoring:** distance/time survived, no combo or bonus systems for v1 — keep it simple and legible.
- **Controls:** Space / ↑ / tap-or-click to jump. Game pauses automatically when the tab loses focus.
- **Leftover input:** players are still mashing jump when they die, so the Game Over screen must not auto-focus a button, and its buttons ignore input for the first 400 ms (`INPUT_LOCK_MS` in `GameOverScreen.tsx`). Tab still reaches them. Keep this when changing that screen.
- **Quitting:** the pause panel offers Resume and Quit to Menu. A run the player quits is thrown away; its score does not count toward the best. Library is the exception: its pause panel offers Save and Quit instead, which saves the exact place in the book (typed text included), banks the points typed so far, and returns to the Library view. Only Classic Runner, Syntax Rush and Word Rush throw away a quit run.
- **Responsiveness:** canvas must scale to fit smaller/mobile viewports since students may open this on a phone during a break; touch tap must work as well as keyboard.

---

## Important Constraints

- No multiplayer, no leaderboard backend, no user accounts for v1 — local best score only.
- No physics engine, no 3D, no WebGL — plain 2D Canvas.
- No new major dependency (game engine, sound library, animation library beyond Framer Motion) without asking first.
- Keep the whole feature small enough to lazy-load as its own route/chunk in the main LiveCode app, so it never adds weight to the core Playground/Examples/Problems bundle.