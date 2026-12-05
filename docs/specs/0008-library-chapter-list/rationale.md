# 0008. Library chapter list for each book: rationale

## Context

Library (spec 0006) saves exactly one place for each book in progress: a chapter id, the typed text, and its counters (`BookProgress` in `src/engine/types.ts`). A player only ever moves forward: `finishChapter` moves the place to the next chapter, and Abandon removes it. So the saved chapter is always the farthest chapter the player has reached. A finished book has a badge (`livecode-game-library-badges`) and no progress entry, unless the player is reading it again.

Today the carousel (`BookCarousel.tsx`) has one action button for the book in focus: Continue, Start, or Read again, plus Abandon. O'tkan kunlar now has 57 real chapters (spec 0007), with descriptive titles such as "Bek oshiq". There is no way to see the chapters, to see how far you are in a book beyond a thin progress bar, or to go back and type a favourite chapter again without abandoning the book and losing the saved place.

The forces: the one saved place must never be lost or moved by browsing; the 3 book limit (`LIBRARY_MAX_IN_PROGRESS`) must keep meaning "books being read"; chapter titles beyond the player's place can give away the story; the list must work for 57 chapters and for the placeholder books with 3; and the save format in `localStorage` is already shipped, so a change to it needs a migration story.

A reference mockup was mentioned when this was requested, but no image was attached. The layout below follows the description given (a highlighted current row, a numbered list) and the existing dashboard look; its difficulty tags and stats block were explicitly out.

## Options considered

### Option 1: Separate replay, place untouched (chosen)

A done chapter opens as its own run. Its typed state lives only in the store's memory. The saved place, its typed text, and the slot count never change. Status is derived from the one saved place plus the badge.

**Pros**:
- No change to the saved data, so no migration and no risk to shipped saves.
- The player can never lose work by browsing back.
- Replays of finished books need no reading slot, so the 3 book limit keeps its meaning.

**Cons**:
- A replay cannot be paused across sessions: closing the tab mid replay loses its place (points already banked stay). Painful only for a very long chapter.
- The store gains a second run kind (`libraryReplay`) that every save and end path must branch on.

### Option 2: Move the bookmark back, with a `reached` field

Tapping chapter 3 moves the book's one place to chapter 3, after a confirm warning that chapter 20's typed text will be lost. A new `reached` index keeps chapters 4 to 20 open.

**Pros**:
- One run kind: every run is a saved read with Save and Quit and resume.

**Cons**:
- The player loses their typed place in the farthest chapter; a confirm softens it but does not fix it.
- Changes the saved format (`reached`), needing validation and a default for old saves.
- Abandon and stale chapter handling grow more cases.

### Option 3: A second saved replay place for each book

Each entry keeps the main place plus an optional replay place (chapter, typed text, counters).

**Pros**:
- Replays can be paused and resumed across sessions; the main place is safe.

**Cons**:
- The biggest data change: two places per book, both validated, both cleared by Abandon, both shown on the list.
- Raises questions with no clear answer (does a finished book's replay take a slot? which place does Continue mean?).

## Rationale

The force that decides it is that the saved place is the most valuable thing a Library player owns: it can hold minutes of typing at an exact character. Option 2 puts that at risk behind a confirm, and option 3 doubles the saved state to protect it. Option 1 protects it by never touching it. Because a player can only move forward, the saved chapter already is the farthest chapter reached, so locking needs no new field at all, and the shipped save format (0006 AC-23) stays exactly as it is.

The cost is that a replay is a single session thing. That is the right trade for a break time game: chapters are typed in sittings, the points bank at every save so no typing is wasted, and the long saved read (with resume) is still there for the story itself.

Smaller calls made with the engineer: locked rows hide their titles (the stated no spoilers goal; titles appear as soon as a chapter is reached); one scroll list instead of pagination or search (57 short rows scroll fast, pagination would hide the current row behind page buttons, and search could only match reached chapters anyway); the carousel button only opens the list (one way in, at the cost of one extra tap before Continue); runs return to the chapter list, not the carousel.

Calls made in this spec without a separate question: a finished book keeps "Read again from the start" as a saved read (runner up: replays only, which would remove the only way to read a whole finished book with resume); focus lands on the heading, not the primary button (runner up: the primary button, faster for keyboard users but unsafe with keys still held from the results screen, the same reason as `INPUT_LOCK_MS`); the list first scrolled with the page rather than inside its own box (runner up: a fixed height inner list, which fights the dashboard's one scroll area and phones).

### Amendment, 2026-12-05: inner scroll from lg up

With the list in the page scroll, the book panel (cover, progress, Continue and Abandon) scrolled out of view as soon as you went down a long book like O'tkan kunlar (57 chapters). The engineer asked for the book to stay in view, so AC-9 now splits by width. From `lg` (1024 px) up, the book panel is sticky and the chapter list scrolls inside its own box, both capped at the window height. Below `lg`, the page scroll stays as it was.

This keeps what the original call was protecting. The worry was phones, where a pinned panel would fill the screen, and phones keep the page scroll. Phones are also not where Library is read: the keyboard gate dims every button that starts a run there, so a phone visitor only browses the list. The worry about fighting the dashboard's scroll area is handled by capping both columns at the window height, so the page has nothing left to scroll.

Testing in the real app showed this works: at 1024×768, 1440×900 and a short 1024×560 window, the page did not scroll, the list scrolled through all 57 chapters, and the book panel stayed at the same spot. At 1024×560 the book panel scrolled inside itself, so Abandon stayed reachable. A 3 chapter book showed a short card with no scrollbar. Two traps came up and are now part of the build: the rows' `sr-only` labels escaped the list and made the page scroll again until the `<ol>` got `relative`, and the cover squashed on short windows until it got `shrink-0`.

Runner up: a sticky book panel with the list left in the page scroll. It keeps one scroll area, but the "Chapters" heading scrolls away and the book panel still needs its own scroll on short windows, so it saves little.

