# 0008. Library chapter list for each book

**Date**: 2026-12-05
**Status**: In Progress

## Summary

Picking a book in the Library now opens a list of all its chapters instead of jumping straight into typing. Each chapter shows as done (you can read it again), current (it picks up at your exact saved letter), or locked (you have not reached it yet, so its title stays hidden to avoid spoilers). Reading a done chapter again is a separate replay: it never moves your saved place, needs no reading slot, and still earns points. Nothing about the saved data changes, because a book's one saved place already tells us how far you got.

## Requirements

**User stories**:
- As a reader, I want to see every chapter of a book and where I am in it, so that a 57 chapter novel feels like a journey I can track.
- As a reader, I want to type a chapter I already finished again, without losing my saved place further on.
- As a reader, I want chapters I have not reached yet to stay hidden, so the story is not spoiled.

**Acceptance criteria**:

Statuses (pure, `src/engine/library.ts`)
- **AC-1**: `chapterStatuses(progress, badges, book)` returns one status per chapter, in `book.chapters` order, each `'done' | 'current' | 'locked'`. With a progress entry, let `i` be `resumeChapter(entry, book).index`: chapters before `i` are `done`, chapter `i` is `current`, chapters after `i` are `done` when the book has a badge and `locked` otherwise. Without a progress entry: every chapter is `done` when the book has a badge; otherwise chapter 1 is `current` and the rest are `locked`. A stale entry (unknown chapter id) follows `resumeChapter` and counts as chapter 1 (0006 AC-16).
- **AC-2**: `chapterAction(progress, badges, book, chapterId)` returns `'resume'` for the current chapter of a book in progress, `'start'` for the current chapter of a book not in progress, `'replay'` for a done chapter, and `'locked'` for a locked or unknown chapter.

Navigation
- **AC-3**: The carousel's action button reads "Open book" for every book and opens that book's chapter list. It is never disabled by the 3 book limit or the keyboard gate (opening a list starts nothing). The carousel no longer has an Abandon button or confirm.
- **AC-4**: The chapter list replaces the carousel inside the Library view (still the `'library'` dashboard view, Games still marked current, 0006 AC-5). An "All books" back button returns to the carousel with that book in focus. Opening the list and going back each reset the dashboard scroll area to the top before anything else scrolls.
- **AC-5**: When the dashboard mounts after a Library run (finished chapter, Save and Quit, or a replay quit), it opens on the chapter list of `libraryBookId`. Opening Library from its game card or hero always shows the carousel, even later in the same session.
- **AC-6**: When the list opens, focus moves to the book title heading (`tabIndex={-1}`), never to a button, so a key still held from the results screen cannot start a run.

Chapter list content
- **AC-7**: The header shows the book title (`h2`), author, language chip, the "Finished" chip when it has a badge, and one progress line: in progress, "Chapter N of M" plus the whole book percent and bar (`bookProgressChars`); finished and not in progress, "Finished · all M chapters open"; otherwise "M chapters".
- **AC-8**: The header's primary button is "Continue chapter N" (in progress, resumes the exact saved place), "Start reading" (not in progress, no badge, starts chapter 1), or "Read again from the start" (finished, not in progress, a saved read from chapter 1 like today's Read again). Start reading and Read again from the start obey the 3 book limit with the 0006 AC-8 note; Continue never does. All three obey the keyboard gate with `keyboardGateNote('Library')`.
- **AC-9**: Below the header, one ordered list (`<ol>`) holds every chapter in order (no pagination, no search). How it scrolls depends on the width (amended 2026-12-05):
  - From `lg` (1024 px) up, the book panel and the chapters card sit side by side, each capped at the window height, so the page itself does not scroll. The book panel stays in place (sticky) and scrolls inside itself only when the window is too short to show it all, so Abandon and its confirm stay reachable. Inside the chapters card, the "Chapters" heading and "N of M done" stay put and only the `<ol>` scrolls. A short book gets a short card with no scrollbar. Both scroll areas use the thin `scrollbar-subtle` style.
  - Below `lg`, the columns stack and everything scrolls with the page, as before.

  Each row shows the chapter number (`index + 1`) and its status:
  - `done`: the title, a check in `text-success`, and "Read again". The row is a button that starts a replay (AC-13).
  - `current`: the title, highlighted with an accent border and `bg-accent/10`, `aria-current="step"`, and "In progress · P%" (chapter percent, `chapterPercent`) when anything is typed or "Up next" when nothing is. The row is a button with the same action as the primary button.
  - `locked`: "Chapter N" only (the real title is never rendered or put in any label), a `LockIcon`, 50% opacity. Not a button and not in the Tab order; its accessible text is "Chapter N, locked".
- **AC-10**: After the list renders, the row to focus on is scrolled into view, centred, with no animation: the `current` row, or chapter 1 when there is none (a finished book not in progress).
- **AC-11**: Row buttons follow the same rules as the primary button for their action: a `resume` or `start` row is disabled exactly when the primary button is; a `replay` row is disabled only by the keyboard gate, never by the 3 book limit. Disabled rows use `aria-disabled="true"`, stay in the Tab order, and do nothing when pressed.
- **AC-12**: Abandon moves to the chapter list header, shown only while the book is in progress, with the same inline confirm and text as 0006 AC-9. After "Yes, abandon", the list stays open and recomputes (chapter 1 becomes current, or everything is done for a finished book), focus moves to the primary button, and the Library view's status line reads "<title> abandoned." for 4 s.

Replays
- **AC-13**: Pressing a `done` row starts a replay of that chapter: it loads the chapter (spec 0007, "Opening..." on that row, one load at a time, the failure message under the header's primary button), then starts a Library run of that chapter from its first character. A replay never creates, changes, or removes the book's progress entry, never counts toward the 3 book limit, and never changes the book's `totals`.
- **AC-14**: During a replay, saves (0006 AC-14 moments) bank points and typing averages exactly like a saved read, using a chapter state held only in the store's memory (`libraryReplay`), never written to `livecode-game-library`. The pause panel's quit button reads "Quit to Chapters". Quitting, closing the tab, or reloading keeps the points already banked and discards the replay's place.
- **AC-15**: When a replay's last character is typed, the chapter results show as in 0006 AC-17 (WPM, accuracy, time, points), with no badge change and no book finish, even on the book's last chapter. `LibraryResult` gains `replay: boolean`.

Results screen
- **AC-16**: "Back to Library" on the results screen becomes "Back to chapters" (it lands on the list, AC-5). The next button depends on `chapterAction` for the chapter after the one just typed: `replay` shows "Next chapter" (a replay of it), `resume` or `start` shows "Continue chapter N" after a replay and "Next chapter" after a saved read (as today), and `locked` or no next chapter shows no next button. A finished book shows no next button (as today).

Analytics
- **AC-17**: Library `game_start` and `game_over` gain `replay: boolean`. A replay's `game_start` sends `resumed: false`. A replay never sends `library_book_finished` or `library_book_abandoned`. No new event names.

Tests
- **AC-18**: `chapterStatuses` and `chapterAction` have Vitest tests covering: new book, in progress at chapter 1, in the middle and at the last chapter, finished and not reading, finished and reading again, and a stale chapter id. Store tests cover: a replay leaves `library` and storage unchanged and banks points; a replay starts with 3 books in progress; a replay of the last chapter adds no badge; a locked chapter refuses to start.

## Decision

**Chosen option**: Option 1: Separate replay, place untouched.

Chapter status is derived, not stored: the saved chapter is the farthest one reached, and a badge opens every chapter. Done chapters open as replays held only in memory, so the saved place, the slots, the badge, and the saved format never change.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**:
No change to `localStorage`. `livecode-game-library` and `livecode-game-library-badges` keep the 0006 AC-23 shape.

New, in memory only:
- Store `libraryReplay: BookProgress | null`. Non null exactly while a replay run is active or paused: the replayed chapter's state, in the same shape as a progress entry (so `applySave` works unchanged), starting as `freshEntry(chapter, ZERO_TOTALS)`. Cleared by `resetToMenu`, by `endLibraryGame`, and when a saved read starts.
- Dashboard shell state `libraryBookOpen: string | null`: the book whose chapter list is shown, or null for the carousel.
- `LibraryResult.replay: boolean`.
- Engine type `ChapterStatus = 'done' | 'current' | 'locked'` and `ChapterAction = 'resume' | 'start' | 'replay' | 'locked'`.

**State transitions**:

Chapter status (derived, for each chapter):
- `locked` → `current`: the saved place moves onto it (`finishChapter` of the chapter before).
- `current` → `done`: its last character is typed in a saved read.
- `current` → `locked` (later chapters), `done` → `locked`: Abandon on a book without a badge. Everything goes back to chapter 1.
- any → `done`: the book's badge is earned.

Library view screen:
- carousel → chapter list: "Open book".
- chapter list → carousel: "All books".
- chapter list → run: primary button or a row button (after the chapter loads).
- run → chapter list: Save and Quit, Quit to Chapters, or Back to chapters (via the dashboard remount, AC-5).

**Interface surface** (store actions and pure functions; there is no network API):

| Name | Kind | Key inputs | Key outputs | Rules / errors |
|---|---|---|---|---|
| `chapterStatuses` | engine | `progress`, `badges`, `book` | `ChapterStatus[]` | AC-1 |
| `chapterAction` | engine | `progress`, `badges`, `book`, `chapterId` | `ChapterAction` | AC-2; unknown id is `'locked'` |
| `startLibraryGame` | store | `bookId`, `{ chapterId?, attempt? }` | `'started' \| 'blocked' \| 'failed'` | No `chapterId`, or `chapterAction` is `resume`/`start`: the saved read of today (slot check, `startBook`). `replay`: load that chapter, no slot check, set `libraryReplay`. `locked`: `'blocked'`. After loading, the action is checked again and must be unchanged, else `'blocked'` |
| `saveLibraryProgress` | store | `snapshot` | none | With `libraryReplay`: `applySave(libraryReplay, …)`, keep the result in memory, bank points and averages, never call `setLibraryProgress` |
| `endLibraryGame` | store | `snapshot` | none | With `libraryReplay`: save, build results with `replay: true`, no `finishChapter`, no `earnBadge`, clear `libraryReplay` |
| `useOpenChapter().open` | hook | `bookId`, `chapterId?` | none | Failure key uses `chapterId` when given, else `chapterToOpen` |
| `ChapterList` | component | `bookId`, `onBack` | the list UI | AC-6 to AC-12 |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Chapter list | each row's status | `chapterStatuses(library, libraryBadges, book)` |
| Chapter list | row number | `index + 1` in `book.chapters` (chapters with `number: null` are already skipped, spec 0007) |
| Chapter list | row title | `ChapterMeta.title`; never read for a `locked` row |
| Chapter list | "In progress · P%" | `chapterPercent(resumeChapter(entry, book).resume.typed.length, chapter.length)` |
| Chapter list | "Chapter N of M" and the book bar | `resumeChapter(entry).index + 1`, `book.chapters.length`, `bookProgressChars` |
| Chapter list | row to scroll into view | index of `current` in the statuses, else 0 |
| Chapter list | primary button label and action | `chapterAction` of `chapterToOpen(library, book)` plus `bookState` (finished, reading) |
| Chapter list | slot and gate notes | `canStartBook`, `useCanPlaySyntaxRush`, `keyboardGateNote('Library')` |
| Replay run | text, paragraph starts | `libraryChapter` loaded by `startLibraryGame` (spec 0007, AC-11) |
| Replay run | resume snapshot | always empty (`libraryReplay` starts fresh) |
| Replay save | points and averages banked | `applySave(libraryReplay, book, text, snapshot)` deltas |
| Results | next button | `chapterAction` of `book.chapters[result.chapterIndex + 1]`, read from the store after `endLibraryGame` |
| Shell mount | which list to open | `mode === 'library'` and `libraryBookId` at shell mount |
| Analytics | `replay` | `libraryReplay !== null` when the run starts or ends |

**Key invariants**:
- A replay never writes `livecode-game-library` or `livecode-game-library-badges`, and never changes `library[bookId]` in the store, including its `totals`.
- `inProgressIds` (and so the slot counter) is unchanged by opening a list, browsing, or any replay.
- A locked chapter's title never reaches the DOM.
- A run is either a saved read or a replay, never both: `libraryReplay` is null during every saved read.
- Status is a pure function of `library` and `libraryBadges`; nothing about it is stored.

**Security model**:
No accounts, no backend, no personal data (0006). Nothing new.

**Configuration required**: none.

**Critical test scenarios**:
- Unit: statuses for a new book (`current`, then all `locked`), in progress at chapter 20 of 57 (19 `done`, 1 `current`, 37 `locked`), finished not reading (all `done`), finished reading again at chapter 2 (`done`, `current`, then all `done`), stale chapter id (chapter 1 `current`); `chapterAction` for each, verifies **AC-1**, **AC-2**, **AC-18**.
- Unit (store): in progress at chapter 3 with typed text, replay chapter 1 to the end: `library` deep equals what it was, storage unchanged, Total Score rose by the chapter's points, no badge, `result.replay` true, verifies **AC-13**, **AC-14**, **AC-15**, **AC-18**.
- Unit (store): 3 books in progress, replay a chapter of a fourth, finished book: starts; a saved Read again of it: blocked, verifies **AC-11**, **AC-13**, **AC-18**.
- Unit (store): `startLibraryGame` with a locked chapter id returns `'blocked'` and loads nothing, verifies **AC-2**, **AC-18**.
- Manual: in O'tkan kunlar, type half of chapter 2 and Save and Quit: the list opens on this book with chapter 2 highlighted, "In progress · P%", chapter 1 done, chapter 3 onward locked with no titles; focus on the heading, verifies **AC-5**, **AC-6**, **AC-9**.
- Manual: with the place in chapter 20, open the list: chapter 20 is centred in view; replay chapter 19 to the end: results show "Continue chapter 20", which resumes at the exact saved character, verifies **AC-10**, **AC-16**.
- Manual: start a replay, type some words, Quit to Chapters: points rose, the list shows the same place as before, verifies **AC-14**.
- Manual: Abandon from the list header: confirm, list recomputes, focus on Start reading, status line, verifies **AC-12**.
- Manual: open Library from the game card after a run: the carousel shows, "Open book" works with the gate failing, verifies **AC-3**, **AC-5**.
- Manual: a placeholder book (3 chapters) and a finished book both render correctly, verifies **AC-7**, **AC-8**, **AC-9**.

## Build plan

Build approach: none recorded in `AGENTS.md` and no scope folder, so this assumes Tracer Bullet (a thin end to end thread first, then thicken).

1. Engine: `ChapterStatus`, `ChapterAction`, `chapterStatuses`, `chapterAction` in `src/engine/library.ts`, with tests, satisfies **AC-1**, **AC-2**, **AC-18**
2. Thin thread: shell state `libraryBookOpen` (set to null by `openView('library')`, initialised from `libraryBookId` when the shell mounts with `mode === 'library'`, added to the scroll reset effect), the carousel button becomes "Open book" with a `focusBookId` prop for its first focus, and a bare `ChapterList.tsx` (heading, All books, rows with status, current row and primary button resuming or starting through the existing `open(bookId)`), satisfies **AC-3**, **AC-4**, **AC-5**, **AC-9**
3. List details: header progress line and chips, primary button labels and gates, locked row rendering, the current row highlight, scroll into view, heading focus, satisfies **AC-6**, **AC-7**, **AC-8**, **AC-9**, **AC-10**, **AC-11**
4. Move Abandon and its confirm from `BookCarousel` into the `ChapterList` header (extract `AbandonConfirm` to its own file if both would otherwise import it), satisfies **AC-12**
5. Store replay path: `libraryReplay`, `startLibraryGame(bookId, { chapterId, attempt })`, the replay branches of `loadedChapterText`, `saveLibraryProgress`, `endLibraryGame` and `resetToMenu`, `LibraryResult.replay`, with store tests, satisfies **AC-13**, **AC-14**, **AC-15**, **AC-18**
6. `useOpenChapter.open(bookId, chapterId?)`, `done` rows start replays, "Opening..." on the pressed row; `LibraryScreen` replay branch (empty resume, `quitLabel` "Quit to Chapters"), satisfies **AC-11**, **AC-13**, **AC-14**
7. `LibraryResults`: "Back to chapters" and the next button rules, satisfies **AC-16**
8. Analytics: `replay` on `game_start` and `game_over`, satisfies **AC-17**
9. Amend specs 0006 and 0007 (list below), run all tests, manual pass at 1024 px and 1440 px, satisfies every AC

**Spec 0006 and 0007 acceptance criteria this amends** (mark each `(amended by 0008)` when building):
- 0006 **AC-5**: after a run the dashboard opens the chapter list of that book, not just the Library view.
- 0006 **AC-6**: the Library view is the carousel plus the chapter list; book state, percent and actions now live on the list.
- 0006 **AC-7**: Start, Continue and Read again move to the list header (renamed per AC-8 here); rows add replays.
- 0006 **AC-8**: the limit note shows on the list; replays are exempt from the limit.
- 0006 **AC-9**: Abandon moves from the carousel to the list header; focus goes to the list's primary button.
- 0006 **AC-10**: `startLibraryGame` takes an optional `chapterId` and may start a replay.
- 0006 **AC-14**, **AC-15**: replay saves stay in memory; a replay end never moves the place or earns a badge.
- 0006 **AC-17**: "Back to Library" becomes "Back to chapters"; the next button follows AC-16 here.
- 0006 **AC-24**: `replay` property on `game_start` and `game_over`.
- 0006 **AC-25**: `chapterStatuses` and `chapterAction` join the list of pure functions.
- 0007 **AC-7**, **AC-8**, **AC-9**: chapter rows are also open buttons ("Opening...", one load at a time); the failure message shows under the list's primary button.
- 0007 **AC-12**: unchanged in rule; the background fetch of the next chapter also runs for replays.

## Consequences

**Positive**:
- Players see the whole book and their place in it, and can type any chapter they reached again.
- No change to saved data: shipped saves keep working, nothing to migrate, Reset Progress is unchanged.
- The farthest point and its typed text can never be lost by browsing.

**Negative / tradeoffs**:
- Continue now takes two taps (Open book, then Continue chapter N) instead of one.
- From `lg` up the layout has two scroll areas inside the dashboard's one. Their height cap (`PANEL_HEIGHT` in `ChapterList.tsx`) is the window height minus the space the dashboard and the Library header take, so a change to that padding or header needs the cap updated too. The rows' `sr-only` labels need the `<ol>` to stay `relative`, or the page starts scrolling again.
- A replay cannot be resumed across sessions. Closing the tab mid replay loses its place (points stay banked).
- Replays earn points, so a player can type a short chapter many times for points. Read again already allowed this; the 0006 rule that points bank only up to `bestCorrect` still applies within each replay.
- The store's Library actions gain a second branch (saved read or replay), which every future Library change must keep in mind.
- Placeholder books show "1 · Chapter 1" style rows, where the title repeats the number, until real text arrives.

**Neutral**:
- A badge opens every chapter, including chapters added to that book later.
- A stale save (unknown chapter id, 0006 AC-16) shows the book at chapter 1 with the rest locked, as it already resumes there.
- `AGENTS.md` (architecture tree, the Quitting rule, Analytics events) will need the chapter list, `libraryReplay` and "Quit to Chapters"; `/sync` owns that.

## Follow-up

- [ ] No mockup image was attached to the request. If the mockup shows a different row layout or spacing, share it before `/develop` reaches build task 3.
- [ ] After shipping, check analytics for `replay: true` share and for players who stop at the list without starting; if long chapter replays are common, consider option 3 (a saved replay place) as a later spec.
- [ ] `/sync` after the build: update `AGENTS.md` (architecture tree adds `ChapterList.tsx`; Quitting adds Quit to Chapters for replays; Analytics adds the `replay` property).
