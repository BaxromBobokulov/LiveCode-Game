# 0004. Dashboard shell with sidebar navigation

**Date**: 2026-11-29
**Status**: In Progress
**Amends**: [0002](../0002-syntax-rush-mode/index.md) AC-1 (the menu's Play button swap moves into the hero carousel, see AC-9 here). The AC-2 keyboard gate is kept as is.
**Amended**: 2026-11-30, picture backgrounds on hero slides and game cards (AC-8, AC-13, AC-14, new AC-24 and AC-25), the carousel pause button removed (AC-11, AC-12), the AC-23 test rule matched to what was built; reasoning in rationale.md, "Amendment 2026-11-30"
**Amended**: 2026-11-30 (later the same day), Settings and About are built and live: AC-2, AC-4 and the Summary changed, new AC-27 to AC-32; reasoning in rationale.md, "Amendment 2026-11-30: Settings and About"
**Amended**: 2026-12-04, AC-10 gains a 500 ms grace (`HERO_CLICK_GRACE_MS`): Play Now ignores a press right after an automatic slide change, never after a manual one.
**Amended by**: [0005](../0005-word-rush-mode/index.md) (Word Rush is built and keyboard gated: AC-8, AC-10, AC-13, AC-14; Your Progress gains Avg WPM and Avg Accuracy: AC-20; new `word_rush` analytics mode and event: AC-22)
**Amended by**: [0006](../0006-library-mode/index.md) (AC-13: a fourth game entry, Library, which opens a dashboard view instead of starting a run)

## Summary

The single phone shaped main menu becomes a small dashboard, like the mockup in `src/assets/menyu-ui.png`: a sidebar (Home, Games, Stats, Settings, About), a hero banner that rotates through the games, a "Your Progress" panel, and game cards. Home, Games, Settings and About work now; only Stats opens a "Coming Soon" page (amended 2026-11-30). Settings holds a sound toggle and Reset Progress; About describes the product and links to LiveCode. Moving between pages is plain local state (no router library). A new running total of every finished run's score, kept on this device, drives Total Score and a Level (one level per 500 points). Games that have a picture show it behind their hero slide and their card; the carousel rotates on its own with no pause button, and stops whenever you point at it, tab into it, hide the tab, or ask your system for less motion. The game screens themselves (canvas, HUD, Game Over) do not change.

## Requirements

**User stories**:
- As a student on a break, I want a home screen that shows every game and my progress, so the game feels like a small arcade, not a single button.
- As a returning player, I want to see my total points and level grow across both modes, so short runs still feel like they count.
- As a student on a phone, I want the same dashboard to fit my screen and tell me clearly which games need a computer.

**Acceptance criteria**:

Shell and navigation
- **AC-1**: When the store `status` is `menu`, `App.tsx` mounts `DashboardShell` instead of `MainMenu`. Everything for `playing`, `paused` and `gameover` is unchanged.
- **AC-2**: The shell has five nav items in this order: Home, Games, Stats, Settings, About, each with an inline SVG icon. The current one is highlighted (accent fill) and has `aria-current="page"`. (Amended 2026-11-30) Only Stats carries a small "Soon" badge (a gold dot plus "(coming soon)" for screen readers in the bottom tab bar); Settings and About are real pages and carry none.
- **AC-3**: Selecting a nav item swaps the main area to that view with no page reload and no URL change. The view lives in `DashboardShell` local state and starts at Home every time the shell mounts (so returning from a run, through Back to LiveCode, lands on Home).
- **AC-4** (amended 2026-11-30): Stats shows a placeholder (`ComingSoonView`): the view title, the text "Coming soon", the idle mascot, and a "Back to Home" button that switches to Home. Nothing else on it is interactive. Settings and About are built (AC-27 to AC-32).
- **AC-5**: Layout. At `lg` (1024 CSS px) and wider: a fixed left sidebar (logo "`</>` LiveCode" at top, nav, and the "Beat Your High Score" card at the bottom whose button opens Games). Below `lg`: no sidebar; a top bar with the logo, and a bottom tab bar with the same five items (icon plus short label), the "Beat Your High Score" card hidden. All views scroll vertically inside the main area; nothing scrolls sideways at 320 px wide.
- **AC-6**: Not built from the mockup, on purpose: the light/dark toggle, the profile avatar, the stats button next to Play Now, Global Rank, the "+12%" trend, and the "Type Puzzle" card.

Home view
- **AC-7**: Home shows, in order: the hero carousel, the Your Progress panel (beside the hero at `xl` and wider, under it below `xl`), then a "Game Modes" section with all game cards (AC-14) and a "View All" button that opens Games.

Hero carousel
- **AC-8**: The hero has one slide per game in the registry (AC-13), in registry order: Classic Runner, Syntax Rush, Word Rush. Each slide shows a small chip with the game's category, the game title (two lines, second line accent colored, as in the mockup), the game's one line tagline, the slide art, and the Play Now button. (Amended 2026-11-30) A slide whose game has a `background` shows that picture instead of the slide art (AC-24).
- **AC-9**: The slide shown when the shell mounts is Syntax Rush if `useCanPlaySyntaxRush()` is true at mount, otherwise Classic Runner. Play Now is autofocused on mount, so Space or Enter on a fresh dashboard starts the same mode the old menu's Play did (0002 AC-1 behavior kept).
- **AC-10** (amended 2026-12-04): Play Now acts on the slide shown at the moment it is pressed:
  - Built and allowed: calls that game's store action (`startGame` or `startSyntaxGame`).
  - Syntax Rush when the gate fails: the button is `aria-disabled="true"`, looks dimmed, points (`aria-describedby`) to the note `SYNTAX_GATE_NOTE`, and a press only calls `trackSyntaxRushBlockedClick()`.
  - Not built (Word Rush): the button reads "Coming Soon", is `aria-disabled="true"`, and a press does nothing.
  - (Amended 2026-12-04) Grace after an automatic change: for `HERO_CLICK_GRACE_MS` (500 ms, in `constants/game.ts`) after the carousel auto advances (AC-11), a press on Play Now is ignored, so a press aimed at the old slide never launches the new one. A press after a manual change (dot, previous or next arrow, swipe) acts at once, with no grace.
- **AC-11** (amended 2026-11-30): Rotation. The carousel auto advances every `HERO_ROTATE_MS` (6000 ms), wrapping from the last slide to the first. Its controls are previous and next buttons and one dot per slide (the current dot highlighted, each dot a button labelled "Show <game title>"), plus horizontal swipe on touch (a swipe of at least 40 px). There is no pause/play button. Any manual change restarts the timer.
- **AC-12** (amended 2026-11-30): Auto advance is stopped while: the pointer is over the hero; focus is inside the hero after the user has moved it there by keyboard (the mount autofocus alone does not stop it); the page is hidden (`document.visibilityState`); or `prefers-reduced-motion: reduce` is set (then it never auto advances and slides swap with no animation). Slide changes use a CSS opacity transition only (no new library). The hero has `aria-roledescription="carousel"`, each slide `aria-roledescription="slide"` and a label like "2 of 3"; the slide region is `aria-live="polite"` only while auto advance is stopped.

Game registry and cards
- **AC-13**: One list in `src/features/dashboard/games.ts` describes every game: `id`, `title`, `category`, `tagline`, `art`, `built`, `needsKeyboard`, and (amended 2026-11-30) an optional `background` picture. The hero, the Home cards and the Games page all render from it, so adding a game is one new entry (plus its launch wiring in `useGameLaunch` once built).
- **AC-14**: A game card shows the game's icon, title, tagline, an arrow button, and for built modes "Best N" from the store (`bestScore` for Classic, `syntaxBestScore` for Syntax Rush), over the card background of AC-25 (amended 2026-11-30). The whole card is one button. Its three states follow AC-10 exactly: built and allowed starts the game; Syntax Rush with a failing gate is `aria-disabled`, dimmed, shows `SYNTAX_GATE_NOTE` under the card text, and a press calls `trackSyntaxRushBlockedClick()`; Word Rush shows a "Coming Soon" badge, is `aria-disabled`, and a press shows the text "Word Rush is on its way." under the card for 2 s.
- **AC-15**: Disabled cards and Play Now stay in the Tab order (`aria-disabled`, never the `disabled` attribute), as today's gated button does. The gate is read live, so a resize that crosses 1024 px updates every card and the hero at once.
- **AC-16**: The Games page shows the heading "Games", one line of intro text, and the same cards as Home in a grid (1 column on phones, 2 at `sm`, 3 at `lg`). It has no hero and no progress panel.

Progress
- **AC-17**: Total Score is the sum of the final score of every finished run on this device, both modes together. A run counts when it reaches Game Over (`endGame` or `endSyntaxGame`). A run quit from the pause menu adds nothing (same rule as best score).
- **AC-18**: The total is stored under its own key `livecode-game-total-score` through `src/lib/storage.ts`, never throws, and reads a missing, corrupted, negative or blocked value as "not set". The per mode best score keys are never written by this feature.
- **AC-19**: First visit after this ships: if the total key is not set, the store seeds the total as `bestScore + syntaxBestScore` (each already read from storage) and writes it once. After that the key is the only source.
- **AC-20**: Level = `floor(total / LEVEL_SIZE) + 1` with `LEVEL_SIZE` = 500, so 0 to 499 points is Level 1. The panel shows "Total Score" with the total, a star with "Level N", a progress bar filled to `(total % 500) / 500`, and the text "<total % 500> / 500". The bar has `role="progressbar"` with `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="500"`. No Global Rank, no placeholder for it.
- **AC-21**: The level and bar math are pure functions in `src/engine/progress.ts` with Vitest tests (0, 499, 500, 1234, a huge value).

Analytics and regressions
- **AC-22**: `mode_available` fires once per shell mount with the gate value at mount (same rule as today's menu). `game_start` and `game_over` are unchanged (they come from the store). No new events in this spec.
- **AC-23** (amended 2026-11-30): `MainMenu.tsx` is deleted; its gate hook (`useCanPlaySyntaxRush.ts`) and `SYNTAX_GATE_NOTE` are reused, not copied. Game screens, the engine (except the new `progress.ts`), and every existing test keep working. Existing tests are edited only where this feature changes what they observe: the store tests that counted every storage write now count only writes to the best score key they are about, since a finished run also saves the total (AC-17). What they check (a best score key is written only when beaten) is unchanged.

Picture backgrounds (added 2026-11-30)
- **AC-24**: Hero slide background. A slide whose game has a `background` shows it filling the hero (`object-cover`, `object-[70%_center]`) behind everything, fading in and out with its slide like the rest of the slide. Two overlays keep text readable: a left to right gradient from `canvas` at 95% (from 10% of the width) through 70% (at 40%) to transparent (at 70%), so the text side is dark and the right side shows the picture; and a bottom gradient from `canvas` at 50% to transparent at 40% of the height, under the controls. The slide's separate `art` image is not drawn for such a slide, because the picture carries its own mascot or bugs. Slides with no `background` look as before.
- **AC-25**: Card background. Every game card has a picture layer behind its content. With a `background`: the same picture, `object-cover` at `object-[60%_40%]`, under a bottom to top gradient (`canvas` solid to 25% of the height, 80% at 50%, nearly clear at the top), so the picture shows as a band across the top and the title, tagline, Best and arrow sit on the dark part at the bottom. It zooms to 105% on hover (not with reduced motion), and is shown at 40% opacity in grayscale when the card is gated. Without a `background` (Word Rush today): tilted key tiles spelling the first word of the title (up to 4 letters) on the card's tint, under the same gradient. The icon tile sits on a dark blurred base so it reads on any picture. Cards are at least 256 px tall (`min-h-64`).
- **AC-26**: Picture files are WebP in `src/assets/game/`, made with ffmpeg `libwebp`, quality 86, `compression_level 6`, `preset picture`, about 2x the hero's widest on screen size (about 960 CSS px) and never larger than the source. Today: `classic-runner-hero.webp` (1796 × 876, 70.8 KB) and `syntax-rush-hero.webp` (1796 × 876, 105.1 KB).

Settings and About (added 2026-11-30, built)
- **AC-27**: About (`AboutView.tsx`) shows, top to bottom: a back button and the "About" heading; a hero card with the `</> LiveCode Game` pill, the headline "Learn. Play. Improve." ("Play" in `accent`), the product paragraph (a typing games platform from LiveCode; the goal is to become the biggest typing games platform with many game modes; no other organization named), and a "Start Playing" button, over `about-hero.webp` with the left to right `canvas` gradient of AC-24 (plus a 70% `canvas` dim below `sm`, where the text runs over the mascot); "Our Features" with four cards (Fun Game Modes, Improve Your Skills, Track Your Progress, Play Anytime), each with an icon in a tinted circle (`accent`, `gold`, `violet`, `teal`); "Our Mission" with `about-mission.webp` and a typing focused mission sentence; a footer with links to livecode.uz, t.me/livecode_uz and t.me/baxromblogs (new tab, `rel="noopener noreferrer"`) and the line "Built with care by the LiveCode team." No personal name. Both the back button and Start Playing call `setView('home')`.
- **AC-28**: Settings (`SettingsView.tsx`) shows the "Settings" heading with a `success` check badge "Saved on this device", the subtitle "Customize your game experience.", a GAME EXPERIENCE group with the Sound effects card, a PROGRESS & DATA group with the Reset game progress card, and the note "Your sound preference will be kept." The page has its own background (AC-31).
- **AC-29**: Sound effects is a `role="switch"` button with `aria-checked`, plus a visible ON/OFF label (hidden from screen readers, the switch already announces its state). It reads and writes only through `isSoundEnabled()` / `setSoundEnabled()` in `src/lib/sound.ts`, saved under `livecode-game-sound` as `"on"` or `"off"`. Only a saved `"off"` mutes; missing, unknown or blocked storage reads as on, so no existing player is muted by this release. When off, `playBlip()` returns before creating an `AudioContext`. Nothing in `sound.ts` throws.
- **AC-30**: Reset Progress needs two presses: "Reset Progress" opens an inline confirm panel (`role="alertdialog"`, focus moves to Cancel); "Yes, reset" calls the store's `resetProgress()`, which runs `clearProgress()` in `storage.ts`. It removes the Classic and Syntax best keys, `livecode-game-best-wpm-word` and `livecode-game-typing-totals`, and writes the total as `"0"` (never removes it, so AC-19 seeding never runs again for this player). It never touches `livecode-game-sound`, never throws, and never runs on load. The store's in memory values go to zero in the same call, so Your Progress and every card show zeros without a reload. "Progress reset." is announced through a `role="status"` line and focus returns to the Reset button. Cancel and "Yes, reset" are the same pill shape.
- **AC-31**: Settings background: `settings-bg.webp` fills the shell's content column behind Settings only, does not scroll with the content, is blurred 6 px and scaled 105% inside a clipped box (so the blur's soft edges stay off screen), under a 70% `canvas` overlay. Cards sit on `surface` at 80% with a small backdrop blur.
- **AC-32**: Shell scroll area. The main scroll container in `DashboardShell.tsx` is `position: relative` (absolute children such as `sr-only` labels must not escape it and stretch the page), and it scrolls back to the top whenever `view` changes. The page itself never scrolls; only that container does.

## Decision

**Chosen option**: Option 1: A shell with local view state, built on a small game registry

`DashboardShell` owns a `view` state and renders the sidebar plus one view component; all game launching goes through one `useGameLaunch(id)` hook that reads the gate and the store, so the hero and every card share the same three state logic. Total score is a new running sum in the store and storage, seeded once from the best scores.

## Feature design

**Files** (new unless noted):
- `src/features/dashboard/DashboardShell.tsx`: layout, sidebar / bottom tab bar, `view` state, fires `mode_available` on mount.
- `src/features/dashboard/views.tsx`: `HomeView`, `GamesView`, `ComingSoonView` (one component, takes the title; used by Stats only since 2026-11-30), in one file since each is small.
- `src/features/dashboard/AboutView.tsx`, `SettingsView.tsx` (added 2026-11-30): the two built pages, each in its own file because each has grown past a small view.
- `src/assets/game/about-hero.webp` (1568 × 588, 31.1 KB), `about-mission.webp` (208 × 196, 10 KB), `settings-bg.webp` (1672 × 941, 32.3 KB), AC-26 settings, source PNGs deleted.
- `src/features/dashboard/HeroCarousel.tsx`: slides, slide backgrounds, timer, swipe, dots.
- `src/assets/game/classic-runner-hero.webp`, `syntax-rush-hero.webp`: slide and card pictures (AC-26).
- `src/features/dashboard/ProgressPanel.tsx`: reads `totalScore` with a selector.
- `src/features/dashboard/GameCard.tsx`: used by Home and Games (reused, so it earns a component).
- `src/features/dashboard/games.ts`: the registry (AC-13).
- `src/features/dashboard/useGameLaunch.ts`: returns `{ state: 'ready' | 'gated' | 'soon', launch }` for a game (takes the `GameInfo` entry).
- `src/engine/progress.ts` + `progress.test.ts`: `levelFor(total)`, `levelProgress(total)`.
- Changed: `App.tsx` (mount the shell), `store/gameStore.ts` (total score), `lib/storage.ts` (total key), `constants/game.ts` (`LEVEL_SIZE`, `HERO_ROTATE_MS` appended), `components/icons.tsx` (new icons appended: Home, Gamepad, Chart, Gear, Info, Bolt, Target, Keyboard, Star, ChevronLeft, ChevronRight, ArrowRight).
- Deleted: `features/game/MainMenu.tsx`.

**Data model sketch** (in memory, plus one storage key):
- `GameId` (new): `'classic' | 'syntax' | 'word-rush'`. Kept separate from the engine's `GameMode` (`'classic' | 'syntax'`), which only names playable modes.
- `GameInfo`: `{ id: GameId; title: string; category: string; tagline: string; art: string; background?: string; built: boolean; needsKeyboard: boolean }`; everything required except `background`.
- Store gains `totalScore: number` (read once at store creation, seeded per AC-19).
- Storage gains `getTotalScore(): number | null` (null means not set) and `setTotalScore(n)`.
- (Added 2026-11-30) Storage gains `getSoundOn()`, `setSoundOn(on)` and `clearProgress()`; `sound.ts` gains `isSoundEnabled()` and `setSoundEnabled(on)`; the store gains `resetProgress()`. New key: `livecode-game-sound` (`"on"` | `"off"`). Also changed: `components/Button.tsx` accepts `ref`, `icons.tsx` gains Speaker, SpeakerOff, ExternalLink, Rocket, Trash and CheckCircle, `index.css` gains the `success` token.

Registry content:

| id | title | category | tagline | art | background | built | needsKeyboard |
|---|---|---|---|---|---|---|---|
| `classic` | Classic Runner | Runner | Jump the bugs and keep the mascot running! | `start-mascot.webp` (not shown, has background) | `classic-runner-hero.webp` | true | false |
| `syntax` | Syntax Rush | Typing Games | Type the letter on each bug before it reaches you! | `bug-obstacle.webp` (not shown, has background) | `syntax-rush-hero.webp` | true | true |
| `word-rush` | Word Rush | Typing Games | Type words before time runs out! | `start-mascot.webp` (dimmed) | none yet (card shows key tiles) | false | true |

**State transitions**: `view`: any of `home | games | stats | settings | about` to any other, by nav click, "View All", the sidebar card, or "Back to Home". Store `status` transitions are unchanged.

**API surface** (actions, no backend):

| Action | Trigger | Effect |
|---|---|---|
| `setView(v)` | nav, View All, Back to Home, sidebar card | shell local state |
| `launch()` from `useGameLaunch(id)` | Play Now, card press | ready: `startGame` / `startSyntaxGame`; gated: `trackSyntaxRushBlockedClick`; soon: no store call |
| `endGame(score)` / `endSyntaxGame(score, stats)` (changed) | run ends | also `totalScore += score`, written through `setTotalScore` |

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| Hero first slide | which slide | `useCanPlaySyntaxRush()` at mount (AC-9) |
| Play Now / card | ready, gated or soon | `GameInfo.built`, `GameInfo.needsKeyboard`, live `useCanPlaySyntaxRush()` |
| Card | Best N | store `bestScore` / `syntaxBestScore` by id |
| Progress panel | Total Score | store `totalScore` |
| Progress panel | Level, bar, "x / 500" | `levelFor` / `levelProgress` of `totalScore`, `LEVEL_SIZE` |
| First run of the store | seeded total | `getTotalScore() ?? bestScore + syntaxBestScore` |
| Store end actions | new total | previous `totalScore` + final score |
| Gate note text | note | `SYNTAX_GATE_NOTE` |
| Rotation | interval | `HERO_ROTATE_MS` |
| Hero slide | picture, or slide art | `GameInfo.background` if set, else `GameInfo.art` (AC-24) |
| Card | picture, or key tiles | `GameInfo.background` if set, else the first word of `GameInfo.title` (AC-25) |
| Settings switch | on or off | `isSoundEnabled()`, read once from `livecode-game-sound` when `sound.ts` loads (AC-29) |
| `playBlip()` | play or skip | the same in memory flag (AC-29) |
| Store after reset | bests, total, typing totals | literal zeros, set in `resetProgress()` (AC-30) |
| Next load after reset | total | the saved `"0"` (AC-19 seed not used) |

**Key invariants**:
- The total only grows, and only at Game Over. Quit runs never change it.
- The total is never less than `bestScore + syntaxBestScore` right after seeding (afterwards it is always at least each best, since every best came from a counted run or the seed).
- Play Now never starts a mode other than the slide on screen, and never starts Syntax Rush when the gate fails.
- No per frame work: the dashboard is not mounted during a run.

**Security model**: no accounts, no network beyond existing PostHog events. All data stays in this device's `localStorage`.

**Configuration required**: none.

**Critical test scenarios**:
- Unit: `levelFor` / `levelProgress` at 0, 499, 500, 1234, `Number.MAX_SAFE_INTEGER`, verifies **AC-20**, **AC-21**.
- Unit: storage total read returns null for missing, `"abc"`, `"-5"`, and when `localStorage` throws; write failure is ignored, verifies **AC-18**.
- Unit: store seeds total from both bests when the key is missing, and does not reseed when it exists, verifies **AC-19**.
- Unit: `endGame(120)` then `endSyntaxGame(80, stats)` raises total by 200; a run quit via `resetToMenu` from `paused` adds nothing, verifies **AC-17**.
- Manual / `/check verify`: desktop, fresh load, Space starts Syntax Rush; narrow window, Space starts Classic; Word Rush slide's Play Now does nothing; gated Syntax card on phone calls the blocked click event, verifies **AC-9**, **AC-10**, **AC-14**.
- Manual: hover stops rotation; reduced motion stops it; Tab into the hero stops it; a hidden tab stops it; the controls are only previous, dots and next, verifies **AC-11**, **AC-12**.
- Manual: Classic and Syntax Rush slides show their picture and no separate art, text readable; Word Rush slide unchanged; each card shows its picture (or key tiles for Word Rush) with text on the dark bottom; the gated Syntax Rush card's picture turns grey, verifies **AC-24**, **AC-25**.
- Manual: Back to LiveCode after a run launched from Games lands on Home with an updated total, verifies **AC-3**, **AC-17**.
- Unit (`src/store/resetProgress.test.ts`, 15 tests): reset clears every progress key and zeroes the store; total is written `"0"`; the sound key is never written; nothing reseeds after a reload; a returning player's first load writes only the one time total seed; sound defaults to on and survives reloads; muted `playBlip` never creates an `AudioContext`; blocked storage never throws, verifies **AC-29**, **AC-30**.
- Manual (done 2026-11-30 in the browser): sound off survives a reload; Reset Progress shows the confirm with focus on Cancel, Cancel changes nothing, Yes clears and Home shows zeros at once; Start Playing opens Home at the top; at 390 px the feature cards stack, the mission picture sits above its text, and the page has one scrollbar, verifies **AC-27** to **AC-32**.
- Unit (`src/features/dashboard/HeroCarousel.test.ts`, 4 tests): Play Now grace after an automatic change: a press inside `HERO_CLICK_GRACE_MS` is ignored, a press after it acts, and a manual change acts at once, even right after an automatic one, verifies **AC-10**.

## Build plan

Build approach: none is recorded, so this follows `AGENTS.md`'s "static screens first, smallest playable version" order (a Skateboard: a usable whole first, then grow).

1. Add `games.ts` and `useGameLaunch.ts` (registry, three states, gate reuse), satisfies **AC-13**, **AC-10**, **AC-15**
2. Add icons to `icons.tsx` and constants to `constants/game.ts`, satisfies **AC-2**, **AC-11**, **AC-20**
3. Build `DashboardShell` with sidebar, bottom tab bar, `view` state, `ComingSoonView`, and the `mode_available` call; swap it into `App.tsx`; delete `MainMenu.tsx`, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-22**, **AC-23**
4. Build `GameCard` and `GamesView`, satisfies **AC-14**, **AC-16**
5. Build `HeroCarousel` as a static, manually switched carousel first (first slide rule, autofocused Play Now, prev/next, dots), then add auto advance, the stop conditions and swipe, satisfies **AC-8**, **AC-9**, **AC-10**, **AC-11**, **AC-12**
6. Build `HomeView` (hero, progress slot, Game Modes, View All), satisfies **AC-7**
7. Add `engine/progress.ts` with tests, satisfies **AC-20**, **AC-21**
8. Add the total key to `storage.ts` and `totalScore` to the store (seed, add on both end actions), with tests, satisfies **AC-17**, **AC-18**, **AC-19**
9. Build `ProgressPanel` and place it on Home, satisfies **AC-20**, **AC-7**
10. Run all tests and a manual pass at 320 px, 768 px, 1024 px and 1440 px, satisfies **AC-5**, **AC-23**

Added 2026-11-30 (all already built in the working tree):

11. Convert the two hero pictures to WebP and add `background` to `GameInfo` and both built games, satisfies **AC-13**, **AC-26**
12. Draw slide backgrounds with their overlays in `HeroCarousel`, skipping slide art when a background is set, satisfies **AC-8**, **AC-24**
13. Draw card backgrounds (picture or key tiles) with the gradient in `GameCard`, and move the title block to the bottom, satisfies **AC-14**, **AC-25**
14. Remove the pause button and its state from `HeroCarousel`, satisfies **AC-11**, **AC-12**

Added 2026-11-30, Settings and About (all already built in the working tree):

15. Add the sound key and `clearProgress()` to `storage.ts`, the mute flag to `sound.ts`, and `resetProgress()` to the store, with tests, satisfies **AC-29**, **AC-30**
16. Build `SettingsView` (groups, switch, confirm flow) and drop the Settings and About "Soon" badges, satisfies **AC-2**, **AC-4**, **AC-28**, **AC-29**, **AC-30**
17. Build `AboutView` and its two pictures, satisfies **AC-27**
18. Make the shell scroll area `relative` and reset its scroll on view change, satisfies **AC-32**
19. Add the Settings page background, satisfies **AC-31**

## Consequences

**Positive**:
- One place (`games.ts` plus `useGameLaunch`) decides what every game button does, so the gate logic exists once instead of per screen.
- Progress gives short runs a lasting reward with one new key and no backend.
- No new dependency; the dashboard stays in the same small chunk.

**Negative / tradeoffs**:
- No URLs per view: the browser Back button leaves the game instead of going from Games to Home, and nobody can link straight to Games. Acceptable while only two views are real.
- Returning from a run always lands on Home, even if the run started from Games.
- The seeded total for returning players is a lower bound (only their two best runs), not their true history, which was never stored.
- The total cannot tell which mode the points came from; a per mode breakdown for Stats would need new keys later.
- With no pause button, the carousel does not fully meet WCAG 2.2.2 (content moving on its own for more than 5 s needs a way to pause it): hover and keyboard focus stop it, but a phone user reading a slide has no way to hold it. Reduced motion still turns rotation off for anyone who sets it. Accepted for now; see Follow-up.
- Each game with a picture adds about 70 to 105 KB to the dashboard. The card pictures load lazily; the hero ones load with the page.

**Neutral**:
- `MainMenu.tsx` goes away; `AGENTS.md`'s "Three screens: Main Menu" wording and architecture tree become stale (for `/sync`).
- `AGENTS.md` lists Framer Motion for screen transitions, but it is not installed; this spec uses CSS transitions and adds nothing.

## Follow-up

- [ ] Confirm the display name: this spec keeps "Syntax Rush" (matches analytics, the HUD and the Game Over screen) instead of the mockup's "Typing Target". Rename later in `games.ts` only if you want.
- [x] On accept, add an "Amended by 0004" line to spec 0002 for its AC-1 (done 2026-11-30).
- [ ] Later, maybe: a `coming_soon_click` analytics event as a cheap demand signal for Stats (the only placeholder left).
- [ ] Later: a router (or hash based views) once people want to link straight to Settings, About or a future Stats page.
- [x] Settings and About built (2026-11-30, AC-27 to AC-32). `games.ts` needed no change: its `soon` launch state is per game (`built: false`), not per page, and Word Rush became built in 0005.
- [ ] `/sync` after build: update `AGENTS.md` screens list, architecture tree (`features/dashboard/`), and the storage key list.
- [ ] Before committing: delete the source PNGs `src/assets/game/lassic-runner-hero.png` and `syntax-rush-hero.png` (about 5 MB together), as was done when the mascots became WebP.
- [ ] Word Rush picture: when it exists, add it as `background` in `games.ts` (AC-26 settings); the hero and card pick it up with no other change.
- [ ] If the WCAG 2.2.2 gap matters for LiveCode: a cheap fix without a button is to stop rotating after one full loop, or on the first touch anywhere in the hero.

## Rationale

See [rationale.md](rationale.md).
