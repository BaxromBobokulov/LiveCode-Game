# 0006. Library mode: resumable book typing

**Date**: 2026-12-04
**Status**: Accepted
**Amends**: [0004](../0004-dashboard-shell/index.md) AC-13 (a fourth game entry, which opens a view instead of starting a run). [0005](../0005-word-rush-mode/index.md) AC-24 (Avg WPM and Avg Accuracy now cover three modes; the caption changes) and its `WordRushScreen` structure (its typing body moves into a shared `TypingScreen`, with no change in behavior).
**Amended**: 2026-12-04, resume model: books are split into their real chapters (made of paragraphs) instead of short passages. Your exact place, including the typed text, is saved during typing and when you leave, and you resume at that exact character. Points and typing totals are added at every save, never twice for the same characters. The chapter end is still where results are shown. AC-1, AC-2, AC-6, AC-9 to AC-17, AC-23 to AC-25 changed; AC-26 and AC-27 are new. The badge and the 3 book limit are unchanged. Also 2026-12-04: AC-18's shelf is 3 columns at `lg` and 5 at `xl` (it said 5 at `lg`). 2026-12-05: AC-6, the book carousel no longer shows the slot counter or the "Continue reading" row; the counter shows only on a book's chapter list (spec 0008). Also 2026-12-05: AC-2, a chapter over the length limit is split into parts automatically when the app is built, with a fixed scheme for part ids and titles, and part ids are permanent once shipped (*Long chapters* under AC-2). The source file is never split by hand. Also 2026-12-05, spec drift cleanup: AC-1 gains its "Amended by 0007" pointer; AC-2 says the text cleanup is automatic (`sourceParagraphs`), not a curator's job; AC-3 records the Library hero art and its first place in `GAMES`; the Follow-up list marks hero art, cover art and the 0004/0005 pointer lines done, and the Navoiy item becomes a general license check.
**Amended by**: [0007](../0007-lazy-book-text/index.md) (AC-1 data shapes and where real text lives, AC-2 the text check loads each chapter, AC-7 Start, Continue and Read again load the chapter first)

## Summary

Library is a fourth typing mode. You type through whole books (classic texts in Uzbek, English or Russian, each in its original language), chapter by chapter, following each book's own chapters. You can stop at any character. Your exact place and what you typed are saved, and next time you continue from that exact spot. You may have up to 3 books open at once. Finishing a book earns a badge, shown on a new shelf in Settings. Points (0.4 per correct character, as in Word Rush) and the shared Avg WPM and Avg Accuracy are added each time your place is saved, so time you spend typing always counts. Each finished chapter gets a results screen. The typing reuses Word Rush's engine through a shared screen.

## Requirements

**User stories**:
- As a student on a break, I want to type through a real book a few minutes at a time and stop whenever my break ends, without losing a single character.
- As a returning player, I want to continue exactly where I stopped, with my text and mistakes still on screen.
- As a reader, I want a badge for each book I finish, so I have something to show for it.
- As a player who started too many books, I want a clear way to drop one, so I can start a new one.

**Acceptance criteria**:

Books and chapters
- **AC-1** (amended): Books live in `src/constants/books.ts` as `BOOKS: readonly Book[]`, each `{ id: string; title: string; author: string; language: 'en' | 'ru' | 'uz'; color: BadgeColor; chapters: readonly Chapter[] }`, with `Chapter` = `{ id: string; title: string; paragraphs: readonly string[] }` and `BadgeColor` = `'accent' | 'gold' | 'violet' | 'teal' | 'success'`. Chapters are typed in array order, and follow the source's own chapter division. A chapter's typing text is `chapterText(chapter)` = its paragraphs joined by one space. This spec ships the 5 working books under *Working book list*. O'tkan kunlar has real text from the book: `OTKAN_KUNLAR_CHAPTERS`, 3 chapters (`bob-25`, `bob-32`, `bob-45`) of one paragraph each, short excerpts until the full chapters arrive. The other 4 books each have 3 placeholder chapters of 4 paragraphs made by `placeholderChapters(title, language, 3, 4)` (templates under *Placeholder text*). Real text later replaces a book's `chapters:` value with a literal array in that file, and no other code changes.
  - **Amended by [0007](../0007-lazy-book-text/index.md)**: `Chapter` with `paragraphs` is replaced by `ChapterMeta` (`{ id, title, length }`), and `Book` gains `coverImage?` and `loadChapter(chapterId)`, which loads the paragraphs on demand. Real text lives in `src/content/books/<book-id>.json`, read by a Vite plugin, not as a literal array in `books.ts`; a book becomes real by changing its line to `...bookContent('<book-id>')`. `chapterText` and `paragraphStarts` take the paragraphs. O'tkan kunlar (57 chapters) and Kecha va kunduz (20 source chapters, served as 25 with parts) now have full real text; the `bob-25`, `bob-32`, `bob-45` excerpts are gone.
- **AC-2** (amended): A Vitest test checks every book: at least 5 books; book ids unique, non empty, and in `kebab-case`; colors unique; at least 1 chapter; chapter ids unique within the book and non empty; every chapter has at least 1 paragraph, and `chapterText` is 100 to `LIBRARY_MAX_CHAPTER_CHARS` (30000) characters long. It also checks every paragraph with `libraryTextProblems(text, language)`: non empty; no leading or trailing space, no two spaces in a row, no line break; and only the characters allowed for the book's language:
  - `en` and `uz`: `A` to `Z`, `a` to `z`, `0` to `9`, space, `. , ? ! : ; -`, and the plain apostrophe `'` (Uzbek writes oʻ, gʻ and the tutuq belgisi with it).
  - `ru`: `А` to `Я`, `а` to `я`, `Ё`, `ё`, `0` to `9`, space, `. , ? ! : ;` and `-`. No Latin letters and no apostrophe.
  - Never allowed: `"`, `«`, `»`, curly quotes, `ʻ`, `ʼ`, backtick, an em dash or en dash, or `…`. Real text is not rewritten by hand: `sourceParagraphs` in `src/engine/bookText.ts` cleans the source when the app is built (an em dash becomes `-`, quote marks and the dialogue dash at the start of a line are dropped, `…` becomes `...`, Wikisource footnotes are removed). This test only catches what that cleanup misses, such as `ʻ`, which it leaves alone; fix those in `sourceParagraphs`, not in the source file.
  Chapter titles are display only and are not checked against the character set. Word Rush's `PASSAGES` and its rules (0005 AC-5) do not change.

  **Long chapters** (2026-12-05). The limit above applies to what the player types, not to the source file. A source chapter whose cleaned text is longer than `LIBRARY_MAX_CHAPTER_CHARS` is split into parts when the app is built, by the Vite plugin (`vite/libraryBooksPlugin.ts`, using `splitParagraphs` in `src/engine/bookText.ts`). The source JSON keeps the book's real chapters, exactly as published, and is never split by hand. This scheme is binding for every book, now and later:
  - **How many parts**: the fewest parts that each fit the limit. Cuts fall only between paragraphs, and the parts come out about the same length. A single paragraph longer than the limit fails the build, since no cut could fix it.
  - **Part ids**: `<chapter id>-<n>`, with `n` counting from 1. Source chapter `bob-10` in 4 parts becomes `bob-10-1`, `bob-10-2`, `bob-10-3`, `bob-10-4`, and `bob-10` itself is no longer served. A chapter that fits keeps its own id. If a part id equals another chapter's id, the build fails.
  - **Part titles**: `<chapter title>, <part label>`, where the label follows the book's `language`: `uz` gives `<n>-qism`, `en` gives `part <n>`, `ru` gives `часть <n>` (a file with no `language` uses English). So "10-bob" becomes "10-bob, 1-qism".
  - **Chapter titles**: the plugin shows a numbered chapter as `<number>. <title>` ("1. Otabek Yusufbek Hoji O'g'li"), except when the title already starts with its own number, as in "1-bob", which stays as written.
  - **Everywhere else a part is a normal chapter**: its own row in the chapter list, its own results screen, its own saved place, and its own length check (100 to the limit, like any chapter). Rows and "Chapter N of M" count list positions, so in Kecha va kunduz "10-bob, 1-qism" is chapter 11 of 25.
  - **Part ids are permanent once shipped.** Saved progress is keyed by chapter id, and a part id is a chapter id like any other. Where the cuts fall depends on the text and on `LIBRARY_MAX_CHAPTER_CHARS`, so for a book that has shipped, changing the limit, the cutting rule, the id pattern, or the text of a split chapter can rename parts or move their boundaries. A save in a part whose id is gone goes back to the book's first chapter, and a part whose length changed restarts from its first character (both per AC-16). Treat any of those changes like changing a chapter id: it needs a plan for existing saves first. Part titles are display only and may change freely.

Entry and the Library view
- **AC-3**: `games.ts` gains a fourth entry: `id: 'library'`, title "Library", category "Typing Games", tagline "Type your way through classic books, one chapter at a time.", `art: startMascot`, no `background` yet, `built: true`, `needsKeyboard: true`. It shows as a hero slide and a game card, after Word Rush. The hero's first slide rule (0004 AC-9) is unchanged.
  - **Amended 2026-12-05**: Library now has `background: libraryHero` with `backgroundScrim: 'strong'`, and it is the first entry in `GAMES`, so it shows first on the dashboard, not after Word Rush.
- **AC-4**: When the gate passes, pressing the Library hero button ("Open Library") or its card opens the Library view inside the dashboard. It does not start a run. `useGameLaunch` calls `openView('library')` from a small `DashboardNavContext` provided by `DashboardShell`. When the gate fails, the Library hero button and card follow the gated state of 0005 AC-2, with the note `keyboardGateNote('Library')`, and a press sends only `library_blocked_click`.
- **AC-5**: `DashboardShell`'s `View` gains `'library'`. Library is not a nav item: the sidebar and the bottom bar keep their 5 items, and while the Library view is open, Games is marked `aria-current="page"`. The screen reader `h1` reads "LiveCode Runner, Library". When the shell mounts and the store `mode` is `'library'` (so the player is coming back from a Library run, whether finished or quit), it opens on the Library view, not Home. Otherwise it opens on Home, as before (0004 AC-3).
- **AC-6** (amended): The Library view (`LibraryView.tsx`) shows the heading "Library", the line "Type classic books chapter by chapter. Your exact place is saved on this device.", a Back to Home button, and the counter "N of 3 reading slots used". Books are listed in two groups. "Continue reading" shows the books in progress, in `BOOKS` order, and is hidden when there are none. "All books" shows every book in `BOOKS` order, including the ones in progress. Each book row shows: a small medallion in the book's color (AC-19 look), the title, the author, a language chip ("English", "Русский", "O'zbek"), a "Finished" chip with a check if it has a badge, and its state:
  - **New** (not in progress, no badge): a "Start" button.
  - **In progress**: a progress bar over the whole book (`role="progressbar"`, value = characters typed in finished chapters plus `typed.length` in the current one, max = total characters of the book), the text "Chapter N of M · <chapter title> · P%" (P = `floor(100 × typed.length / chapter length)`), a "Continue" button, and an "Abandon" button.
  - **Finished, not in progress**: a "Read again" button.
  - **Amended 2026-12-05**: the book picker is now the carousel, with the chapter list behind it (spec 0008). The carousel shows neither the "N of 3 reading slots used" counter nor the "Continue reading" row. The counter shows only in the Library header while a book's chapter list is open. Apart from that counter, the slot limit shows only as the AC-8 note, under the dimmed Start reading or Read again from the start button on that book's chapter list.
- **AC-7**: Start, Continue and Read again call `startLibraryGame(bookId)`. Start and Read again first add the book to progress at the first chapter with nothing typed and zero totals (AC-11). Continue resumes at the saved place. All three are gated by the keyboard gate, read live, like Play Again (0005 AC-2).

The 3 book limit and abandoning
- **AC-8**: At most 3 books are in progress at once. Only entries whose id is in `BOOKS` count. While 3 are in progress, every Start and Read again button is `aria-disabled="true"`, dimmed and still in the Tab order, with the note "3 books in progress. Finish or abandon one to start this." under it. Pressing it does nothing and sends no event. `startLibraryGame` also refuses (no change, returns `false`) when the book is not in progress and 3 already are. Continue is never limited.
- **AC-9** (amended): Abandon opens an inline confirm under that book's row (`role="alertdialog"`), in the Reset Progress style from Settings: "Abandon <title>? Your place goes back to the start of the book. Points, averages and any badge stay." Cancel gets focus and closes it. "Yes, abandon" calls `abandonBook(bookId)`, which removes the book's progress entry (place, typed text, counters) and saves. Focus then moves to that row's Start or Read again button, and a `role="status"` line reads "<title> abandoned." for 4 s. Only one confirm is open at a time: opening another one closes the first.

Typing a chapter
- **AC-10** (amended): `startLibraryGame(bookId)` sets `{ status: 'playing', mode: 'library', score: 0, libraryBookId: bookId, lastLibraryResult: null }` in one `set` call. The chapter is the entry's `chapterId` in that book (or the first chapter when the id is unknown, AC-16). `App.tsx` mounts `LibraryScreen` while a run is `playing` or `paused` with `mode` `'library'`, and `LibraryResults` on `gameover`. Its mode checks become an explicit four way switch, so `'library'` never mounts a canvas or Word Rush component.
- **AC-11** (amended): The typing body of `WordRushScreen` moves into a shared `TypingScreen`. It covers the spans, caret, word highlight, 5 line scroll, HUD, pause panel, Esc and blur pausing, the Caps Lock note, timing, and the finish that fires once (0005 AC-7 to AC-19, AC-16b). Its props are `{ text, keyRules, label?, paragraphStarts?, resume?, quitLabel?, onSave?, onFinish }`:
  - `paragraphStarts`: the indexes in `text` where a paragraph begins (AC-26).
  - `resume`: `{ typed, correctKeys, totalKeys, seconds }` to start from instead of empty.
  - `quitLabel`: the pause panel's quit button text (default "Quit to Menu").
  - `onSave(snapshot)`: called with the current `ChapterSnapshot` per AC-14.
  `WordRushScreen` becomes a thin wrapper that passes only `text`, `WORD_RUSH_KEY_RULES` and `onFinish`, so today's behavior is kept exactly: no normalizing, a mismatch is any character code above 127, and the hint reads "Switch to an English keyboard layout". `LibraryScreen` passes `chapterText(chapter)`, `layoutRules(book.language)`, the label "<book title> · <chapter title> (N of M)", `paragraphStarts`, `resume` from the saved entry, `quitLabel` "Save and Quit", and `onSave`. Every existing Word Rush test keeps passing unchanged.
- **AC-12**: Library key rules (`layoutRules(language)`, pure):
  - `en`, `uz`: a typed `’`, `‘`, `ʻ`, `ʼ` or backtick is changed to `'` before `addChar`. A mismatch is a character (after that change) whose code is above 127. The hint reads "Switch to an English keyboard layout" for `en`, and "Switch to an English or Uzbek Latin keyboard layout" for `uz`.
  - `ru`: nothing is changed. A mismatch is a Latin letter `A` to `Z` or `a` to `z`. The hint reads "Switch to a Russian keyboard layout".
  - The hint shows for 3 s, at most once per run, as in 0005 AC-14. A mismatched character is still placed and counted. It is always wrong.
- **AC-13** (amended): Typing, Backspace, deleteWord, the finish, WPM, accuracy and points follow 0005 AC-11 to AC-18, using the same engine functions (`addChar`, `backspace`, `deleteWord`, `isFinished`, `correctChars`, `wordRushStats`, `wordRushPoints`), with three differences:
  - The run starts from `resume`: the saved typed text is on screen with its correct and wrong marks, and the caret sits after it.
  - Backspace and deleteWord may go back into text typed in an earlier session, as far as the chapter start.
  - Active seconds are `resume.seconds` plus this session's active time (0005 AC-16 clock).
  There is no bonus for finishing a chapter or a book.
- **AC-26** (amended 2026-12-05): Paragraphs. `chapterText` joins paragraphs with one space, and that joining space is a paragraph break: it is typed with **Enter**, not Space. At a break, `classifyBreakKey` turns Enter into the joining space (correct) and Space into `BREAK_MISTAKE` (wrong, like any other wrong key: it moves the caret on and Backspace removes it); a held Enter is blocked, and Enter with Ctrl, Alt or Meta is left alone. Everywhere else Enter stays ignored, and Word Rush (one paragraph, no breaks) and Syntax Rush are unchanged. The text, chapter lengths and saves keep the joining space, so a break typed with Space before this change still counts as correct when the save resumes. `paragraphBreaks(paragraphStarts(chapter))` gives the break indexes. On screen, each paragraph is its own block, with a blank line between paragraphs. The joining space is shown at the end of its paragraph as a small `↵` mark in the usual space styles: `text-muted` while pending, hidden when typed correctly, and the `bg-danger/40` block when typed wrong. The caret moves to the start of the next paragraph after it. `paragraphStarts(chapter)` gives the start index of each paragraph. Rendering: each paragraph is a memoized block. A paragraph with nothing typed and no caret renders as one muted text run, not one span per character. Only paragraphs that hold the caret or typed text render a span per character, so a key press re-renders one paragraph, not the whole chapter.
- **AC-27** (new): Resume position. When `LibraryScreen` mounts with a `resume`, the 5 line box is scrolled at once (no animation) so the caret's line is the second visible line (the existing `passageScrollTarget` rule, applied on mount). The page itself never scrolls. "Start typing" is not shown when `resume.typed` is not empty. "Continue typing" shows instead until the first key.

Saving progress
- **AC-14** (amended): The screen calls `onSave(snapshot)`, with `ChapterSnapshot` = `{ typed, correctKeys, totalKeys, seconds }` (absolute values for the chapter), at these moments:
  - every `LIBRARY_SAVE_MS` (5000 ms) while `playing`, only if the snapshot changed since the last save;
  - on every switch from `playing` to `paused` (this covers Esc, blur, a hidden tab and the pause button);
  - on `pagehide`;
  - on "Save and Quit", before `resetToMenu()`.
  `LibraryScreen` forwards it to the store action `saveLibraryProgress(snapshot)`, which saves the entry (`typed`, counters, `seconds`) and banks the new progress:
  - **Points**: the entry keeps `bestCorrect`, the highest `correctChars(chapterText, typed)` ever saved for this chapter. When the new value is higher, Total Score gains `wordRushPoints(new) − wordRushPoints(bestCorrect)`, and `bestCorrect` becomes the new value. It never goes down, and deleting and typing again earns nothing twice.
  - **Typing totals** (global and the book's): they gain the deltas against the last saved values: `wpmChars` = the growth in `bestCorrect`, `seconds` = the growth in `seconds`, and `correctKeys` and `totalKeys` = their growth. A delta is never below 0.
  Because the snapshot is absolute and the store compares it with what is saved, calling it twice with the same snapshot changes nothing (safe under StrictMode and repeated events). Saving sends no analytics event.
- **AC-15** (amended): The chapter ends on the keystroke that fills its last position (0005 AC-15). `endLibraryGame(snapshot)` first applies the same save as AC-14, then works out the chapter's results from the saved chapter values: WPM = `wordRushStats(correctChars, correctKeys, totalKeys, seconds)` over the whole chapter, across all sessions, and points = `wordRushPoints(correctChars)`. It moves the entry to the next chapter with nothing typed and zeroed chapter counters (`bestCorrect` 0), and keeps the book's totals. After the last chapter, the book is finished: its progress entry is removed, which frees a slot. If the book has no badge yet, the badge is saved as `{ earnedAt, wpm, accuracy }`, where `earnedAt` is the player's local date as `YYYY-MM-DD` and `wpm` and `accuracy` are `averageWpm` and `averageAccuracy` of the book's totals (each `0` when null). Finishing a book again (after Read again) keeps the first badge unchanged. A badge is earned only through this path, never by loading saved data or by a content change.
- **AC-16** (amended): Saved data that does not match the content. A progress entry or badge whose book id is not in `BOOKS` is ignored (it does not count toward the limit and is not shown). It is kept in storage until the next write for that key, which drops it. For an entry in a known book:
  - when its `chapterId` is not in the book, the book resumes at its first chapter with nothing typed;
  - when its `typed` is longer than the chapter text, or its saved `length` differs from the chapter text's length (the text was edited), that chapter restarts with nothing typed and zeroed chapter counters.
  In both cases the book stays in progress, its totals and already banked points stay, and it is never treated as finished.

Results
- **AC-17** (amended): `LibraryResults` (shown only when a chapter ends) shows the chapter's WPM (large), accuracy "N%", time `m:ss` (the chapter's total active seconds, rounded down), "+N points" (the chapter's points per AC-15, including what was already banked during earlier saves), and the book's progress bar with "Chapter N of M done". Buttons:
  - Book not finished: "Next chapter" (primary, keyboard gated like Play Again, it calls `startLibraryGame(bookId)`) and "Back to Library" (it calls `resetToMenu()`, and the shell opens on the Library view per AC-5).
  - Book finished: the heading "Book finished!", the book's medallion (earned look, AC-19), "Badge earned" (or "Finished again" when the badge already existed), and a single "Back to Library" button.
  No button is autofocused, and the buttons ignore input for the first 400 ms (`INPUT_LOCK_MS`), as on every other Game Over screen. "Save and Quit" mid chapter shows no results screen. It returns straight to the Library view.

Badges in Settings
- **AC-18** (amended): Settings gains a group between Game Experience and Progress & Data: id `badges`, a `BookIcon` in `text-gold`, the label "Library Badges", the description "Finish a book in Library to earn its badge.", and "N of M earned". Under it is a list (`<ul>`) of one medallion per book in `BOOKS`, in order, in a grid (2 columns, 3 at `sm` and `lg`, 5 at `xl`).- **AC-19**: Medallion look, built only from tokens and inline SVG. It is a round tile in the style of Settings' `ICON_TILE` (`bg-canvas/80`, `size-16`, `rounded-full`). When earned, it has a 2 px ring in the book's color token (`ring-accent`, `ring-gold` and so on) and a `BookIcon` in that color. Under it are the title, the author, "Finished <Mon D, YYYY>" (`earnedAt` read as a local date, formatted with `Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })`) and "<wpm> WPM · <accuracy>%". When not earned, the ring is dashed `ring-line`, the tile is at 50% opacity, a `LockIcon` replaces the book, and the title and author are followed by "Not finished yet". Each item has an accessible name ("<title> badge, earned <date>" or "<title> badge, not earned"). `BookIcon` and `LockIcon` are new inline SVGs in `src/components/icons.tsx`, in the same stroke style as the others.
- **AC-20**: Reset Progress also clears Library progress and badges, in storage and in the store. Its text becomes "Sets your Total Score, Level, best scores, typing averages, Library books and badges back to zero. This action cannot be undone." The sound setting is still kept.

Your Progress and the card
- **AC-21**: Avg WPM and Avg Accuracy now include Library typing (banked at each save, AC-14), with no change to their math, key or storage (`progress.ts` is unchanged). The `ProgressPanel` caption becomes "From Syntax Rush, Word Rush and Library".
- **AC-22**: The Library card shows "N / M books finished" (N = badges for books in `BOOKS`, M = `BOOKS.length`) where the other cards show Best.

Storage
- **AC-23** (amended): `livecode-game-library` holds progress as JSON `{ [bookId]: BookProgress }`, with `BookProgress` = `{ chapterId: string; length: number; typed: string; correctKeys: number; totalKeys: number; seconds: number; bestCorrect: number; totals: TypingTotals }`. `livecode-game-library-badges` holds badges as JSON `{ [bookId]: { earnedAt: string; wpm: number; accuracy: number } }`. Both go through `storage.ts` and never throw. Each entry is checked on its own:
  - `chapterId` is a non empty string; `typed` is a string; `length`, `correctKeys`, `totalKeys` and `bestCorrect` are whole numbers of 0 or more; `seconds` is a finite number of 0 or more; `correctKeys <= totalKeys`; `totals` follows the 0005 AC-22 rules;
  - `earnedAt` matches `^\d{4}-\d{2}-\d{2}$`, and `wpm` and `accuracy` are finite numbers of 0 or more.
  A bad entry is dropped and the rest are kept. A missing key, text that is not JSON, a value that is not an object, or blocked storage reads as `{}`. A failed write is ignored (the store keeps the values in memory for this visit). `clearProgress()` removes both keys.

Analytics
- **AC-24** (amended): `AnalyticsMode` gains `library`, and `modeName` maps `'library'` to `'library'`. `mode_available.modes` gains `'library'` under the same gate. `game_start` for Library is sent once per session, when `startLibraryGame` succeeds, with `{ mode: 'library', book_id, chapter_id, resumed: typed.length > 0 }` (through `trackGameStart(mode, extra?)`; existing calls are unchanged). `trackLibraryGameOver(result)` sends `game_over` only when a chapter ends, with `{ mode: 'library', score, wpm, accuracy, seconds: floor(seconds), book_id, chapter_id }`. New events, each with its own `trackX()` in `analytics.ts`: `library_book_finished` `{ book_id, wpm, accuracy, first_time: boolean }`, `library_book_abandoned` `{ book_id, chapter_id, percent }` (the chapter percent of AC-6), and `library_blocked_click` (no properties). "Save and Quit" and the periodic saves send no event.

Engine and regressions
- **AC-25** (amended): The Library rules are pure functions in `src/engine/library.ts`, with Vitest tests and no DOM: `libraryTextProblems`, `chapterText`, `paragraphStarts`, `placeholderChapters`, `layoutRules`, `inProgressIds`, `canStartBook`, `resumeChapter`, `bookState`, `startBook`, `applySave`, `finishChapter`, `abandonBook`, `earnBadge`, `booksFinished`, `bookProgressChars`, `localDateString`, `paragraphBreaks`, `classifyBreakKey`. Every existing test keeps passing. Tests are edited only where this feature changes what they observe: `games.test.ts` (a fourth game), `resetProgress.test.ts` (the two new keys), and any test that matches the `ProgressPanel` caption or the Reset text.

## Decision

**Chosen option**: a book data file of real chapters, plus a pure `engine/library.ts`. A shared `TypingScreen` is extracted from Word Rush and gains a resume state, paragraphs and save callbacks. Two storage keys hold progress (exact place, typed text, chapter counters, book totals) and badges. Library is a fourth game card that opens a dashboard view, with an inline confirm for abandoning.

Saves are absolute snapshots of the chapter. The store compares each one with what is saved and banks only the growth, so a save is safe to repeat. The store remains the single place that writes progress, points, totals and badges.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Files** (new unless noted):
- `src/constants/books.ts`: the `Book`, `Chapter` and `BadgeColor` types, `BOOKS`, and `placeholderChapters`. `books.test.ts`: the AC-2 checks.
- `src/engine/library.ts` + `library.test.ts`: the functions of AC-25.
- `src/features/game/TypingScreen.tsx`: the shared body moved out of `WordRushScreen`, with resume, paragraphs and saving.
- `src/features/game/LibraryScreen.tsx` (wrapper), `LibraryResults.tsx`.
- `src/features/dashboard/LibraryView.tsx`, and `DashboardNavContext` (in `DashboardShell.tsx`).
- Changed: `WordRushScreen.tsx` (thin wrapper), `engine/wordRush.ts` (`WORD_RUSH_KEY_RULES`, `KeyRules` type), `engine/types.ts` (`GameMode` gains `'library'`; `BookProgress`, `LibraryProgress`, `LibraryBadges`, `ChapterSnapshot`, `LibraryResult`), `constants/game.ts` (`LIBRARY_SAVE_MS`, `LIBRARY_MAX_CHAPTER_CHARS`), `store/gameStore.ts`, `lib/storage.ts`, `lib/analytics.ts`, `App.tsx`, `games.ts`, `games.test.ts`, `useGameLaunch.ts`, `GameCard.tsx`, `HeroCarousel.tsx` (the "Open Library" label), `DashboardShell.tsx`, `SettingsView.tsx`, `ProgressPanel.tsx`, `components/icons.tsx`, `resetProgress.test.ts`.

**Data model sketch** (static data, two storage keys, in memory store fields):
- `Book` = `{ id; title; author; language: 'en' | 'ru' | 'uz'; color: BadgeColor; chapters: readonly Chapter[] }`. `Chapter` = `{ id; title; paragraphs: readonly string[] }`. Book ids and chapter ids are stable forever once shipped, because saved progress is keyed by them.
- `BookProgress` = `{ chapterId; length; typed; correctKeys; totalKeys; seconds; bestCorrect; totals: TypingTotals }`. `length` is the chapter text length when it was last saved, used to detect edits. The chapter counters (`correctKeys`, `totalKeys`, `seconds`, `bestCorrect`) cover all sessions of the current chapter. `totals` covers the whole book. `LibraryProgress` = `Record<bookId, BookProgress>`. An entry exists if and only if the book is in progress.
- `ChapterSnapshot` (screen to store) = `{ typed; correctKeys; totalKeys; seconds }`, absolute values for the chapter.
- `LibraryBadge` = `{ earnedAt: 'YYYY-MM-DD'; wpm: number; accuracy: number }`. `LibraryBadges` = `Record<bookId, LibraryBadge>`. There is at most one per book, and it is never removed except by Reset Progress.
- `KeyRules` = `{ normalize: (c: string) => string; mismatch: (c: string) => boolean; hint: string }`.
- `LibraryResult` (store, for results) = `{ bookId; chapterId; chapterIndex; chapterCount; wpm; accuracy; seconds; points; bookFinished: boolean; badgeIsNew: boolean }`.
- Store gains: `library: LibraryProgress`, `libraryBadges: LibraryBadges` (both read once when the store is created), `libraryBookId: string | null`, `lastLibraryResult: LibraryResult | null`, `startLibraryGame(bookId): boolean`, `saveLibraryProgress(snapshot)`, `endLibraryGame(snapshot)`, `abandonBook(bookId)`.
- Storage gains: `getLibraryProgress()` / `setLibraryProgress(p)`, and `getLibraryBadges()` / `setLibraryBadges(b)`.
- Size: `typed` is at most 30000 characters per book, so with 3 books the progress key stays under about 200 KB, well inside the `localStorage` quota.

Relationships: `BookProgress` and `LibraryBadge` each refer to one `Book` by id (1 to 0 or 1). `BookProgress.chapterId` refers to one `Chapter` of that book. Saved ids with no match follow AC-16.

**State transitions** (per book, derived by `bookState`):
- `new` → `reading` (Start; refused at 3).
- `reading` → `reading` (a save: place and typed text updated; or a chapter finished: next chapter, nothing typed).
- `reading` → `finished` (the last chapter finished: entry removed, badge kept or added).
- `reading` → `new` or `finished` (Abandon: entry removed; the badge, if any, stays).
- `finished` → `reading` (Read again; refused at 3).

The run status machine is unchanged: `menu → playing ⇄ paused`, `playing → gameover` (chapter end), `paused → menu` ("Save and Quit", after a save), `gameover → playing` (Next chapter) or `menu`.

**API surface** (pure functions and store actions, no backend):

| Function / action | Key inputs | Key outputs | Notes and errors |
|---|---|---|---|
| `libraryTextProblems(text, language)` | paragraph, language | `string[]` | Empty means valid |
| `chapterText(chapter)` / `paragraphStarts(chapter)` | chapter | string / `number[]` | Joined with one space; starts include 0 |
| `placeholderChapters(title, language, chapters, paragraphs)` | | `Chapter[]` | Ids `chapter-1` and so on; each passes AC-2 |
| `layoutRules(language)` | language | `KeyRules` | AC-12 |
| `inProgressIds(progress, books)` | | `string[]` | Known ids only, in `books` order |
| `canStartBook(progress, bookId, books)` | | boolean | True if already in progress, or fewer than 3 are |
| `resumeChapter(entry, book)` | | `{ chapter, index, resume: ChapterSnapshot }` | Applies the AC-16 fallbacks |
| `bookState(bookId, progress, badges)` | | `{ reading: boolean; finished: boolean }` | Both can be true (reading again) |
| `startBook(progress, book)` | | progress | Adds the first chapter, empty, zero totals, if missing |
| `applySave(entry, chapter, snapshot)` | | `{ entry, pointsGained, run: TypingRun }` | Absolute snapshot in, deltas out; repeats give 0 |
| `finishChapter(progress, book)` | | `{ progress, finished: boolean }` | Next chapter or entry removed |
| `abandonBook(progress, bookId)` | | progress | Removes the entry; no change if missing |
| `earnBadge(badges, bookId, date, totals)` | | `{ badges, isNew }` | Keeps an existing badge |
| `booksFinished(badges, books)` | | number | Known ids only |
| `bookProgressChars(entry, book)` | | `{ done, total }` | For the AC-6 bar |
| `localDateString(date)` | `Date` | `'YYYY-MM-DD'` | Local, never UTC |
| `startLibraryGame(bookId)` | id | boolean, store update, `game_start` | `false` when the limit refuses or the id is unknown |
| `saveLibraryProgress(snapshot)` | `ChapterSnapshot` | store update, storage writes | No change unless `mode === 'library'` and `status` is `playing` or `paused` |
| `endLibraryGame(snapshot)` | `ChapterSnapshot` | save, results, `game_over`, maybe `library_book_finished` | No change unless `playing` and `mode === 'library'` |
| `abandonBook(bookId)` (store) | id | store update, storage write, `library_book_abandoned` | No change if not in progress |

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| `startLibraryGame` | allowed? | `canStartBook(library, bookId, BOOKS)` |
| `startLibraryGame` | new entry | `startBook(library, book)`, then `setLibraryProgress` |
| `LibraryScreen` | chapter, text, resume state | `resumeChapter(library[libraryBookId], book)`, then `chapterText(chapter)` |
| `LibraryScreen` | paragraph breaks | `paragraphStarts(chapter)` |
| `LibraryScreen` | label | book title, `chapter.title`, `index + 1`, `chapters.length` |
| `LibraryScreen` | key rules, hint text | `layoutRules(book.language)` |
| `TypingScreen` | active seconds | `resume.seconds` + the 0005 AC-16 clock for this session |
| `TypingScreen` | when to save | `LIBRARY_SAVE_MS` timer, the `playing → paused` store change, `pagehide`, "Save and Quit" |
| `saveLibraryProgress` | points gained | `applySave`: `wordRushPoints(newBest) − wordRushPoints(entry.bestCorrect)` when `newBest = correctChars(text, typed)` is higher, else 0 |
| `saveLibraryProgress` | global and book totals | `applySave` run deltas, then `addToTyping` and `addTypingRun(entry.totals, run)` |
| `endLibraryGame` | chapter wpm, accuracy | `wordRushStats(correctChars(text, typed), correctKeys, totalKeys, seconds)` from the saved chapter values |
| `endLibraryGame` | chapter points shown | `wordRushPoints(correctChars(text, typed))` |
| `endLibraryGame` | next chapter, finished | `finishChapter(library, book)` |
| `endLibraryGame` | badge date, wpm, accuracy | `localDateString(new Date())`, `averageWpm(entry.totals) ?? 0`, `averageAccuracy(entry.totals) ?? 0` |
| `endLibraryGame` | badge kept or new | `earnBadge(...)`; `isNew` drives "Badge earned" / "Finished again" and `first_time` |
| Library view | slot counter | `inProgressIds(library, BOOKS).length` |
| Library view | row state, bar, chapter line | `bookState(...)`, `bookProgressChars(...)`, `resumeChapter(...)` |
| Library view | Start disabled + note | `!canStartBook(...)` |
| Shell mount | open on Library | store `mode === 'library'` at mount |
| Nav | which item is current | `view === 'library'` marks Games |
| Card | "N / M books finished" | `booksFinished(libraryBadges, BOOKS)`, `BOOKS.length` |
| Settings | medallions, "N of M earned" | `BOOKS` + `libraryBadges` |
| Settings | date text | `earnedAt` split into numbers, then `new Date(y, m - 1, d)`, formatted per AC-19 |
| Analytics | `chapter_id`, `resumed`, `percent` | the entry at start; `lastLibraryResult.chapterId` at game over; the AC-6 percent on abandon |

**Key invariants**:
- At most 3 known books are in progress after any action the player takes.
- A save is idempotent (gives the same result when repeated): the same snapshot twice changes nothing.
- Points banked for a chapter equal `wordRushPoints(bestCorrect)` and never go down. Total Score never gains points for characters that were deleted and typed again.
- Every typing total only grows, and every delta is 0 or more.
- `typed.length <= length` of the chapter text, and `correctKeys <= totalKeys`.
- A badge exists only for a book whose last chapter was finished on this device. Loading data, a fallback, or a content edit never creates one.
- Progress, points, totals and badges change only in `startLibraryGame` (the new entry only), `saveLibraryProgress`, `endLibraryGame`, `abandonBook` and `resetProgress`.
- Typed text reaches the store only through a snapshot at a save moment, never on every key.
- Word Rush behavior is unchanged by the `TypingScreen` extraction.

**Security model**: no accounts and no backend. Everything stays in this device's `localStorage`, plus the PostHog events of AC-24, which carry book and chapter ids and stats only, never typed text. Book text is public domain (each source file records its `source` and `license`) and is served as static files from the same origin (spec 0007). No personal data is involved.

**Configuration required**: none. No new env vars or dependencies.

**Working book list** (placeholders until you give the final list; ids must be final before release):

| id | title | author | language | color |
|---|---|---|---|---|
| `otkan-kunlar` | O'tkan kunlar | Abdulla Qodiriy | uz | gold |
| `kecha-va-kunduz` | Kecha va kunduz | Abdulhamid Cho'lpon | uz | teal |
| `christmas-carol` | A Christmas Carol | Charles Dickens | en | accent |
| `great-gatsby` | The Great Gatsby | F. Scott Fitzgerald | en | violet |
| `chekhov-stories` | Рассказы | Антон Чехов | ru | success |

**Placeholder text** (from `placeholderChapters`; chapter ids `chapter-{c}`, titles "Chapter {c}" for `en`, "{c}-bob" for `uz`, "Глава {c}" for `ru`; one paragraph per `{p}`; original text, not taken from the books):
- `en`: `Placeholder paragraph {p} of chapter {c} for {title}. The real chapter text will replace this later. Until then, type these words to test saving, resuming and the badge.`
- `uz`: `Bu {title} kitobining {c}-bobidagi {p}-xatboshi uchun vaqtinchalik matn. Haqiqiy matn keyinroq qo'shiladi. Hozircha shu so'zlarni yozib, saqlash va davom ettirishni sinab ko'ring.`
- `ru`: `Это временный абзац {p} главы {c} книги {title}. Настоящий текст появится позже. А пока напечатайте эти слова, чтобы проверить сохранение и продолжение.`

**Critical test scenarios**:
- Unit: every book, chapter and paragraph passes AC-2; `libraryTextProblems` rejects `"`, `«`, an em dash, `ʻ`, a line break, and a Latin letter in `ru`; it accepts `'` in `uz` and `en` but not in `ru`; a chapter over 30000 characters fails, verifies **AC-1**, **AC-2**.
- Unit: `chapterText` of `['Ab cd.', 'Ef.']` is `Ab cd. Ef.`, and `paragraphStarts` is `[0, 7]`, verifies **AC-26**.
- Unit: `layoutRules('uz').normalize('ʻ')` is `'`; `ru` mismatch is true for `a` and false for `ж`; `en` mismatch is true for `ж`; `WORD_RUSH_KEY_RULES` does not normalize `’`, verifies **AC-11**, **AC-12**.
- Unit: `applySave` with 50 correct characters banks `round(50 × 0.4)` = 20; the same snapshot again banks 0; after deleting 10 and typing them again (`correctChars` 50, keys higher), points banked 0, keys delta > 0; at 60 correct it banks 4 more, verifies **AC-14**.
- Unit: `applySave` deltas for seconds and keys are never negative, even if a snapshot has smaller values than the entry, verifies **AC-14**.
- Unit: `canStartBook` with 3 in progress is false for a new book and true for one of the 3; an unknown saved id does not count, verifies **AC-8**, **AC-16**.
- Unit: `resumeChapter` with an unknown `chapterId` gives the first chapter, empty; with a `length` that differs from the text, the same chapter, empty and zeroed; neither marks the book finished, verifies **AC-16**.
- Unit: `finishChapter` on chapter 2 of 3 moves to chapter 3 with nothing typed and `bestCorrect` 0; on the last chapter it removes the entry and reports finished, verifies **AC-15**.
- Unit: `earnBadge` keeps the first badge on a second finish (`isNew` false); `localDateString` at 23:30 local is that local day, verifies **AC-15**.
- Unit (store): start, save at 50 correct, save again, Save and Quit, start again: Total Score rose by 20 once, `typingTotals` grew once, and `startLibraryGame` resumes with the same `typed`; 4th start refused; abandon frees a slot and keeps the badge and the points; the last chapter's end writes the badge and frees the slot, verifies **AC-7**, **AC-8**, **AC-9**, **AC-14**, **AC-15**, **AC-21**.
- Unit (storage): both keys read as `{}` for missing, `"abc"`, `[]` and blocked storage; an entry with `correctKeys > totalKeys`, a negative `seconds`, or a non string `typed` is dropped and the others are kept; `clearProgress` removes both, verifies **AC-20**, **AC-23**.
- Unit: `games.test.ts` Library is `ready` with the gate passing and `gated` with it failing, verifies **AC-3**, **AC-4**.
- Regression: all `WordRushScreen.test.ts` and `wordRush.test.ts` pass unchanged after the extraction, verifies **AC-11**.
- Manual (desktop): open Library from the card, start a `uz` book, type halfway into paragraph 2 with one mistake, close the tab, then reopen and Continue. The same text and the mistake are on screen, the caret line is the second visible line, Backspace reaches the mistake, and "Continue typing" shows, verifies **AC-13**, **AC-14**, **AC-26**, **AC-27**.
- Manual: Save and Quit lands on the Library view with the chapter percent updated, and Total Score already higher, verifies **AC-5**, **AC-6**, **AC-14**, **AC-17**.
- Manual: finish a chapter across two sessions. The results show the chapter's combined time, WPM and points, and Next chapter starts the next chapter, verifies **AC-15**, **AC-17**.
- Manual: start 3 books and see Start disabled with the note on the others; abandon one with the confirm, with focus and status as specified; start a 4th, verifies **AC-8**, **AC-9**.
- Manual: type a `ru` book with an English layout and see the Russian hint; finish a book and see "Book finished!", the medallion, the card count and the Settings shelf; Reset Progress clears all of them, verifies **AC-12**, **AC-17** to **AC-20**, **AC-22**.
- Manual (dev, StrictMode on): one chapter end sends one `game_over`, and Total Score matches `wordRushPoints` of the chapter exactly (no double banking); the last chapter also sends one `library_book_finished`, verifies **AC-14**, **AC-15**, **AC-24**.
- Manual (performance): a 30000 character chapter (the test fixture) mounts without a visible delay, and typing in it feels as quick as Word Rush on a mid range laptop, verifies **AC-26**.
- Manual: at phone width, the Library card and slide are gated and a press sends only `library_blocked_click`, verifies **AC-4**, **AC-24**.

## Build plan

Build approach: none is recorded, so this follows 0004 and 0005, a Skateboard (the smallest playable whole first, then grow).

1. Add `books.ts` (types, `BOOKS`, `placeholderChapters`), `chapterText`, `paragraphStarts` and `libraryTextProblems`, with the AC-2 test, satisfies **AC-1**, **AC-2**, **AC-26**
2. Add `engine/library.ts` with tests: `layoutRules`, `inProgressIds`, `canStartBook`, `resumeChapter`, `bookState`, `startBook`, `applySave`, `finishChapter`, `abandonBook`, `earnBadge`, `booksFinished`, `bookProgressChars`, `localDateString`, satisfies **AC-8**, **AC-12**, **AC-14**, **AC-15**, **AC-16**, **AC-25**
3. Extract `TypingScreen` from `WordRushScreen` with `KeyRules` and `WORD_RUSH_KEY_RULES` only (no new props yet). Run the Word Rush tests and play one Word Rush passage to confirm nothing changed, satisfies **AC-11**
4. Add `resume`, `paragraphStarts` (memoized paragraph blocks, the `↵` mark), `quitLabel` and `onSave` (timer, pause, `pagehide`) to `TypingScreen`, plus the resume scroll and "Continue typing". Word Rush tests still pass, satisfies **AC-11**, **AC-13**, **AC-14**, **AC-26**, **AC-27**
5. Add the two storage keys with tests, and extend `clearProgress`, satisfies **AC-20**, **AC-23**
6. Store: `mode: 'library'`, `library`, `libraryBadges`, `startLibraryGame`, `saveLibraryProgress`, `endLibraryGame` (chapter results, next chapter, badge), `abandonBook`, and the extended `resetProgress`. `LibraryScreen` wrapper and the four way switch in `App.tsx`. Play, quit, reload and resume end to end from a temporary dev button, satisfies **AC-10**, **AC-13**, **AC-14**, **AC-15**, **AC-16**, **AC-20**, **AC-21**
7. `LibraryResults` with Next chapter, Back to Library, the finished state and the input lock, satisfies **AC-17**
8. Dashboard: `games.ts` entry and test, `DashboardNavContext`, `useGameLaunch` opening the view, the `'library'` view with Games marked current, opening on Library when `mode` is `'library'`, and the card line, satisfies **AC-3**, **AC-4**, **AC-5**, **AC-22**
9. `LibraryView`: groups, rows, states, slot counter, the limit note, and the Abandon inline confirm, satisfies **AC-6**, **AC-7**, **AC-8**, **AC-9**
10. `BookIcon`, `LockIcon`, the Settings badge group and medallions, and the Reset text, satisfies **AC-18**, **AC-19**, **AC-20**
11. The `ProgressPanel` caption, satisfies **AC-21**
12. Analytics: the `library` mode, `trackGameStart` extras, `trackLibraryGameOver`, `trackLibraryBookFinished`, `trackLibraryBookAbandoned` and `trackLibraryBlockedClick`, satisfies **AC-24**
13. Run all tests, then do a manual pass at 1024 px and 1440 px, the 30000 character performance check, and a phone width for the gate, satisfies **AC-25** and the manual scenarios above

## Consequences

**Positive**:
- No character a player types is ever lost, and every minute of typing counts toward Total Score and the averages, even when a chapter takes many breaks.
- Saves are absolute snapshots compared with stored values, so repeated events (StrictMode, `pagehide` right after a pause) can never double count.
- No new dependency, and the typing feel is identical to Word Rush, because it is the same code.
- Content is one data file that follows each book's real chapters, and the test catches characters players can't type.

**Negative / tradeoffs**:
- More saved state per book: the typed text (up to 30000 characters) and five counters, with more validation, against one number in the passage model.
- `TypingScreen` grows four optional props, and the extraction touches a shipped screen. Steps 3 and 4 keep Word Rush checked before and after.
- A chapter's results combine all its sessions. A chapter typed over a week shows one WPM, so a slow first day lowers the later ones.
- Banked points use a high water mark (the most correct characters ever reached). Fixing a mistake raises it, and deleting good text never lowers it. So the points banked for a chapter can be slightly above what its final text earns, if the player deletes text and stops. The results screen shows the final text's points. This is accepted, because it can't be farmed: no text earns twice.
- The 5 s save timer means a crash (not a normal close) can lose up to 5 s of typing. Normal closes are covered by `pagehide`.
- Two open tabs on the same book overwrite each other's saves (the last write wins). It is more likely to matter here than for other keys. Accepted, and noted in Follow-up.
- Editing a chapter's text after release restarts that chapter for anyone in the middle of it (AC-16). Content edits after shipping should be rare and batched.
- Uzbek and English typing with `'` meets the dead key problem on US International layouts. Russian books need a Russian layout.
- Em dashes, guillemets (« ») and curly quotes are removed or flattened by `sourceParagraphs`, so dialogue reads a little differently from the printed book.
- Book and chapter ids are permanent once shipped, and so are the part ids made for long chapters (AC-2, *Long chapters*).
- Library quits are no longer thrown away, unlike every other mode. `AGENTS.md`'s "Quitting" rule needs a Library exception (via `/sync`).

**Neutral**:
- `/sync` afterward: `AGENTS.md` (the fourth mode, the two keys in Persistence and Reset, the analytics mode and events, `TypingScreen`, the dashboard view not in the nav, the Library exception to "a quit run is thrown away").

## Follow-up

- [ ] **You, before /develop or at least before release**: the final 5 books (author, title, language). Ids, titles and colors in *Working book list* are placeholders, and book and chapter ids are permanent once shipped.
- [ ] Content, for any book added later (Navoiy included, if he returns to the lineup): check the license of the exact edition used, not just the author. An old work can still have a modern transcription or edition under copyright. Record it in the source file's `source` and `license` fields.
- [ ] Content: supply the real chapters for the books still on placeholder text (O'tkan kunlar and Kecha va kunduz are done). The AC-2 test checks them. Long chapters need no hand work: the build splits any chapter over 30000 characters into parts (AC-2, *Long chapters*), and the source file keeps the book's real chapters.
- [ ] After a week of play: look at `library_book_abandoned` by `chapter_id` and `percent`, and at the `game_over` WPM by `chapter_id`, to spot chapters that are too long or too hard.
- [ ] Later, only if players report it: a cross tab guard (a `storage` event listener that pauses a Library run when another tab saves the same book).
- [x] Hero and card art for Library: `background: libraryHero` (`library-hero.webp`) in `games.ts`, plus the Library view's backdrop (`choose-book-hero.webp` in `DashboardShell.tsx`) (done 2026-12-05).
- [x] Book cover art: `coverImage` for O'tkan kunlar and Kecha va kunduz (`src/assets/books/`), shown in the carousel and the chapter list; books without one keep the plain medallion look (done 2026-12-05).
- [ ] Later (out of scope): cover art for the placeholder books when they get real text, Music/Karaoke mode, leaderboards.
- [x] On accept: add "Amended by 0006" lines to 0004 (AC-13) and 0005 (AC-24, and the `WordRushScreen` structure) (done 2026-12-05).
- [ ] `/sync` after build (see Neutral).
