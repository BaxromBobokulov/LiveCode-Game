# Verify: Library mode · spec 0006 · updated 2026-12-04
_Steps derived from spec 0006 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Notes from the build (read these first)

These live only here, not in the code, so a fresh session knows them.

1. **O'tkan kunlar is short starter text, not full chapters.** The 3 chapters (`bob-25`, `bob-32`, `bob-45`) are excerpts of about 633, 401 and 202 characters, one paragraph each. They match `src/books/otgan-kunlar/otkan-kunlar-test.txt` exactly. The full chapters are still to come. They pass the AC-2 character check because they write oʻ and gʻ with the plain apostrophe `'`; `ʻ` (U+02BB) is rejected on purpose.
2. **Manual checks not done yet during the build:** the pass at 1024 px and 1440 px, phone width (the keyboard gate), the 30000 character speed check, and StrictMode sending exactly one `game_over` per chapter. Only a quick desktop check was done (about 1536 px wide): open Library from the card, Start, type with a mistake, reload, the exact place and the mistake came back, 12 points banked.
3. **Two small departures from the spec's API sketch:**
   * `applySave(entry, book, snapshot)` takes the book, not one chapter, so it can spot an unknown or edited chapter (AC-16) and count from zero.
   * `DashboardNavContext` lives in `src/features/dashboard/DashboardNavContext.ts`, not inside `DashboardShell.tsx`, to avoid a circular import.
4. **`AGENTS.md` is not synced yet.** `/sync` should add: the fourth mode, the two storage keys in Persistence and Reset, the `library` analytics mode and events, the shared `TypingScreen`, the Library view that is not a nav item, and the Library exception to "a quit run is thrown away" (Library quits are saved).

## UI / manual

Desktop, keyboard gate passing, unless noted. Start from a clean `localStorage` for a predictable run.

- [x] Home shows a fourth hero slide and card "Library" after Word Rush; the hero button reads "Open Library"; the card shows "0 / 5 books finished" → AC-3, AC-22
- [x] Press the Library card (and, separately, the hero button): the Library view opens inside the dashboard, no run starts, Games is marked current in the sidebar and the bottom bar, the screen reader `h1` reads "LiveCode Runner, Library" → AC-4, AC-5
- [ ] Library view (amended 2026-12-05): the carousel shows the "Library" heading with no "N of 3 reading slots used" counter and no "Continue reading" row, even with books in progress; opening a book shows the counter ("0 of 3 reading slots used") in the header of its chapter list; with 3 books in progress, a fourth book's chapter list dims its main button and shows the 3 book note → AC-6, AC-8
- [x] Start O'tkan kunlar: the label reads "O'tkan kunlar · 25. Unutmaysizmi?.. (1 of 3)" and "Start typing" shows → AC-7, AC-10, AC-11
- [x] Type with a Uzbek layout apostrophe (`ʻ` or `’`): it is placed as `'` and counts as correct → AC-12
- [x] Type a Cyrillic letter in this `uz` book: the hint "Switch to an English or Uzbek Latin keyboard layout" shows once for about 3 s, and the letter counts as wrong → AC-12
- [x] Type halfway with one mistake, wait more than 5 s, then close the tab. Reopen, open Library, Continue: the same text and the mistake are on screen, the caret line is the second visible line (no animation), "Continue typing" shows until the first key, and Backspace reaches the mistake → AC-13, AC-14, AC-27
- [x] Pause (Esc), then "Save and Quit": you land on the Library view (not Home), the row shows the book bar and "Chapter 1 of 3 · 25. Unutmaysizmi?.. · P%", and Total Score is already higher → AC-5, AC-6, AC-14, AC-17
- [x] Finish chapter 1 across two sessions: the results show the combined time, WPM and "+N points" with N = round(chapter length × 0.4), the book bar and "Chapter 1 of 3 done"; buttons ignore presses for 400 ms and none is focused; Next chapter starts chapter 2 → AC-15, AC-17
- [x] A placeholder book with several paragraphs: each paragraph is its own block with a blank line between, the joining space shows as a muted `↵`, disappears when typed right, and shows as a red block when typed wrong → AC-26
- [x] At a `↵`, press Space → the `↵` turns into the red block and accuracy drops; press Backspace, then Enter → the `↵` disappears and typing goes on in the next paragraph. Press Enter in the middle of a paragraph → nothing happens. In Word Rush, Enter still does nothing → AC-26 (amended 2026-12-05)
- [x] Resume a Library save made before 2026-12-05 that is past a paragraph break → the break shows as typed right (no red block) → AC-26 (amended 2026-12-05)
- [x] Start 3 books: every other Start and Read again button is dimmed, still reachable with Tab, has the note "3 books in progress. Finish or abandon one to start this.", and pressing it does nothing → AC-8
- [x] Abandon one: the inline confirm opens under that row with focus on Cancel; opening another row's confirm closes the first; "Yes, abandon" removes it, focus moves to that book's Start button in All books, "<title> abandoned." shows for 4 s, the slot count drops, and a 4th book can now start → AC-8, AC-9
- [x] Type a `ru` book (Рассказы) with an English layout: the hint "Switch to a Russian keyboard layout" shows → AC-12
- [x] Finish every chapter of one book: the results show "Book finished!", the medallion, "Badge earned" and a single Back to Library; the card shows "1 / 5 books finished"; Settings shows the Library Badges group between Game Experience and Progress & Data, "1 of 5 earned", the medallion with ring and "Finished <Mon D, YYYY>" plus "<wpm> WPM · <accuracy>%" → AC-15, AC-17, AC-18, AC-19, AC-22
- [x] Read again the finished book and finish it: "Finished again" shows and the badge date and stats do not change → AC-15, AC-17
- [x] Settings, Reset Progress: the text mentions Library books and badges; after confirming, Library progress, badges and the card count are all zero, and the sound setting is kept → AC-20
- [x] Your Progress caption reads "From Syntax Rush, Word Rush and Library", and Avg WPM and Avg Accuracy move after Library typing → AC-21
- [x] Phone width (or a window narrower than the gate): the Library card and hero are dimmed with "Library needs a keyboard. Try it on a computer.", and a press sends only `library_blocked_click` → AC-4, AC-24
- [x] Dev with StrictMode on (and a PostHog key, or a spy on `capture`): one chapter end sends one `game_over` with `mode: 'library'`, `book_id`, `chapter_id`; the last chapter also sends one `library_book_finished`; Save and Quit and the 5 s saves send nothing; Total Score matches the chapter points exactly → AC-14, AC-15, AC-24
- [x] Performance: put a 30000 character chapter in a book temporarily; it mounts without a visible delay and typing feels as quick as Word Rush → AC-26
- [x] Word Rush still plays exactly as before: "Start typing", the layout hint, pause, Quit to Menu throws the run away → AC-11
- [x] Layout check at 1024 px and 1440 px: Library view, results screen and the Settings shelf (3 and 5 columns) look right → AC-6, AC-17, AC-18
- [x] Settings shelf at 1024 px shows 3 columns with nothing wrapped; at 1280 px it shows 5 → AC-18
- [x] Finish a book: the results show a clear gap between "Book finished!" and the title → AC-17
- [x] Hero carousel: press Play Now right after an automatic slide change and nothing happens; after a manual slide change it launches at once → [0004 AC-10](../0004-dashboard-shell/index.md) (amended 2026-12-04)

### Value sourcing checks (one per source in the spec's table)

- [x] Slot counter and Start disabled follow `inProgressIds` and `canStartBook`: put a progress entry for an unknown id in `livecode-game-library`; it does not count and is not shown → AC-8, AC-16
- [x] Resume state comes from the saved entry: edit the saved `length` to a wrong number; that chapter restarts empty, the book stays in progress, points stay → AC-16
- [x] Unknown `chapterId` in storage: the book resumes at its first chapter, empty, never marked finished → AC-16
- [x] Points come from the high water mark: type 50 correct, delete 10, type them again, Save and Quit; Total Score rose by 20 only once → AC-14
- [x] Typing totals grow by deltas: Save and Quit twice in a row without typing; Avg WPM and Avg Accuracy do not change → AC-14, AC-21
- [x] Badge date is the local day: finish a book late in the evening in your timezone; the badge shows that day, not the UTC day → AC-15, AC-19
- [x] Chapter results use all sessions: the results time equals the sum of the active time of both sessions → AC-15, AC-17
- [x] Shell opens on Library only after a Library run: after a Word Rush run you land on Home; after a Library run, on Library → AC-5

## Commands

- [x] `npx vitest run` (from PowerShell, not Git Bash) → all test files pass (23 files, 586 tests at build time) → AC-25
- [x] `npx vitest run src/features/game/WordRushScreen.test.ts src/engine/wordRush.test.ts src/store/wordRush.test.ts` → pass unchanged → AC-11
- [x] `npx vitest run src/constants/books.test.ts` → every book, chapter and paragraph passes, including the real O'tkan kunlar text → AC-1, AC-2
- [x] `npx tsc -b` → no errors
- [x] `npx oxlint` → no warnings outside the old ones in `src/constants/game.ts`
- [x] `npx vite build` → builds

## Acceptance criteria coverage

- AC-1, AC-2: `books.test.ts`, `library.test.ts`; Commands
- AC-3, AC-4: `games.test.ts`; UI steps 1, 2, phone width
- AC-5: UI step 2, Save and Quit step, value check "shell opens"
- AC-6: Library view step, Save and Quit step
- AC-7: Start step; store tests
- AC-8, AC-9: 3 books and Abandon steps; `library.test.ts`, `store/library.test.ts`
- AC-10, AC-11: Start step, Word Rush step; Word Rush tests unchanged
- AC-12: apostrophe, `uz` hint and `ru` hint steps; `library.test.ts`
- AC-13, AC-27: resume step; `LibraryScreen.test.ts`
- AC-14: resume, Save and Quit, StrictMode and value checks; `LibraryScreen.test.ts`, `store/library.test.ts`
- AC-15, AC-17: chapter and book finish steps; `store/library.test.ts`
- AC-16: value checks; `library.test.ts`, `store/library.test.ts`
- AC-18, AC-19: Settings shelf step; layout check; 1024 px and 1280 px shelf step
- AC-20: Reset step; `resetProgress.test.ts`, `libraryStorage.test.ts`
- AC-21, AC-22: caption, averages and card steps
- AC-23: `libraryStorage.test.ts`
- AC-24: StrictMode analytics and phone width steps
- AC-25: Commands
- AC-26: paragraph step, performance step; `LibraryScreen.test.ts`
