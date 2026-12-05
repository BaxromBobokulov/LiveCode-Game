# Verify: library chapter list · spec 0008 · updated 2026-12-05
_Steps derived from spec 0008 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Setup: run `npm run dev` on a desktop browser at 1024 px and 1440 px wide. To get a book in the middle, either type through a few chapters, or seed `livecode-game-library` in DevTools with a valid entry (chapter id, the chapter's `length`, `typed` no longer than it).

## UI / manual
- [ ] Open Library from its game card → the carousel shows; its one button reads "Open book" → AC-3, AC-5
- [ ] At phone width (keyboard gate failing), "Open book" still opens the chapter list; the list's main button and rows are dimmed with the keyboard note → AC-3, AC-8, AC-11
- [ ] Open a book in progress at chapter 20 of O'tkan kunlar → chapter 20 is highlighted with "In progress · P%" and sits near the middle of the screen; 1 to 19 read "Read again"; 21 to 57 show only "Chapter N" and a lock; focus is on the book title heading → AC-1, AC-6, AC-9, AC-10
- [ ] At 1024 and 1440 px wide, scroll a 57 chapter book to the end → only the chapter list scrolls, the page does not, the book panel and the "Chapters" heading stay in place; at a short window (about 560 px tall) the book panel scrolls inside itself and Abandon is reachable; a 3 chapter book shows a short card with no scrollbar; below 1024 px everything scrolls with the page → AC-9
- [ ] Row titles never repeat the number ("Yusufbek hoji", not "17. Yusufbek hoji"); locked rows are skipped by Tab and no locked title appears anywhere in the page (search the DOM) → AC-9
- [ ] Header shows title, author, language chip, "Chapter 20 of 57", the whole book percent and bar, "Continue chapter 20" and Abandon → AC-7, AC-8, AC-12
- [ ] "All books" returns to the carousel focused on the same book; opening another book starts at the top of the page → AC-4
- [ ] A new placeholder book: "3 chapters", "Start reading", chapter 1 "Up next", chapters 2 and 3 locked, no padlock on the cover → AC-1, AC-7, AC-8, AC-9
- [ ] A finished book not being read: Finished chip, "Finished · all M chapters open", every row "Read again", main button "Read again from the start" → AC-1, AC-7, AC-8
- [ ] With 3 books in progress, open a fourth finished book: "Read again from the start" is disabled with the 3 book note, but its chapter rows still start replays → AC-8, AC-11, AC-13
- [ ] Press a done row → "Opening..." on that row, then the typing screen for that chapter starting empty ("Start typing") → AC-13
- [ ] In a replay, Esc shows "Quit to Chapters" (not Save and Quit); quitting lands on that book's chapter list, the saved place and its percent unchanged, Total Score higher by the points typed → AC-5, AC-14
- [ ] Finish a replay of chapter 19 while the place is in chapter 20 → results read "Chapter 19 of 57, read again", buttons "Continue chapter 20" and "Back to chapters"; Continue resumes at the exact saved letter ("Continue typing") → AC-15, AC-16
- [ ] Finish a replay where the next chapter is also done → the button reads "Next chapter" and starts a replay of it; finishing the book's last chapter as a replay shows no next button, no "Book finished!", and the badge is unchanged in Settings → AC-15, AC-16
- [ ] Finish a chapter in a saved read → results still show "Next chapter" and "Back to chapters"; Back lands on the chapter list with the next chapter now current → AC-5, AC-16
- [ ] Abandon from the list header → confirm with Cancel focused; "Yes, abandon" resets the list (chapter 1 "Up next", rest locked; or all open for a finished book), focus moves to the main button, "<title> abandoned." shows for 4 s, the slot counter drops by one → AC-12
- [ ] With a network failure on a chapter chunk (DevTools offline), pressing a row shows the load error under the main button and nothing starts → AC-13
- [ ] DevTools Network or PostHog debug: a replay sends `game_start` with `replay: true, resumed: false`, its end sends `game_over` with `replay: true`, and never `library_book_finished` → AC-17

## Value sourcing checks
- [ ] Row status follows the saved chapter, not typed text: an entry at chapter 1 with nothing typed shows 1 current and nothing done → AC-1
- [ ] A stale saved chapter id (edit `chapterId` in storage to an unknown id) shows chapter 1 current and the rest locked → AC-1
- [ ] "In progress · P%" equals the chapter percent rounded down (2811 of 6694 typed shows 41%) → AC-9
- [ ] The replay results bar shows the book's saved progress, not the replayed chapter's position → AC-15
- [ ] Coming back from a run opens the list of `libraryBookId`; opening Library from the card later in the same session shows the carousel → AC-5

## Commands
- [ ] `npx vitest run src/engine/library.test.ts` (from PowerShell) → the `chapterStatuses and chapterAction` cases pass → AC-1, AC-2, AC-18
- [ ] `npx vitest run src/store/libraryReplay.test.ts src/features/game/LibraryScreen.test.ts` → replay cases pass → AC-13, AC-14, AC-15, AC-18
- [ ] `npm run build` → typecheck, build and the book bundle check pass

## Acceptance-criteria coverage
- AC-1, AC-2: engine tests + status steps · AC-3 to AC-6: navigation steps · AC-7 to AC-12: list content steps · AC-13 to AC-15: replay steps + store tests · AC-16: results steps · AC-17: analytics step · AC-18: the Commands section
