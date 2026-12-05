# 0007. Lazy loaded book text: rationale

## Context

Library (spec 0006) keeps every book in `src/constants/books.ts` as one array with the full text inline. That was fine while books were short excerpts and placeholders. When the full O'tkan kunlar novel (57 chapters, 708 kB of raw text, 255 kB gzipped) was added by importing its JSON straight into `books.ts`, the entry chunk grew from about 350 kB to 1,051 kB (364 kB gzipped). `BOOKS` is imported by the dashboard (`BookCarousel`, `GameCard`, `SettingsView`, `LibraryView`) and by the store, so the whole novel downloads on first visit, even for a player who never opens the Library. `AGENTS.md` asks that the game stays small enough to lazy load inside the main LiveCode app, and 4 more books are due to get real text, which would make this several times worse.

The constraint is that not everything can wait. The shelf shows "Chapter N of M · P%" and a whole book progress bar for books in progress, and `resumeChapter` decides whether a saved place is still valid by comparing the saved `length` with the chapter's length. All of that needs each chapter's length before the player opens the book. Today the length is computed from the text, so lengths and text arrive together.

A code read shows the text itself is needed in only three places, all after a book is opened: the typing screen (`LibraryScreen`), the save step (`applySave`, which counts correct characters) and the chapter end (`endLibraryGame`). Everything else (`resumeChapter`, `finishChapter`, `startBook`, `bookProgressChars`, `abandonBook`, `LibraryResults`) needs only lengths.

The text also goes through a cleanup step (`sourceParagraphs`) that removes quote marks, dashes and brackets. Saved lengths are lengths of the cleaned text, so any stored length must come from exactly the same cleanup, or every player's current chapter would silently reset (the stale save rule in 0006 AC-16).

Measured sizes for O'tkan kunlar, gzipped: whole book 255 kB; one chapter 0.6 kB smallest, 4.4 kB median, 11.4 kB largest. A long chapter (up to about 28,000 characters) takes a typical student one to two hours of typing, spread over many breaks.

## Options considered

Two questions were decided together: how big each lazy piece is, and where the metadata and text are produced.

### Option 1: Vite plugin, one chunk per chapter (chosen)

A small plugin reads each `src/content/books/<book-id>.json`, cleans it with `sourceParagraphs`, and serves a metadata module (ids, titles, lengths, loaders) plus one virtual module per chapter. The dashboard imports only the metadata.

**Pros**:
- Opening a chapter downloads about 4 kB instead of 255 kB.
- Lengths and text come from one cleanup in one build step, so they cannot drift.
- Nothing generated is committed, and adding a book is dropping a file.
- No new dependency; Vitest runs the same plugin.

**Cons**:
- Virtual modules are less visible than files; you read the plugin to understand them.
- One network request per chapter opened, which can fail.

### Option 2: one dynamic import per book

Keep one JSON per book and `import()` the whole book when it is opened. Metadata (lengths) still needs its own small file.

**Pros**:
- The least code: one `import()` per book, no per chapter wiring.
- After the first open, the whole book is cached for the page visit.

**Cons**:
- Opening O'tkan kunlar on a phone downloads 255 kB to type one chapter, and each real book adds its own large chunk.
- The metadata still has to be produced and kept in sync with the text, so a build step or a script is needed anyway.

### Option 3: a script that writes metadata and chapter files into the repo

An npm script generates `meta.json` and per chapter JSON files, committed, with a test that fails if they are out of date.

**Pros**:
- Plain files you can open and diff; plain `import.meta.glob` at runtime.

**Cons**:
- Two copies of every book in the repo (source and generated), and a step to remember after every content edit.
- The script must share the TypeScript cleanup with the app, which needs extra tooling to run TypeScript from Node.

### Option 4: curator splits files by hand

Whoever adds a book writes the metadata and chapter files.

**Pros**:
- No tooling at all.

**Cons**:
- A hand typed or stale length silently resets players' saves. The one invariant that matters is left to care.

## Rationale

The force that decides this is the save format. Saves are checked against chapter lengths of cleaned text, so the metadata must be computed by the same cleanup as the text, every time. Options 3 and 4 make that something to remember; option 1 makes it impossible to get wrong, because both come out of one plugin run. Option 2 still needs the same metadata step, so it does not save the build step, it only saves the per chapter wiring.

Given that a build step exists either way, per chapter chunks cost almost nothing more and fit how the Library is used: one chapter per break, often over many breaks. The request count argument for per book chunks does not hold here, because a player opens maybe one chapter per session, and the next one is prefetched. The download size argument against per book chunks grows with every real book.

Loading before the run starts (instead of inside the typing screen) keeps the typing screen, `applySave` and `endLibraryGame` synchronous and unchanged in spirit: a run always has its text. It also means `game_start` only fires for runs that actually began, and a failed load can never take a reading slot. The cost is an async `startLibraryGame` and a short loading state on the buttons, which is accepted.

The placeholder books stay in TypeScript so no fake content files exist that must be deleted later; they implement the same loader, so the rest of the code sees one shape. The post build check targets the exact regression that happened (prose imported eagerly) with a clear failure message, which a size budget would not explain.

Runner up: Option 2 (per book), if the per chapter virtual modules ever prove hard to maintain. Switching would only change the plugin's loader map, not the `Book` shape.
