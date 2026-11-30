# Verify: Word Rush · spec 0005 · updated 2026-11-30
_Steps derived from spec 0005 acceptance criteria and its Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

Note: `WORD_POINTS_PER_CHAR` is 0.4 and points are `Math.round(correctChars × 0.4)` (spec AC-18, amended 2026-11-30). The results screen's second button reads "Back to Menu", matching the other two Game Over screens (spec AC-20).

## UI / manual
- [ ] Desktop (window at least 1024 px, mouse): Home shows a Word Rush hero slide and card with the new tagline; the card shows "Best – WPM" on a fresh device → AC-1, AC-21
- [ ] Press the Word Rush card → the typing screen opens (DOM text, no canvas), "Start typing" shows, caret blinks before the first key → AC-1, AC-7, AC-8, AC-10
- [ ] Type a correct word, then a wrong letter → correct text is bright, the wrong one is red and underlined, the caret moves on → AC-7, AC-12
- [ ] Type a wrong key where a space belongs → that space shows as a red block → AC-7
- [ ] Caret on a space → the next word gets the highlight; inside a word → that word is highlighted → AC-8
- [ ] Type `t` where the passage has `T` → counted wrong (case sensitive) → AC-12
- [ ] Backspace back through two words, including correct ones → allowed; progress number drops → AC-13
- [ ] Shift+Backspace deletes one character; Ctrl+Backspace (or Alt+Backspace) deletes back to the word start; Meta+Backspace does nothing → AC-11, AC-13
- [ ] Hold a letter key → only one character appears (repeats blocked); hold Backspace → keeps deleting → AC-11
- [ ] Press Tab while typing → focus does not move to the pause button; Enter does nothing → AC-11
- [ ] Press `/` and Space → no browser quick find, no page scroll → AC-11
- [ ] Turn Caps Lock on → "Caps Lock is on" shows; toggle it off while paused, resume → the note is gone → AC-14
- [ ] Switch to a Cyrillic layout and type → the character counts as wrong and "Switch to an English keyboard layout" shows for about 3 s, once per run → AC-14
- [ ] On a long passage (`long-mountains`), keep typing → the box never shows more than 5 lines, and the caret's line stays in view as it scrolls → AC-9
- [ ] Esc pauses (panel with Resume and Quit to Menu, passage dimmed); Esc resumes the same text; switching tabs or clicking outside the window pauses → AC-19
- [ ] Pause before the first key for 10 s, resume, type a short passage in about 10 s → the results time is about 0:10, never 0:20 and never negative → AC-16
- [ ] Pause mid passage for 10 s, then finish → the results time excludes those 10 s → AC-16
- [ ] Finish on a wrong final key → the run ends at once, with no Enter needed → AC-15
- [ ] Results: WPM large, accuracy %, time m:ss, "+N points", Best WPM, and a "New best" chip only when beaten → AC-20
- [ ] On the results screen, mash Space right away → nothing happens for 400 ms; no button is focused → AC-20
- [ ] Play Again → a different passage from the one just typed (repeat 5 times; no back to back repeat) → AC-6
- [ ] Quit to Menu mid passage → Total Score, Best WPM, Avg WPM and Avg Accuracy are unchanged → AC-18
- [ ] Back on Home: Total Score rose by exactly the points shown, ONCE (dev build, StrictMode on) → AC-16b, AC-18
- [ ] Your Progress shows Avg WPM and Avg Accuracy with the caption "From Syntax Rush and Word Rush"; a fresh browser profile shows "–" for both → AC-24
- [ ] Play a Syntax Rush run and type some keys → Avg WPM and Avg Accuracy change; a Syntax Rush run where you type nothing leaves them unchanged → AC-23
- [ ] Narrow window (under 1024 px) or a phone: the Word Rush slide and card are dimmed with "Word Rush needs a keyboard. Try it on a computer."; the Syntax Rush note still reads "Syntax Rush needs a keyboard. Try it on a computer." → AC-2
- [ ] Narrow window on the Word Rush results screen → Play Again is dimmed with the Word Rush note and does nothing → AC-2
- [ ] Classic Runner and Syntax Rush still start from the hero and cards and play as before; the hero still opens on Syntax Rush on a desktop → AC-3

## Value sourcing checks
- [ ] Passage: start 10 runs in a row → the store `passageId` never repeats back to back → `pickPassage(PASSAGES, previous)`
- [ ] Span states and caret come from `typed`: after a Backspace, the removed position is pending (muted) again → `charStates`, `typed.length`
- [ ] Word highlight follows `currentWordRange`: caret on the space after a word highlights the next word
- [ ] HUD "x / N" equals typed characters, not key presses (type 3 wrong keys, backspace 3 → back to the same number) → `typed.length`
- [ ] Caps Lock note follows the latest keydown or keyup, in playing and paused
- [ ] Active seconds: a pause that began before the first key subtracts nothing; one after it is subtracted (pause/resume times come only from the store status subscription)
- [ ] Finish fires once: in a dev build, PostHog debug (or a breakpoint in `trackWordGameOver`) shows exactly one `game_over` per passage
- [ ] Points: a passage finished with 273 correct characters gives +109 (`Math.round(273 × 0.4)`); 274 gives +110
- [ ] isNewBest and bestWpm: a WPM equal to the stored best shows no "New best" chip; a higher one shows it and Best equals this run's WPM
- [ ] Typing totals in `localStorage['livecode-game-typing-totals']` grow by `{ wpmChars: correctChars, seconds, correctKeys, totalKeys }` after a Word Rush run
- [ ] Syntax Rush run adds `{ wpmChars: correct, seconds: activeTime, correctKeys: correct, totalKeys: correct + wrong }`; a zero key run adds nothing
- [ ] Results time shows `floor(seconds)` as m:ss; Best WPM reads `lastWordResult.bestWpm`
- [ ] Card Best shows `wordBestWpm` with " WPM", or "–" while 0
- [ ] Avg WPM and Avg Accuracy follow `averageWpm` / `averageAccuracy` of `typingTotals` (corrupt the key by hand to `abc`, reload → both show "–")
- [ ] Gate note text comes from `keyboardGateNote(game.title)`; blocked click event comes from `game.id` (`word_rush_blocked_click` for Word Rush, `syntax_rush_blocked_click` for Syntax Rush)
- [ ] Analytics: `game_over` for Word Rush carries `mode: word_rush`, `score` = points, `wpm`, `accuracy`, `seconds` as a whole number, `passage_id`; `mode_available.modes` is `['classic','syntax_rush','word_rush']` on a desktop and `['classic']` on a narrow window

## Commands
- [ ] `npx tsc -b` → no errors → AC-26
- [ ] `npx vitest run` (from PowerShell) → all pass (482 at build time) → AC-5, AC-6, AC-11 to AC-13, AC-17, AC-18, AC-21 to AC-24, AC-26
- [ ] `npm run lint` → exit 0 (the existing `no-irregular-whitespace` warnings in `constants/game.ts` lines 1 to 56 predate this feature)
- [ ] `npm run build` → succeeds

## Acceptance-criteria coverage
- AC-1 card and hero start, tagline · AC-2 narrow window steps, gate note and event · AC-3 regression step · AC-4 and AC-5 `passages.test.ts` · AC-6 Play Again repeat step, store test · AC-7 to AC-10 typing screen steps · AC-11 key steps, `classifyWordKey` tests · AC-12 and AC-13 typing steps, engine tests · AC-14 Caps Lock and layout steps · AC-15 finish on wrong key · AC-16 pause timing steps, clock tests · AC-16b once only step, store double call test · AC-17 engine stats tests · AC-18 points and quit steps · AC-19 pause steps · AC-20 results steps · AC-21 best WPM steps and store test · AC-22 storage tests, corrupt key step · AC-23 Syntax Rush step, store tests · AC-24 panel step, progress tests · AC-25 analytics value sourcing step · AC-26 commands
