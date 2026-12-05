# 0005. Word Rush typing test mode

**Date**: 2026-11-30
**Status**: In Progress
**Amends**: [0004](../0004-dashboard-shell/index.md) AC-8, AC-10, AC-13, AC-14 (Word Rush leaves the "Coming Soon" state and becomes a real, keyboard gated game), AC-20 (Your Progress gains Avg WPM and Avg Accuracy), AC-22 (new analytics mode and event). [0002](../0002-syntax-rush-mode/index.md) AC-23 ("WPM and accuracy are not stored": Syntax Rush runs now add their typing counts to a shared running total, see AC-23 here).
**Amended by**: [0006](../0006-library-mode/index.md) (AC-24: Avg WPM and Avg Accuracy now also cover Library, and the caption changes; the `WordRushScreen` typing body moves into a shared `TypingScreen`, with no change in Word Rush behavior)
**Amended**: 2026-11-30, matched to the build: points are 0.4 per correct character, rounded to the nearest whole point (AC-18, API surface, Consequences), and the results screen's second button is "Back to Menu" (AC-20). No behavior beyond what was built changed.

## Summary

Word Rush is a third game mode and a classic typing test. You get a random passage, never the same one twice in a row, and type it from the first character to the last. There is no timer and there are no lives. Mistakes never stop you, and Backspace works without limit. At the end you see your WPM (words per minute) and accuracy, and the correct characters become points in your Total Score. Unlike the other two modes it is drawn with plain DOM elements (one `<span>` per character), not a canvas. It has its own small pure engine file and shares the one store. Your Progress gains Avg WPM and Avg Accuracy, built from Syntax Rush and Word Rush runs together. Those averages start counting when this ships, because no past typing stats were ever saved.

## Requirements

**User stories**:
- As a student on a break, I want a calm typing test with no timer and no lives, so I can practise typing without being punished for being slow.
- As a beginner programmer, I want to see my WPM and accuracy after each passage, and my averages over time, so I can watch my typing get better.
- As a returning player, I want Word Rush points to count toward my Total Score and level like the other modes do.

**Acceptance criteria**:

Launch and gating
- **AC-1**: In `games.ts`, Word Rush becomes `built: true` with the tagline "Type the whole passage. No timer, no lives, just you and the keys." (`needsKeyboard` stays `true`, no `background` yet). When the gate passes, Play Now on its hero slide and its game card call the new store action `startWordGame()`. The 0004 "soon" state and its "Word Rush is on its way." text are no longer reached by any game. The code for them stays, for future games.
- **AC-2**: Word Rush uses the same keyboard gate as Syntax Rush (`useCanPlaySyntaxRush()`: a fine pointer with hover and a window at least 1024 CSS px wide). When it fails, the Word Rush hero button and card follow the 0004 gated state (`aria-disabled="true"`, dimmed, in the Tab order) with the note "Word Rush needs a keyboard. Try it on a computer.", and a press calls only `trackWordRushBlockedClick()` (`useGameLaunch` picks the blocked click event by `game.id`; Syntax Rush keeps `trackSyntaxRushBlockedClick()`). The note text comes from `keyboardGateNote(game.title)` in both `GameCard.tsx` and `HeroCarousel.tsx`, replacing their hardcoded `SYNTAX_GATE_NOTE`; `keyboardGateNote('Syntax Rush')` returns exactly the text `SYNTAX_GATE_NOTE` has today. Play Again on the Word Rush results screen is gated the same way, and a press on it while gated does nothing and sends no event (as on the Syntax Rush Game Over). A run already in progress is never stopped by the gate.
- **AC-3**: The hero's first slide rule (0004 AC-9) is unchanged: Syntax Rush on a desktop, Classic Runner elsewhere. Classic Runner files are not edited. The only Syntax Rush change is AC-23.

Passages
- **AC-4**: Passages live in `src/constants/passages.ts` as `PASSAGES: readonly Passage[]`, each `{ id: string; text: string }`. This spec ships the 12 placeholder passages listed under *Placeholder passages* below. Your team replaces the text in that one file, and nothing else changes.
- **AC-5**: A Vitest test enforces the passage rules on `PASSAGES`: at least 2 passages; ids unique and non empty; every `text` is 40 to 400 characters long; uses only `A` to `Z`, `a` to `z`, `0` to `9`, space, and `. , ? ! : ; -`; has no leading or trailing space and never two spaces in a row. No quote marks (`'`, `"`, backtick) and no line breaks, because quotes are dead keys (keys that wait for the next key to make an accented letter) on US International and other layouts.
- **AC-6**: `startWordGame()` picks a passage uniformly at random from `PASSAGES`, never the passage of the run just before it in this visit (the same rule as `pickSymbol` and `pickWord`). Play Again picks a new one by the same rule. The previous passage is remembered in memory only, so a page reload may repeat it. That is accepted.

Typing screen
- **AC-7**: While the store `status` is `playing` or `paused` and `mode` is `word`, `App.tsx` mounts `WordRushScreen` (DOM, no canvas), and on `gameover` with `mode` `word` it mounts `WordRushResults`. Its mode check becomes a three way switch (`classic`, `syntax`, `word`), so `word` never mounts a Classic or Syntax Rush component. It fills the viewport on `bg-canvas`, with the passage in a centered box (max width about 48rem) in the Tailwind `font-mono` stack. Each passage character is its own `<span>` in one of three states: pending (`text-muted`), correct (`text-ink`), wrong (`text-danger` plus an underline). A wrong space shows as a small `bg-danger/40` block the width of a space. Color is never the only cue.
- **AC-8**: The caret is a 2 px accent bar at the left edge of the next character to type. It is solid while you type and blinks (1 s cycle) after 1 s with no key. It never blinks with `prefers-reduced-motion: reduce`. The current word (the run of non space characters the caret is in, or the next word when the caret sits on a space) has a subtle `bg-surface` rounded background.
- **AC-9**: The passage box shows at most 5 lines. When the caret's line would leave the box, the box scrolls so the caret's line stays in view (smooth, or instant with reduced motion). The page itself never scrolls during a run.
- **AC-10**: The run's HUD shows a progress bar (`role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax` = passage length, `aria-valuenow` = `typed.length`, not `totalKeys`), the text "<typed> / <length>", and the pause button (it hands focus back to the page after a click, as in the other modes). Before the first key, "Start typing" shows above the box. There is no live WPM, accuracy, or clock during the run.

Typing rules
- **AC-11**: Keys are sorted by a pure `classifyWordKey(input)`, only while `status` is `playing`:
  - **typed** (prevented, counted): `event.key` is exactly one character, Space included, with no Meta, no Ctrl unless Alt is also held (AltGr), not composing (`isComposing`), not a repeat.
  - **backspace** (prevented): Backspace with no modifier, or with only Shift. Held down repeats are allowed.
  - **deleteWord** (prevented): Backspace with Ctrl, Alt, or both (Shift may also be held), and no Meta. The engine does not know the platform, so this holds on every platform (Ctrl is the Windows and Linux habit, Alt the Mac one). Repeats allowed.
  - **block** (prevented, not counted): a repeat of a key that would be typed, and Tab (so focus never leaves the passage for the pause button, where Enter would press it).
  - Meta+Backspace is ignored.
  - **ignore** (left alone): Escape (pause, AC-19), Enter, arrows, modifier keys alone, `Dead`, `Process`, any other key whose `event.key` is longer than one character, composing keys, Meta combos, Ctrl combos other than Backspace.
  - While paused, on the results screen, or on the dashboard, no key is prevented or counted.
- **AC-12**: A typed character goes at the next position (`typed.length`). `totalKeys` goes up by 1. `correctKeys` goes up by 1 only if it equals the passage character there exactly (case sensitive, so `t` does not match `T`). A wrong character never blocks: the caret moves on either way. `typed` is never longer than the passage.
- **AC-13**: Backspace removes the last typed character (nothing happens at position 0). You can go back as far as you like, into earlier words, correct ones included. deleteWord first removes any spaces at the end of `typed`, then removes characters until `typed` is empty or ends in a space (so `the cat` becomes `the `, and `the ` becomes the empty string). Neither one changes `correctKeys` or `totalKeys`, because those count key presses, not what is on screen.
- **AC-14**: A typed character that is not ASCII (`char.charCodeAt(0) > 127`, flagged as `nonAscii` by `classifyWordKey`; for example from a Cyrillic layout) is placed and counted like any other (it is always wrong). It also shows the hint "Switch to an English keyboard layout" for 3 s, at most once per run. Caps Lock: `WordRushScreen` reads `getModifierState('CapsLock')` on every keydown and keyup while it is mounted (playing or paused, so a toggle during pause updates too), and shows "Caps Lock is on" above the box while the last reading is true. The note is gone on the results screen.
- **AC-15**: The run ends on the keystroke that makes `typed.length` equal the passage length, right or wrong. No Enter is needed, and uncorrected mistakes stay counted as wrong.

Timing, stats, points
- **AC-16**: Active time starts at the first typed key and ends at the finishing keystroke, minus time spent paused after that first key (a pause before the first key subtracts nothing, so active time is never negative). Times come from `performance.now()`. Pause and resume times are taken only in the store `status` subscription (`playing` to `paused` and back), so Esc, blur, hidden tab, and the pause button share one source. There is no `requestAnimationFrame` loop in this mode.
- **AC-16b**: Finish happens once, outside React's render. The keydown handler keeps the current run state in a ref, computes the next state with the pure engine functions, stores it in the ref, and sets it on the component's state for rendering (the reducer, if used, stays pure). When `isFinished` turns true, the handler reads the finish time, sets a `finished` ref, and calls `endWordGame` exactly once. The `finished` ref makes every later key a no op. No store call, `performance.now()` read, or analytics call happens inside a reducer or a state updater, so React StrictMode (which runs those twice in dev) cannot double the points or the `game_over` event.
- **AC-17**: `correctChars` = the positions where the final `typed` equals the passage. WPM = `round((correctChars / 5) / (activeSeconds / 60))`, or 0 when active time is under 1 s. Accuracy = `floor(100 × correctKeys / totalKeys)`, so a mistake you fixed still lowers it.
- **AC-18** (amended 2026-11-30): Points = `Math.round(correctChars × WORD_POINTS_PER_CHAR)`, with `WORD_POINTS_PER_CHAR` = 0.4, rounded to the nearest whole point (45 correct characters give 18, 273 give 109). It is a starting value, to retune from analytics. On finish, the points become the run's `score` and are added to Total Score (0004 AC-17). A run quit from the pause menu adds nothing and saves nothing: no points, no best WPM, no typing totals, no `game_over` event.
- **AC-19**: Esc pauses and resumes (repeats ignored). Losing window focus or hiding the tab pauses. While paused, the passage is dimmed under a pause panel with Resume and Quit to Menu, like the other modes. Resume continues the same passage with the same typed text and counters.

Results
- **AC-20**: When the run ends, `WordRushResults` shows WPM (large), accuracy ("N%"), time (active seconds as `m:ss`, rounded down), "+N points", and Best WPM (the value after this run, so on a new best it equals this run's WPM, read from `lastWordResult.bestWpm`) with a "New best" chip when this run's WPM is strictly higher than the best stored before it. Play Again (gated per AC-2) starts a new run with a new passage. Back to Menu (amended 2026-11-30, the same label as the Classic and Syntax Rush Game Over screens) calls `resetToMenu()`. No button is autofocused, and the buttons ignore input for the first 400 ms (`INPUT_LOCK_MS`), as on the other Game Over screens.
- **AC-21**: Best WPM is stored under `livecode-game-best-wpm-word` through `src/lib/storage.ts` (never throws, bad values read as 0), read when the store is created, and written only when beaten. The Word Rush card shows "Best N WPM", or `Best – WPM` while it is 0.

Your Progress
- **AC-22**: Typing totals are stored under one key, `livecode-game-typing-totals`, as JSON `{ wpmChars, seconds, correctKeys, totalKeys }`, through `src/lib/storage.ts`. The value is valid only when it parses as a JSON object whose four fields are all finite numbers of 0 or more. Anything else (missing, not JSON, a missing or non number field, a negative or infinite value, or blocked storage) reads as all four zeros. Extra fields are ignored. `seconds` may be a decimal and is stored as is. The counts are whole numbers by construction. A failed write is ignored. It is never seeded, and no other key is read or written to build it.
- **AC-23**: Every finished Word Rush run adds `{ wpmChars: correctChars, seconds: activeSeconds, correctKeys, totalKeys }`. Every finished Syntax Rush run with at least one counted key adds `{ wpmChars: correct, seconds: activeTime, correctKeys: correct, totalKeys: correct + wrong }`, using the counters `SyntaxRushCanvas` already keeps. A Syntax Rush run with no counted key adds nothing. Quit runs add nothing.
- **AC-24**: Your Progress shows two more stats under Total Score: "Avg WPM" = `round(wpmChars / 5 / (seconds / 60))`, shown as `–` while `seconds` is under 1, and "Avg Accuracy" = `floor(100 × correctKeys / totalKeys)` with "%", shown as `–` while `totalKeys` is 0. A small caption says they come from Syntax Rush and Word Rush. The math is pure functions in `src/engine/progress.ts`, with Vitest tests.

Analytics
- **AC-25**: `AnalyticsMode` gains `word_rush`, and `modeName` becomes a three way map (`classic`, `syntax` to `syntax_rush`, `word` to `word_rush`), so `word` is never reported as `classic`. `game_start` sends `{ mode: 'word_rush' }` through the existing `trackGameStart('word')`. Word Rush's game over goes through a new `trackWordGameOver(result: WordResult)` that sends `game_over` with `{ mode: 'word_rush', score: points, wpm, accuracy, seconds: floor(result.seconds), passage_id }`. `trackGameOver` stays as it is for Classic and Syntax Rush. `mode_available` keeps its shape: `modes` gains `word_rush` under the same gate (`['classic', 'syntax_rush', 'word_rush']` when it passes, `['classic']` when it fails), and `desktop_gate` is unchanged. The new `trackWordRushBlockedClick()` sends `word_rush_blocked_click` with no properties. All of it lives in `src/lib/analytics.ts`.

Engine and regressions
- **AC-26**: `classifyWordKey`, the typing reducer (`addChar`, `backspace`, `deleteWord`), `isFinished`, `correctChars`, `charStates`, `wordRushStats`, `wordRushPoints`, `currentWordRange`, and `pickPassage` are pure functions in `src/engine/wordRush.ts`, with Vitest tests and no DOM. Every existing test keeps passing. Tests are edited only where this feature changes what they observe: calls to `endSyntaxGame`, whose signature gains the counts of AC-23, and the `games.test.ts` test "Word Rush is coming soon, gate or not", rewritten to expect `ready` when the gate passes and `gated` when it fails (AC-1, AC-2).

## Decision

**Chosen option**: a DOM typing screen with its own pure engine file, sharing the one store, plus one running typing total in storage for both typing modes.

`WordRushScreen.tsx` keeps the run's typed text and counters in a ref, advances it in its keydown handler with the pure functions in `engine/wordRush.ts`, mirrors it into React state for rendering, and renders the passage as spans. The handler, never a reducer, detects the finish and calls the store once (AC-16b). The store gains `mode: 'word'`, `startWordGame`, `endWordGame`, `wordBestWpm`, and `typingTotals`. `endSyntaxGame` also passes its raw counts, so Avg WPM and Avg Accuracy cover both typing modes.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Files** (new unless noted):
- `src/constants/passages.ts`: `Passage` type and `PASSAGES` (AC-4). `src/constants/passages.test.ts`: the rules of AC-5.
- `src/engine/wordRush.ts` + `wordRush.test.ts`: everything listed in AC-26.
- `src/features/game/WordRushScreen.tsx`: key listener, ref run state mirrored to React state, passage spans, caret, scroll, HUD, pause panel, hints, timing.
- `src/features/game/WordRushResults.tsx`: the results screen (AC-20).
- Changed: `App.tsx` (mount by mode), `engine/types.ts` (`GameMode` gains `'word'`, plus `TypingRun`, `WordKeyClass`, `WordRunSummary`), `store/gameStore.ts`, `lib/storage.ts`, `engine/progress.ts`, `lib/analytics.ts`, `constants/game.ts` (append `WORD_POINTS_PER_CHAR`, `WORD_BOX_LINES`, `WORD_CARET_IDLE_MS`, `WORD_HINT_MS`), `features/dashboard/games.ts` and `games.test.ts` (AC-26), `useGameLaunch.ts` (start action and blocked click event by `game.id`), `GameCard.tsx` (Best WPM, `keyboardGateNote`), `HeroCarousel.tsx` (`keyboardGateNote`), `ProgressPanel.tsx`, `features/game/useCanPlaySyntaxRush.ts` (add `keyboardGateNote(title)`; `SYNTAX_GATE_NOTE` keeps its exact text), `features/game/SyntaxRushCanvas.tsx` (one call site, AC-23).

**Data model sketch** (in memory, plus two new storage keys):
- `Passage` = `{ id: string; text: string }`, both required, `id` unique.
- `WordRunState` (component ref state mirrored to React state, never in the store) = `{ typed: string; correctKeys: number; totalKeys: number }`. Invariants: `typed.length <= passage.length`, `correctKeys <= totalKeys`.
- `TypingRun` = `{ wpmChars: number; seconds: number; correctKeys: number; totalKeys: number }`. One finished run's contribution. `TypingTotals` is the same shape, summed.
- `WordRunSummary` (component to store at finish) = `{ passageId: string; correctChars: number; correctKeys: number; totalKeys: number; seconds: number }`.
- `WordResult` (store, for the results screen) = `{ wpm: number; accuracy: number; seconds: number; points: number; bestWpm: number; isNewBest: boolean; passageId: string }`. `bestWpm` is the best after this run.
- Store gains: `passageId: string | null` (current or last passage, drives AC-6), `wordBestWpm: number`, `lastWordResult: WordResult | null`, `typingTotals: TypingTotals`, `startWordGame()`, `endWordGame(summary)`. `endSyntaxGame(finalScore, stats, run: TypingRun | null)` gains `run` (`null` when no key was counted).
- Storage gains: `getWordBestWpm()` / `setWordBestWpm(n)` on `livecode-game-best-wpm-word`. `getTypingTotals()` / `setTypingTotals(t)` on `livecode-game-typing-totals`.

**State transitions**: store `status` is unchanged: `menu → playing ⇄ paused`, `playing → gameover` (finish), `paused → menu` (quit). `startWordGame` sets `{ status: 'playing', mode: 'word', score: 0, passageId: <new pick>, lastWordResult: null }` in one `set` call. Inside a run: `typed` grows by typed keys and shrinks by backspace or deleteWord. The run finishes the moment `typed.length === passage.length`. The screen calls `endWordGame` exactly once from its keydown handler (guarded by a `finished` ref, AC-16b), then ignores keys.

**API surface** (store actions and pure functions, no backend):

| Function / action | Key inputs | Key outputs | Notes and errors |
|---|---|---|---|
| `pickPassage(passages, previousId, random = Math.random)` | list, `string \| null` | `Passage` | Never `previousId` when 2 or more passages exist |
| `classifyWordKey(input)` | `KeyInput` | `WordKeyClass` (`typed` with `char` and `nonAscii` · `backspace` · `deleteWord` · `block` · `ignore`) | Mac Alt+Backspace is `deleteWord` |
| `addChar(state, passage, char)` | state, text, 1 char | new state | No change when already full |
| `backspace(state)` / `deleteWord(state)` | state | new state | Counters untouched |
| `charStates(passage, typed)` | text, typed | `('pending' \| 'correct' \| 'wrong')[]` | Feeds the spans |
| `currentWordRange(passage, caret)` | text, index | `[start, end)` | Feeds the word highlight |
| `correctChars(passage, typed)` | text, typed | number | |
| `wordRushStats(correctChars, correctKeys, totalKeys, seconds)` | numbers | `{ wpm, accuracy }` | wpm 0 under 1 s |
| `wordRushPoints(correctChars)` | number | whole number | `Math.round(correctChars × WORD_POINTS_PER_CHAR)`, rate 0.4 |
| `addTypingRun(totals, run)`, `averageWpm(totals)`, `averageAccuracy(totals)` (`progress.ts`) | totals | totals, `number \| null` | null means show `–` |
| `startWordGame()` | none | store update, `game_start` | Picks the passage |
| `endWordGame(summary)` | `WordRunSummary` | store update, storage writes, `game_over` | Computes stats, points, best, totals |
| `endSyntaxGame(score, stats, run)` (changed) | adds `TypingRun \| null` | also updates `typingTotals` | `null` adds nothing |

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| `startWordGame` | passage | `pickPassage(PASSAGES, get().passageId)` |
| Screen | passage text | `PASSAGES` entry with id = store `passageId` |
| Screen | each span's state | `charStates(passage, typed)` |
| Screen | caret position | `typed.length` |
| Screen | word highlight | `currentWordRange(passage, typed.length)` |
| HUD | "x / N", bar | `typed.length`, `passage.length` |
| Screen | Caps Lock note | `getModifierState('CapsLock')` of the last keydown or keyup, playing or paused |
| Screen | layout hint | `nonAscii` flag from `classifyWordKey`, once per run |
| Screen | active seconds | `performance.now()` at first typed key and finishing key, minus summed pause spans that began after the first key (pause and resume times taken only in the store `status` subscription) |
| Screen | finish, once | `isFinished` on the ref state in the keydown handler, guarded by a `finished` ref (AC-16b) |
| `endWordGame` | correctChars, correctKeys, totalKeys | `WordRunSummary` from the screen |
| `endWordGame` | wpm, accuracy | `wordRushStats(...)` |
| `endWordGame` | points, `score`, Total Score add | `wordRushPoints(correctChars)`, then `addToTotal` |
| `endWordGame` | isNewBest, `wordBestWpm`, `bestWpm` | `isNewBest = wpm > get().wordBestWpm`; `bestWpm = max(wpm, get().wordBestWpm)` |
| `endWordGame` | new totals | `addTypingRun(typingTotals, { wpmChars: correctChars, seconds, correctKeys, totalKeys })` |
| `endSyntaxGame` | `run` | `correctKeys`, `wrongKeys`, `activeTime` already in `SyntaxRushCanvas`; `null` when `correctKeys + wrongKeys === 0` |
| Results | time `m:ss` | `floor(lastWordResult.seconds)` |
| Results | Best WPM | `lastWordResult.bestWpm` |
| Card | Best N WPM | store `wordBestWpm` (`–` when 0) |
| Progress | Avg WPM, Avg Accuracy | `averageWpm`, `averageAccuracy` of store `typingTotals` |
| Gate note | text | `keyboardGateNote(game.title)` in `GameCard` and `HeroCarousel` |
| Blocked click | which event | `game.id` in `useGameLaunch` |
| Analytics | `game_over` fields | `trackWordGameOver(lastWordResult)`; `seconds` sent as `floor(seconds)` |
| Analytics | `mode_available.modes` | gate at mount: `['classic', 'syntax_rush', 'word_rush']` or `['classic']` |

**Key invariants**:
- `typed.length <= passage.length`, and the run ends exactly once, when they are equal.
- `correctKeys <= totalKeys`, and neither goes down during a run.
- Points, best WPM, typing totals, and Total Score change only in `endWordGame` and `endSyntaxGame`, never on quit.
- `typingTotals` only grow, and every field stays a finite number of 0 or more.
- Two runs in a row in one visit never use the same passage.
- Typed text and counters never enter the store. The store hears from the screen only at start and finish.

**Security model**: no accounts and no backend. Everything stays in this device's `localStorage`, plus the PostHog events of AC-25. Passage text is static and shipped in the bundle. No personal data is involved.

**Configuration required**: none. No new env vars or dependencies.

**Placeholder passages** (original text for AC-4; ids are stable, your team replaces the text):

| id | Length | Text |
|---|---|---|
| `short-breath` | short | Take a deep breath. Your code will still be there when you get back. |
| `short-expert` | short | Every expert was once a beginner who did not give up. |
| `short-steps` | short | Small steps every day add up to big progress. |
| `short-puzzle` | short | A bug is just a puzzle that has not been solved yet. |
| `medium-robot` | medium | The robot rolled across the desk and stopped at the edge. It looked down, blinked twice, and decided that today was not the day to learn how to fly. |
| `medium-map` | medium | Reading code is like reading a map. At first the lines and names look strange, but soon you start to see the roads, the turns, and where they lead. |
| `medium-order` | medium | When a program runs, the computer follows each line in order. It never guesses and it never skips ahead. That is why one small typo can change everything. |
| `medium-rain` | medium | Rain tapped on the window while the kettle started to whistle. Mira saved her work, stretched her arms, and smiled at the green checkmark on her screen. |
| `long-recipe` | long | Learning to program is a lot like learning to cook. You start by following a recipe exactly, step by step, and you make a mess more than once. Over time you learn why each step matters, and one day you change the recipe to make it your own. |
| `long-market` | long | The night market opened at seven. Lanterns swung above the stalls, and the smell of fresh bread drifted down the street. Ali counted his coins twice, then bought two warm rolls: one for himself and one for the tired cat sleeping by the fountain. |
| `long-names` | long | A good variable name is a small gift to the next person who reads your code, and very often that person is you. Names like total, count, or userAge tell a story. Names like x2 or temp7 make the reader stop, scroll back, and guess what you meant. |
| `long-mountains` | long | Mountains do not move in a day, and neither do skills. Type a little, rest a little, and come back tomorrow. Your fingers will remember the keys before your mind does, and one morning you will notice that the words simply flow, one after another, without any effort at all. |

**Critical test scenarios** (each maps to an acceptance criterion):
- Unit: every passage passes the AC-5 rules; a passage with `'`, a double space, or 39 characters fails the checker, verifies **AC-5**.
- Unit: `pickPassage` with `random` fixed at 0 and at 0.999 never returns `previousId`, and returns the only passage when given just one, verifies **AC-6**.
- Unit: `classifyWordKey` for `a`, `A`, Space, Backspace, held Backspace, Shift+Backspace (backspace), Ctrl+Backspace, Alt+Backspace, Ctrl+Alt+Backspace (all deleteWord), Meta+Backspace (ignore), a held `a`, Tab (block), Escape, Enter, `Dead`, Ctrl+R, Ctrl+Alt+`q` (AltGr), Meta+`a`, composing, and `ж` (typed, `nonAscii`), verifies **AC-11**, **AC-14**.
- Unit: typing `Thx` into `The` gives `correct, correct, wrong`, `correctKeys` 2, `totalKeys` 3. Backspace then `e` gives all correct, `correctKeys` 3, `totalKeys` 4, `correctChars` 3. Accuracy is 75, verifies **AC-12**, **AC-13**, **AC-17**.
- Unit: `addChar` on a full `typed` changes nothing; `backspace` at 0 changes nothing; `deleteWord` on `the cat`, `the `, `the`, and the empty string, verifies **AC-12**, **AC-13**.
- Unit: `wordRushStats(50, 60, 64, 30)` gives wpm 20 and accuracy 93; seconds 0.5 gives wpm 0, verifies **AC-17**.
- Unit: store `startWordGame` twice never repeats the passage; `endWordGame` adds points to `totalScore`, writes best WPM only when beaten, adds to `typingTotals`; `resetToMenu` from `paused` changes none of them, verifies **AC-6**, **AC-18**, **AC-21**, **AC-23**.
- Unit: `endSyntaxGame` with a run adds it to `typingTotals`; with `null` changes nothing, verifies **AC-23**.
- Unit: `endWordGame` on a new best gives `bestWpm` equal to this run's WPM and `isNewBest` true; on an equal WPM `isNewBest` is false, verifies **AC-20**, **AC-21**.
- Unit: `games.test.ts` Word Rush is `ready` with the gate passing and `gated` with it failing, verifies **AC-1**, **AC-2**, **AC-26**.
- Manual (dev, StrictMode on): finish a passage. Total Score rises by the points once, and PostHog (or a logged `track` call) shows one `game_over`, verifies **AC-16b**, **AC-18**.
- Manual: pause before the first key, wait 10 s, resume, type the passage. The time shown is about the typing time and never negative, verifies **AC-16**.
- Unit: storage typing totals read as zeros for missing, `"abc"`, `{"seconds":-1}`, a missing field, and when `localStorage` throws, verifies **AC-22**.
- Unit: `averageWpm` and `averageAccuracy` on zeros (null), on `{ wpmChars: 500, seconds: 120, correctKeys: 480, totalKeys: 500 }` (50 and 96), and on huge values, verifies **AC-24**.
- Manual: desktop, start Word Rush from the card, type with mistakes, fix some with Backspace and Ctrl+Backspace, leave one wrong, finish on a wrong key. The run ends, the results show sensible numbers, and the totals panel updates, verifies **AC-7** to **AC-10**, **AC-15**, **AC-20**, **AC-24**.
- Manual: Esc and tab switching pause, paused time is not counted, quit adds nothing; Caps Lock note; Cyrillic layout hint, verifies **AC-14**, **AC-16**, **AC-18**, **AC-19**.
- Manual: narrow window or phone, the Word Rush card and slide are gated with the Word Rush note, and a press sends only `word_rush_blocked_click`, verifies **AC-2**, **AC-25**.
- Manual: the results buttons ignore a mashed Space for 400 ms and nothing is autofocused, verifies **AC-20**.

## Build plan

Build approach: none is recorded, so this follows `AGENTS.md`'s order, as 0004 did (a Skateboard: the smallest playable whole first, then grow).

1. Add `Passage`, `PASSAGES` (the 12 placeholders) and the passage rules test, satisfies **AC-4**, **AC-5**
2. Add `engine/wordRush.ts` with tests: `classifyWordKey` (with `nonAscii`), `addChar`, `backspace`, `deleteWord`, `isFinished`, `charStates`, `currentWordRange`, `correctChars`, `wordRushStats`, `wordRushPoints`, `pickPassage`, satisfies **AC-6**, **AC-11**, **AC-12**, **AC-13**, **AC-15**, **AC-17**, **AC-18**, **AC-26**
3. Extend `GameMode` with `'word'` and add the new types; add `passageId`, `startWordGame`, and a first `endWordGame` (status, score, Total Score only) to the store; make the mode checks in `App.tsx` and `analytics.ts` (`modeName`) three way switches, satisfies **AC-6**, **AC-7**, **AC-18**, **AC-25**
4. Build `WordRushScreen` with the passage spans, caret, word highlight, key listener (ref state, `finished` ref, one `endWordGame` call), finishing on the last character. Play the smallest whole end to end (from a temporary dev button or the card), satisfies **AC-7**, **AC-8**, **AC-11**, **AC-12**, **AC-13**, **AC-15**, **AC-16b**
5. Add the HUD (progress, pause button), the pause panel, Esc and blur pausing, active time, the 5 line scrolling box, the Start typing, Caps Lock, and layout hints, satisfies **AC-9**, **AC-10**, **AC-14**, **AC-16**, **AC-19**
6. Wire the dashboard: `games.ts` entry and the rewritten `games.test.ts` test, `startWordGame` and the blocked click event by `game.id` in `useGameLaunch`, `keyboardGateNote` used in `GameCard` and `HeroCarousel`, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-26**
7. Add the best WPM key to storage and the store; finish `endWordGame` (stats, best, `lastWordResult`); build `WordRushResults`; show Best WPM on the card, with tests, satisfies **AC-20**, **AC-21**
8. Add the typing totals key, `addTypingRun`, `averageWpm`, `averageAccuracy`, and `typingTotals` in the store, fed by `endWordGame`, with tests, satisfies **AC-22**, **AC-23**, **AC-24**
9. Pass the Syntax Rush counts: `endSyntaxGame(score, stats, run)` and its one call site in `SyntaxRushCanvas`, with store tests updated only where they call it, satisfies **AC-23**, **AC-26**
10. Add Avg WPM and Avg Accuracy to `ProgressPanel`, satisfies **AC-24**
11. Analytics: `trackWordGameOver`, `mode_available` with `word_rush`, `trackWordRushBlockedClick`, satisfies **AC-25**
12. Run all tests and do a manual pass at 1024 px and 1440 px (and a phone width for the gate), satisfies **AC-3**, **AC-26**

## Consequences

**Positive**:
- A real third mode with no canvas, no loop, and no new dependency. The engine file reads like the rules of a typing test.
- Avg WPM and Avg Accuracy finally give typing practice a number that means something over time. One small key holds it, and it never grows.
- Passage content is one data file, so the team can rewrite or add passages without touching code.

**Negative / tradeoffs**:
- Existing players see `–` for both averages until their first typing run after this ships. Their real Syntax Rush history was never stored and cannot be rebuilt.
- The two modes measure WPM a little differently. Syntax Rush counts correct key presses over a run that includes empty seconds, while Word Rush counts correct characters at the end. The combined Avg WPM blends both. Syntax Rush's `seconds` also include idle time before the first bug and the grace periods (its `activeTime` grows every unpaused frame from run start), so its part of Avg WPM reads a little low. Accepted for now, and the caption says where the numbers come from.
- Tab does nothing during a run (AC-11), so keyboard users reach the pause button through Esc, not Tab. Tab works again while paused.
- Points are a guess until real play data exists. At 0.4 per correct character, the longest placeholder passage (273 characters) gives about 109 points, roughly a fifth of a level (`LEVEL_SIZE` 500) and close to a typical run in the other modes. `WORD_POINTS_PER_CHAR` is the knob to retune it.
- Rounding to the nearest point means two runs that differ by one correct character can earn the same points. That is accepted, since Total Score only stores whole numbers.
- Long passages favor Total Score over short ones. That is fine, since Best WPM, not points, is the per mode record.
- The "no repeat" memory is per visit only, so a reload can show the same passage again.
- A Word Rush run renders up to 400 spans again on every key. That is cheap at typing speed, but it is the one place this mode could feel slow on a weak laptop. Measure before optimizing.

**Neutral**:
- `AGENTS.md` needs `/sync` afterward: the third mode and its DOM rendering, the two new storage keys, the `word_rush` analytics mode and new event, and the passages file.
- Spec 0004's "soon" launch state stays in code with no game using it.

## Follow-up

- [ ] Team: supply the real passages in `src/constants/passages.ts` (the AC-5 test checks them). Twelve is fine. The architecture holds up to a few hundred. Past that, move them to a JSON file loaded on demand.
- [ ] PostHog: any insight that filters `mode_available` on an exact `modes` list needs `word_rush` added once this ships (the shape is unchanged, AC-25).
- [ ] After a week of play, check `game_over` for `word_rush` by `passage_id` to spot passages that are much slower or less accurate than the rest.
- [ ] Retune `WORD_POINTS_PER_CHAR` (0.4 today) from analytics once real runs come in, as with the Syntax Rush difficulty tuning.
- [ ] `/sync`: specs 0002 (AC-21) and 0004 (AC-3, a test scenario) and `AGENTS.md` still say "Back to LiveCode" for the other Game Over screens, which now read "Back to Menu" in code.
- [ ] Later (out of scope here): the result card and image sharing for Word Rush, a hero and card picture (add it as `background` in `games.ts`), a mute toggle, and any leaderboard.
- [x] On accept: add "Amended by 0005" lines to specs 0002 (AC-23) and 0004 (AC-8, AC-10, AC-13, AC-14, AC-20, AC-22) (done 2026-11-30).
- [ ] `/sync` after build (see Neutral above).
