# 0005. Word Rush typing test mode: rationale

## Context

The dashboard (spec 0004) already shows a Word Rush card and hero slide in a "Coming Soon" state. The two shipped modes, Classic Runner and Syntax Rush, are both canvas games with a `requestAnimationFrame` loop, obstacles, and physics or movement. Word Rush is a different kind of game: a classic typing test where the whole screen is text, nothing moves on its own, and the run ends when the passage is done, not when you fail.

Several product decisions were fixed before this spec: original team written passages, no timer, no lives, mistakes never block, unlimited Backspace, WPM and accuracy at the end, random passages with no immediate repeat, points into the existing Total Score, quit counts for nothing, and a Your Progress panel with Avg WPM and Avg Accuracy across both typing modes.

Forces: `AGENTS.md` asks for the smallest thing that works, plain objects and pure functions in `src/engine/` that can be tested without a DOM, no new libraries without approval, all `localStorage` access through `storage.ts` (never throwing), and the Game Over input lock kept. The Syntax Rush keyboard gate exists because phone typing is unreliable. Syntax Rush never saved WPM or accuracy (0002 AC-23), so the progress averages have no history to start from. Spec 0004 was careful not to reset existing players' Total Score when it added a new key, and the same care applies here.

Not deciding means /develop has to guess the formulas, which is the part players will compare and argue about, and the progress averages could quietly mean different things in different places.

## Options considered

### A. Rendering

**Option 1: DOM, one span per character (chosen).**
- Pros: the browser handles line wrapping, fonts, high DPI, and zoom. Character states are Tailwind classes. Screen readers and text sizing work. No loop, so the CPU sleeps between key presses.
- Cons: looks and feels different from the two canvas modes. Rendering up to 400 spans again on every key needs a little care (one ref, no store writes per key).

**Option 2: Canvas, like the other modes.**
- Pros: visual consistency with Syntax Rush; could reuse its bug art and particles later.
- Cons: you hand roll word wrapping, caret drawing, font metrics, scrolling, and DPR (device pixel ratio) scaling. Text on canvas is invisible to screen readers. Much more code for a screen with no motion.

**Option 3: DOM text over a decorative canvas background.**
- Pros: text is easy and the screen still feels like "the game".
- Cons: two rendering systems on one screen for decoration only. Can be added later if the plain screen feels too flat.

### B. WPM

**Option 1: net, correct characters at the finish (chosen).** `(correctChars / 5) / minutes`.
- Pros: cannot be farmed by typing and deleting. Backspacing costs time, and leaving mistakes costs the numerator, so both choices show up honestly. It is the main WPM that typing test players know.
- Cons: differs slightly from Syntax Rush's correct keystroke WPM, so the combined average blends two close definitions.

**Option 2: gross, every character key.**
- Pros: simplest to count.
- Cons: mashing and deleting inflates it, so it rewards the wrong habit.

**Option 3: correct keystrokes (same as Syntax Rush).**
- Pros: one formula across both modes.
- Cons: type, delete, retype counts the same correct letter twice.

### C. Accuracy

**Option 1: keystroke accuracy (chosen).** `correctKeys / totalKeys`, deleted keys included, Backspace not counted.
- Pros: a fixed mistake still counts, which matches the decision that mistakes count against accuracy. It is the same formula as Syntax Rush, so the combined Avg Accuracy has one meaning.
- Cons: a player who fixes everything still sees under 100%, which may surprise some beginners.

**Option 2: final text accuracy.** `correctChars / passage length`.
- Pros: rewards fixing mistakes.
- Cons: fixing everything gives 100% every time, so accuracy stops measuring how carefully you typed.

### D. Average storage

**Option 1: all time running sums, weighted (chosen).** One JSON key `{ wpmChars, seconds, correctKeys, totalKeys }`.
- Pros: fixed size forever. Short runs weigh little, so a 3 second Syntax Rush death barely moves Avg WPM. Adding a run is four additions. A corrupted key is easy to treat as zeros.
- Cons: moves slowly after many runs, so recent improvement shows late. A bad value cannot be taken back out.

**Option 2: last 10 runs, simple mean.**
- Pros: shows recent progress quickly.
- Cons: a list to validate and trim. One junk run counts as much as a two minute passage.

**Option 3: all time mean of per run values.**
- Pros: easy to explain.
- Cons: same short run skew as Option 2, with none of its responsiveness.

**Seeding**: no option can seed honestly. Syntax Rush never stored per run stats, and nothing on the device holds them, so the averages start empty and show `–`. Total Score and every best key are left untouched.

### E. Code structure

**Option 1: own screen and engine file, shared store (chosen).** Same shape as Syntax Rush (0002): `WordRushScreen`, `WordRushResults`, `engine/wordRush.ts`, plus a `mode` value and a few store fields.
- Pros: Classic and Syntax Rush stay untouched apart from one call site. The engine file is small enough to read in one sitting.
- Cons: some repetition with Syntax Rush (pause panel, results layout, input lock), copied rather than shared.

**Option 2: a shared typing engine for both typing modes.**
- Pros: one key classifier and one stats module.
- Cons: the two modes disagree on the details that matter (Space, Backspace, case, repeats, non Latin keys), so the shared code would be all flags. `AGENTS.md` says to refactor only when repetition actually hurts.

## Rationale

The DOM is the right tool because this screen is text and nothing else. `AGENTS.md` already splits the app this way: canvas for the moving game world, DOM for chrome. A passage behaves like chrome. Choosing canvas would mean writing a small text layout engine to look consistent, which goes straight against "keep the implementation simple". The run's state still follows the engine rule: plain data changed by pure functions in `engine/wordRush.ts`. The component keeps it in a ref, like the canvas modes, and mirrors it into React state because the DOM needs a render per key anyway (keys arrive at most about 10 times a second). The finish is detected in the keydown handler, not in a reducer or state updater. React StrictMode runs those twice in dev, which would add the points twice and send two `game_over` events. (This point came from the cross check.)

The formulas were picked so that no number can be gamed and each one means what a player expects. Net WPM and keystroke accuracy together make the two honest choices visible: fixing a mistake costs time, leaving it costs characters, and either way the original slip lowers accuracy. Points use the same exploit free count (correct characters at the finish) for the same reason. Using keystroke accuracy also matches Syntax Rush exactly, which is what makes a combined Avg Accuracy meaningful. WPM can't be fully matched without changing Syntax Rush's shipped formula, so the small difference is documented instead.

Weighted running sums fit the codebase's storage style (small, fixed size values read through `storage.ts`, never throwing) and handle Syntax Rush's very short runs without special rules beyond "no counted key, no contribution". The Syntax Rush side is cheap because `SyntaxRushCanvas` already counts correct keys, wrong keys, and active time. It just never passed them on. Reusing the desktop gate keeps one rule for "needs a keyboard" across the dashboard. Phone soft keyboards autocorrect and auto capitalize, which would make WPM and accuracy noise.

Passages ship as a plain array in the Word Rush code. At 12 passages of up to 400 characters this is under 5 KB. The passage count would only change the architecture in the hundreds, where a lazily loaded JSON file would be better. The character set leaves out quote marks for the same reason Syntax Rush does: on US International and similar layouts they are dead keys, and the player would see a wrong character they never meant to type.

## Out of scope (from the request)

Leaderboard or any backend, a mute toggle, Word Rush result image sharing (the Classic and Syntax result card mechanism can be reused later), and the hero and card background picture (added later as `background` in `games.ts`, like the other two modes).
