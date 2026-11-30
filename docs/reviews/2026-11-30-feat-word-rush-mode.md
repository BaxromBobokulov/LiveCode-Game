# Review, feat/word-rush-mode, 2026-11-30

**Reviewed by**: Sonnet 5.5 (author on a different model)
**Scope**: 36 files, branch vs origin/main (merge base e6c472d) plus one uncommitted docs change
**Verdict**: Approve with nits

## Summary
Adds Word Rush, a DOM typing test with its own pure engine file, a shared store, running typing totals (Avg WPM / Avg Accuracy), and a three way mode switch. The code follows spec 0005 closely: finish detection is in the keydown handler (not a reducer), pause time comes only from the store subscription, storage and analytics never throw, and Classic files are untouched. `npx vitest run` from PowerShell passes (16 files, 482 tests). No blockers or majors. The one real defect worth fixing is the passage box scroll alignment.

## Minor
### 🟡 Passage scroll uses the inline span height as line height, so lines are clipped, `src/features/game/WordRushScreen.tsx:209`
**Problem**: `lineHeight = caretEl.offsetHeight` is the content area of an inline span (about 34px at text-3xl), but the real line box is `LINE_HEIGHT_EM` (1.7em, about 51px). `caretEl.offsetTop` is also the content top, which sits about half the leading (about 8px) below the line top. The scroll target `top - lineHeight` therefore lands about 25px short of a line boundary: the line above the caret is cut roughly in half at the top edge, and a sliver of a sixth line shows at the bottom. The same wrong value is used in the out-of-view test. The caret always stays visible, so this is cosmetic, and it only appears on passages long enough to scroll (the long placeholders at sm:text-3xl).
**Why it matters**: AC-9 says the box shows at most 5 lines; half-clipped text on every scroll looks like a bug. The reported smooth-scroll lag in a throttled window is a separate, harmless effect (repeat `scrollTo` calls go to the same target).
**Suggested fix**: Compute the line height once from the box (`parseFloat(getComputedStyle(box).lineHeight)`, or `LINE_HEIGHT_EM` times the computed font size) and align the target to `Math.floor(top / lineHeight) * lineHeight - lineHeight`, or use `caretEl.getBoundingClientRect()` against the box rect.

### 🟡 No component level test for the finish-once and pause-clock wiring, `src/features/game/WordRushScreen.tsx:83`
**Problem**: AC-16b and AC-16 live in the handler and the store subscription. The engine and store halves are tested (including a double `endWordGame` call), but nothing exercises the handler (Esc, blocked keys, finish once under StrictMode double effects).
**Why it matters**: A regression here (double points, double `game_over`) would pass the suite. Covered today only by manual verify.
**Suggested fix**: Add one jsdom or happy-dom test that mounts the screen, types a short passage with StrictMode, and asserts one store end call; or extract the handler's decision logic into a pure function.

### 🟡 Caps Lock note hides the layout hint, `src/features/game/WordRushScreen.tsx:160`
**Problem**: The hint line is a single slot with Caps Lock first. A non ASCII key typed with Caps Lock on shows only "Caps Lock is on", and the layout hint is shown at most once per run and then expires after 3 s unseen.
**Why it matters**: The player on a Cyrillic layout with Caps Lock on never learns the real cause. Rare combination.
**Suggested fix**: Prefer the layout hint while its 3 s timer runs, or show both.

## Nits
- ⚪ `src/features/dashboard/GameCard.tsx:94`, `game.id === 'word-rush'` is checked twice in render and again in the selector; a small per game "best label" lookup would read cleaner.
- ⚪ `src/features/game/WordRushResults.tsx:7`, Word Rush imports `useCanPlaySyntaxRush` and a `Syntax` named hook; the name now misleads (spec mandates the reuse, so only a later rename).
- ⚪ `src/lib/storage.ts:123`, `ZERO_TOTALS` is a shared object returned from `getTypingTotals`; safe today (all updates build new objects) but a frozen object or fresh copy avoids a future aliasing bug.
- ⚪ `src/assets/game/word-rush-hero.png`, a 2.5 MB source PNG is committed beside the 90 KB webp. Matches the existing heroes, but it grows the repo; consider keeping sources outside `src`.
- ⚪ `AGENTS.md` still says "Back to LiveCode" for the Game Over buttons; already listed in the spec follow-ups for `/sync`.

## Strengths
- Finish handling matches AC-16b exactly: state lives in handler locals, the store is called once behind a `finished` flag, and `endWordGame` also guards on `status`/`mode`, so StrictMode and stray repeats cannot double points.
- `classifyWordKey` and the typing reducers are small, pure and well tested (AltGr, Mac Alt+Backspace, Meta, repeats, Tab, dead keys); pause time uses one source (the status subscription) and never goes negative.
- Storage and analytics keep the never-throw rule, validate stored totals strictly, and the Game Over input lock (no autofocus, 400 ms) is preserved on the new results screen.

## Test coverage
Strong for the engine (`wordRush.test.ts`), passages rules, progress math, storage validation, and store behavior (start, end, best, quit adds nothing, double end, totals across both modes, `endSyntaxGame` with and without a run). `games.test.ts` was edited only where the spec says. Gaps: `WordRushScreen` (handler, caret scroll, pause panel) and `WordRushResults` (input lock, gated Play Again) have no automated test; `useGameLaunch` event selection by `game.id` is also untested. These rely on `/check verify`, whose unchecked items (Syntax Rush totals, narrow window gate, blocked click event, `isNewBest` equal case) remain open.
