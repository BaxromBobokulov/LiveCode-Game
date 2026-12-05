# 0007. Lazy loaded book text: chapter metadata up front, prose per chapter on demand

**Date**: 2026-12-05
**Status**: In Progress
**Amends**: [0006](../0006-library-mode/index.md) AC-1 (the `Book` and `Chapter` shapes, and where real text lives), AC-2 (the text check now loads each chapter), AC-7 (Start, Continue and Read again load the chapter before the run starts).
**Amended**: 2026-12-05, the *Source file contract* matched to the build: chapter titles that already start with their number stay as written, the cleanup `sourceParagraphs` does is listed, long chapters are served as parts per 0006 AC-2 *Long chapters* (that block owns the scheme), and the build fails on two more cases (a paragraph over 30000 characters, a part id clash).

## Summary

Adding the full O'tkan kunlar novel made the first download about three times bigger (from about 350 kB to 1,051 kB), because every book's text loads with the dashboard. This spec splits each book in two. A small piece always loads: chapter ids, titles and lengths, which is all the shelf and the progress math need. The text you actually type is cut into one small file per chapter (0.6 to 11.4 kB gzipped) and is downloaded only when you open that chapter. A small Vite plugin (a build step that runs inside Vite) makes both pieces from the same source file, so the lengths can never disagree with the text and saved places stay valid.

## Requirements

**User stories**:
- As a student opening LiveCode Game on a phone during a break, I want the dashboard to load fast, without downloading novels I am not reading.
- As a reader, I want Continue to open my chapter in well under a second, and Next chapter to feel instant.
- As a returning reader, I want my saved place to still work exactly as before this change.
- As the person adding books, I want to add a real book by dropping one JSON file in a folder and changing one line.

**Acceptance criteria**:

Loading and bundle
- **AC-1**: No book's chapter text is in any file the dashboard loads on first visit. The entry chunk and every chunk it loads eagerly (the `<script type="module">` and `modulepreload` files in `dist/index.html`) contain no chapter prose. Only chapter ids, titles and lengths are in them.
- **AC-2**: Each real book chapter is its own lazily loaded chunk: opening chapter N fetches one small file holding only chapter N's paragraphs. A built O'tkan kunlar produces 57 chapter chunks, and the foreword produces none.
- **AC-3**: After this change, the entry chunk is back to about the size it was before the novel (about 350 kB, within 10%), and adding full text to another book does not change its size by more than the new book's metadata.
- **AC-4**: `npm run build` fails, naming the book and the chunk, when any eagerly loaded chunk contains a sentinel sentence from any book's text (the post build check, task 9).

Shelf and progress (no text needed)
- **AC-5**: The shelf (`BookCarousel`), the Library view, Settings badges, `LibraryResults` and `abandonBook` work with metadata only: "Chapter N of M", the chapter percent, the whole book progress bar and the abandon analytics percent come from `ChapterMeta.length`, and none of them loads chapter text.
- **AC-6**: For every chapter of every book, `ChapterMeta.length` equals `chapterText(paragraphs).length` of that chapter's loaded text (checked by a test that loads every chapter).

Opening a chapter
- **AC-7**: Start, Continue, Read again and Next chapter call `startLibraryGame(bookId)`, which now returns a promise. It loads the chapter the player will type first, and only after the text has loaded does it add the book to progress (for Start and Read again), set `status: 'playing'`, and send `game_start`. A failed load never uses a reading slot, never changes progress, and sends no `game_start`.
- **AC-8**: While a chapter loads, the button that started it shows "Opening..." and is disabled, and a second press of any Start, Continue, Read again or Next chapter button does nothing (one load at a time, tracked by `libraryOpening` in the store).
- **AC-9**: If the load fails, the player stays where they were (the Library view or the chapter results screen). An inline message under the button reads "Could not open this chapter. Check your connection and try again." and the button can be pressed again to retry. If the same chapter fails twice in a row, the message adds "If this keeps happening, reload the page." Saved progress, points and badges are untouched.
- **AC-10**: If the player's status changed while the chapter was loading (for example, a run of another mode started), the loaded text is discarded and no Library run starts.
- **AC-11**: During a Library run, the typing screen, the periodic saves, Save and Quit, and the chapter end all use the text loaded at start (held in the store as `libraryChapter`), never a fresh load. A run never starts without its text.

Prefetch
- **AC-12**: When a Library run starts, the next chapter of that book (if there is one) is fetched in the background. A failed prefetch is silent and does not affect the run. Pressing Next chapter after it succeeded starts with no visible loading state.

Saves and content
- **AC-13**: A save written before this change resumes at exactly the same character after it: metadata lengths equal the lengths the old code computed from the same source file, so `resumeChapter` treats the save as valid.
- **AC-14**: Real book text lives in `src/content/books/<book-id>.json` (shape under *Source file contract*). `otgan-kunlar-full.json` is moved to `src/content/books/otkan-kunlar.json` unchanged. Entries with `number: null` (the O'tkan kunlar foreword) are skipped, as now.
- **AC-15**: The 4 placeholder books keep `placeholderChapters` in TypeScript, have the same `Book` shape (metadata plus a loader), and their loader resolves at once with no chunk. Swapping a placeholder for real text is: add `src/content/books/<book-id>.json`, change that book's line in `books.ts` to use the plugin's entry. No other code changes.
- **AC-16**: The 0006 AC-2 text check still runs on every paragraph of every chapter of every book, by loading each chapter in the test.

Analytics
- **AC-17**: A failed chapter load sends `library_chapter_load_failed` with `book_id`, `chapter_id` and `attempt` (1 or 2 and up), through a new `trackLibraryChapterLoadFailed()` in `src/lib/analytics.ts`. A failed prefetch sends nothing.

## Decision

**Chosen option**: Option 1: a Vite plugin that splits each book source into always loaded metadata and one lazily loaded chunk per chapter.

Book display info (title, author, color, cover) stays in `books.ts`. A small plugin in the Vite config reads `src/content/books/*.json`, cleans each chapter with the shared `sourceParagraphs`, and serves two kinds of virtual modules (modules made by the plugin, with no file on disk): one metadata module with every real book's chapter ids, titles and lengths plus a loader per chapter, and one module per chapter holding only its paragraphs. The store loads the chapter before a run starts, keeps it for the whole run, and quietly prefetches the next one.

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Data shapes

```ts
// src/constants/books.ts
export type ChapterMeta = {
  id: string
  /** Display only. */
  title: string
  /** chapterText(paragraphs).length of the loaded chapter. Saves are checked against it. */
  length: number
}

export type Book = {
  id: string
  title: string
  author: string
  language: 'en' | 'ru' | 'uz'
  color: BadgeColor
  coverImage?: string
  chapters: readonly ChapterMeta[]
  /** The chapter's paragraphs. Rejects when the chunk cannot be fetched. */
  loadChapter: (chapterId: string) => Promise<readonly string[]>
}

// src/store/gameStore.ts (new state)
libraryChapter: { bookId: string; chapterId: string; paragraphs: readonly string[] } | null
libraryOpening: string | null   // the book id being loaded, or null
```

The old `Chapter` type (`{ id, title, paragraphs }`) goes away. Text is a plain `readonly string[]` that only exists after a load.

### Source file contract (`src/content/books/<book-id>.json`)

The file name is the book id. Shape (the current Wikisource export already matches it):

```json
{ "title": "...", "author": "...", "language": "uz", "source": "...", "license": "...",
  "chapters": [{ "id": "bob-01", "number": 1, "title": "...", "text": "raw text, one paragraph per line" }] }
```

The plugin uses `chapters[].id`, `number`, `title` and `text`, plus the top level `language` (for part labels). Entries with `number: null` are skipped. A chapter's display title is `` `${number}. ${title}` `` ("1. Otabek Yusufbek Hoji O'g'li"), except when the title already starts with its own number, as in "1-bob", which stays as written.

The file is left as published. `sourceParagraphs` (in `src/engine/bookText.ts`) cleans each chapter's `text` for typing: it removes Wikisource footnotes (`[efn_notes]...[/efn_notes]`), turns `…` into `...`, drops quote marks, brackets and the dialogue dash at the start of a line, turns other dashes into `-`, and tidies spaces. Anything it misses is caught by the character check in the test (AC-16), not by the plugin.

A chapter whose cleaned text is longer than `LIBRARY_MAX_CHAPTER_CHARS` is served as parts. The splitting rule, part ids (`<chapter id>-<n>`) and part titles are defined once, in 0006 AC-2, *Long chapters*; this spec does not repeat them.

The plugin fails the build (with the file and chapter id in the message) when:
- the file does not parse, or has no `chapters` array;
- a chapter has no `id` or `text`;
- chapter ids repeat in the source;
- a kept chapter cleans down to zero paragraphs;
- a single paragraph is longer than `LIBRARY_MAX_CHAPTER_CHARS` (30000), since no cut between paragraphs could make it fit;
- a part id made by splitting equals another chapter's id (for example a source chapter `bob-10-1` next to a split `bob-10`).

### Plugin (`vite/libraryBooksPlugin.ts`, used in `vite.config.ts`)

- `virtual:library-books` exports `LIBRARY_BOOKS: Record<string, { chapters: ChapterMeta[]; loadChapter: (id: string) => Promise<readonly string[]> }>`, one entry per source file. Each `loadChapter` is a map from chapter id to `() => import('virtual:library-chapter/<book-id>/<chapter-id>')`, so Vite sees a fixed list of dynamic imports and emits one chunk per chapter. An unknown chapter id rejects.
- `virtual:library-chapter/<book-id>/<chapter-id>` exports `default` = that chapter's cleaned paragraphs.
- Lengths are computed in the plugin from the same cleaned paragraphs: `paragraphs.join(' ').length`.
- A split chapter (0006 AC-2, *Long chapters*) appears in the metadata as its parts, in order, and each part is its own chunk. The source chapter's own id is not served. So "one chunk per chapter" in this spec means one chunk per served chapter or part.
- The plugin calls `addWatchFile` on each source file, so editing a book in dev reloads it.
- Vitest uses the same Vite config, so tests import and load the same modules.
- Type declarations for both virtual ids live in `src/virtual-library-books.d.ts`.

`sourceParagraphs` moves from `engine/library.ts` to a new file `src/engine/bookText.ts` with no imports, so the Vite config and the guard script can load it alone. `engine/library.ts` reexports it.

### Engine changes (`src/engine/library.ts`)

- `chapterText(paragraphs)` and `paragraphStarts(paragraphs)` take paragraphs, not a `Chapter`.
- `chapterBaseline`, `resumeChapter`, `finishChapter`, `startBook`, `freshEntry` and `bookProgressChars` read `ChapterMeta.length` instead of computing it from text.
- `applySave(entry, book, text, snapshot)` takes the current chapter's text as a string. If the entry's chapter is stale (the existing rule), it still counts from zero.
- `placeholderChapters` returns `{ chapters: ChapterMeta[]; loadChapter }`, its loader resolving at once with the generated paragraphs.

### Store flow (`startLibraryGame`)

1. Reject at once (return `'blocked'`) if the book is unknown, the 3 book limit applies, or `libraryOpening` is set.
2. Work out the chapter the player will type: `resumeChapter(existing entry or a fresh one, book)`. This uses metadata only.
3. Set `libraryOpening: bookId`, remember the current `status`, then `await book.loadChapter(chapter.id)`.
4. On failure: clear `libraryOpening`, send `library_chapter_load_failed`, return `'failed'`. Nothing else changes.
5. On success: clear `libraryOpening`. If `status` changed meanwhile, return `'blocked'` (AC-10). Otherwise run today's start: add the book to progress if new, set `libraryChapter` and `status: 'playing'` in one `set` call, send `game_start`, and start the prefetch of the next chapter (a call to `loadChapter` whose result and error are ignored).
6. Return `'started'`.

The return type becomes `Promise<'started' | 'blocked' | 'failed'>`. The two calling components keep their own failure count per chapter for the message in AC-9.

`saveLibraryProgress` and `endLibraryGame` use `libraryChapter` and do nothing when it is missing or belongs to another book. `resetToMenu` and every other run end clear `libraryChapter`.

Caching: the browser's module system already keeps each loaded chunk, so a second load of the same chapter in one page visit is instant and needs no cache of our own. Nothing is stored in `localStorage`.

### Bundle guard (`scripts/check-book-bundle.mjs`)

Runs after `vite build` (the `build` script becomes `tsc -b && vite build && node scripts/check-book-bundle.mjs`). For each source file it takes a sentinel: the first run of 40 characters in the raw text made only of ASCII letters, spaces, `,` `.` and `'` (cleaning never changes such a run). It reads `dist/index.html`, collects the entry script and every `modulepreload` file, and fails with the book id and file name if any of them contains a sentinel.

### Value sourcing

| Action | Value produced or displayed | Source |
|---|---|---|
| Shelf, Library view | "Chapter N of M", M | index of `entry.chapterId` in `book.chapters` (metadata), `book.chapters.length` |
| Shelf, Library view | chapter percent | `entry.typed.length` (saved) and `ChapterMeta.length` |
| Shelf, Library view | whole book progress | sum of `ChapterMeta.length` before the current chapter plus `entry.typed.length`; total = sum of all lengths |
| `resumeChapter` | whether a save is valid | `entry.length` (saved) compared with `ChapterMeta.length` (plugin, from the cleaned source) |
| `startLibraryGame` | which chapter to load | `resumeChapter` on the saved entry, or `book.chapters[0]` for a new book |
| `startLibraryGame` | chapter text | `book.loadChapter(chapterId)`: the chapter chunk for real books, the generated paragraphs for placeholders |
| `startLibraryGame` | next chapter to prefetch | `book.chapters[index + 1]` from metadata; none after the last |
| Typing screen | passage and paragraph breaks | `chapterText(libraryChapter.paragraphs)`, `paragraphStarts(libraryChapter.paragraphs)` |
| `applySave`, `endLibraryGame` | correct characters, points | `libraryChapter` text compared with the snapshot's `typed` (from the typing screen) |
| `LibraryResults` | "Chapter N of M done", lengths | `lastLibraryResult` (already stored) and metadata |
| Load failure message | which wording (first or repeat) | failure count kept in the calling component, per chapter id |
| `library_chapter_load_failed` | `book_id`, `chapter_id`, `attempt` | the call's arguments and the component's failure count passed in |
| Bundle guard | sentinel sentence | first qualifying 40 character run in each `src/content/books/*.json` |

### Key invariants

- No module that the dashboard imports eagerly may import chapter text. Only `virtual:library-books` (metadata and loader functions) is imported eagerly.
- `ChapterMeta.length` is always computed from the exact paragraphs the chapter chunk exports, in the same plugin run.
- A Library run in `playing` or `paused` always has a `libraryChapter` for its book and current chapter.
- A failed load changes no saved data.
- Book and chapter ids stay permanent, as in 0006.

### Security model

No change. Content is public domain text served as static files from the same origin. No accounts, no new data stored.

### Configuration required

None. No new environment variables. No new dependencies (the plugin uses Vite's own plugin API).

### Critical test scenarios

- Happy path: metadata for O'tkan kunlar lists 57 chapters with lengths; loading `bob-25` returns paragraphs whose joined length equals its metadata length. Verifies **AC-2**, **AC-6**.
- Every chapter of every book passes `libraryTextProblems` after loading. Verifies **AC-16**.
- `startLibraryGame` with a loader that rejects: returns `'failed'`, progress, slots, points and status unchanged, no `game_start`, one `library_chapter_load_failed`. Verifies **AC-7**, **AC-9**, **AC-17**.
- `startLibraryGame` called twice before the first load resolves: the second returns `'blocked'` and only one load runs. Verifies **AC-8**.
- Status changes while the load is pending: no run starts. Verifies **AC-10**.
- A save made with the old code's `length` for `bob-25` (computed from the same source) resumes at the same `typed`. Verifies **AC-13**.
- Prefetch: starting chapter 3 calls the loader for chapter 4; a rejected prefetch changes nothing. Verifies **AC-12**.
- Placeholder book: starts with no chunk, same flow. Verifies **AC-15**.
- Build: `npm run build` passes; then copying a chapter's text into an eagerly imported file makes it fail with the book id. Verifies **AC-1**, **AC-4**.

## Build plan

No build approach is recorded for this project, so this follows end to end slices: first a thin path that makes one real chapter load lazily through every layer, then the rest.

1. Move `src/content/otgan-kunlar-full.json` to `src/content/books/otkan-kunlar.json` unchanged, and move `sourceParagraphs` into `src/engine/bookText.ts` (reexported from `engine/library.ts`). Satisfies **AC-14**.
2. Write `vite/libraryBooksPlugin.ts` with the two virtual modules, the source checks and `addWatchFile`; register it in `vite.config.ts`; add `src/virtual-library-books.d.ts`. Remove the `resolveJsonModule` setting added for the direct import if nothing else needs it. Satisfies **AC-2**, **AC-6**, **AC-14**.
3. Change the engine to the new shapes: `ChapterMeta`, `chapterText`/`paragraphStarts` on paragraphs, length from metadata, `applySave` taking text, `placeholderChapters` returning metadata plus loader. Update `engine/library.test.ts`. Satisfies **AC-5**, **AC-13**, **AC-15**.
4. Rebuild `BOOKS` in `books.ts`: O'tkan kunlar from `LIBRARY_BOOKS['otkan-kunlar']`, the other 4 from `placeholderChapters`. Update `books.test.ts` to load every chapter for the text check and the length check. Satisfies **AC-5**, **AC-6**, **AC-15**, **AC-16**.
5. Store: `libraryOpening`, `libraryChapter`, the async `startLibraryGame` flow, `saveLibraryProgress`/`endLibraryGame` reading `libraryChapter`, clearing it on every run end, and the next chapter prefetch. Update `store/library.test.ts` (async starts, failure, double press, status change, prefetch). Satisfies **AC-7**, **AC-8**, **AC-10**, **AC-11**, **AC-12**.
6. `LibraryScreen` reads `libraryChapter` instead of `findBook(...).chapters`. `LibraryResults` uses metadata lengths. Satisfies **AC-5**, **AC-11**.
7. Buttons in `BookCarousel` (and `LibraryView` if it still starts runs) and `LibraryResults`: "Opening..." and disabled while `libraryOpening` is set, the inline failure message with the repeat wording, retry on press. Satisfies **AC-8**, **AC-9**.
8. Add `trackLibraryChapterLoadFailed()` to `src/lib/analytics.ts` and call it from the store failure path. Satisfies **AC-17**.
9. Write `scripts/check-book-bundle.mjs` and add it to the `build` script. Run a build and record the entry chunk size against the 350 kB baseline. Satisfies **AC-1**, **AC-3**, **AC-4**.

## Consequences

**Positive**:
- The first load drops back to about its size before the novel and stays there as more books get real text.
- Opening a chapter costs one request of a few kilobytes.
- Lengths and text come from one source in one build step, so a content edit can never leave saves pointing at a wrong length.
- Adding a real book becomes: drop a JSON file in `src/content/books/`, change one line.

**Negative / tradeoffs**:
- Starting a chapter is no longer instant on a cold load or a slow connection, and it can fail. That brings a loading state, an error state and an async store action that did not exist before.
- A plugin with virtual modules is more hidden than a plain import: the chapter modules don't exist as files you can open. The plugin is the one place to read to understand it.
- After a deploy, a tab left open from before can fail to fetch a chapter (the old chunk name is gone). The retry message covers it, and the repeat wording suggests a reload.
- No offline reading of a chapter you have not opened during this page visit.
- `startLibraryGame` changes from sync to async, so every caller and its tests change.

**Neutral**:
- Spec 0006 AC-1, AC-2 and AC-7 are amended by this spec. `/sync` should add the new layout (`src/content/books/`, the plugin, `bookText.ts`, `libraryChapter`) to `AGENTS.md`.
- Building now runs one extra small script.

## Migration plan

**Strategy**: no data migration needed. Saved progress keeps its exact format and stays valid (AC-13), because metadata lengths are computed the same way as today.
**Phases**:
1. Ship the whole change in one release (it is one app with no server, so there is no old and new running side by side).
**Rollback**: revert the commit. Saves written by the new code have the same format, so the old code reads them.
**Risks**: a mistake in the length calculation would reset players' current chapter on resume. AC-6 and AC-13 tests guard this.

## Follow-up

- [ ] After building, run `/sync` to record the content folder, the plugin and the async start in `AGENTS.md`.
- [ ] Optional later: prefetch the current chapter of each book in progress while the Library view is open, if the loading state turns out to be noticeable (left out for now by choice).

## Rationale

Reasoning and options: see [rationale.md](rationale.md).
