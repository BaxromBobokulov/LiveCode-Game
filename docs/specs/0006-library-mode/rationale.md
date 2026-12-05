# 0006. Library mode: rationale

## Context

Word Rush (0005) is a single passage typing test. Every run stands alone, and nothing carries over except points and averages. Library asks for the opposite: long texts typed over many short breaks, so progress has to survive reloads, and the player needs a reason to come back (a badge per book). The typing mechanic itself is settled and shipped. The new design surface is book structure, saved progress, a limit on open books, and a reward.

These decisions were fixed before this spec: chapters are typed in order; you resume at the exact character where you stopped (amended 2026-12-04, first it was the start of a passage); at most 3 books are in progress, and abandoning one resets it; desktop only; one badge per finished book, shown in Settings; Word Rush's 0.4 points per character; the runs feed the shared Avg WPM and Avg Accuracy; 5 books, Uzbek classics in Uzbek and foreign classics in their original language; placeholder text for now.

Forces: `AGENTS.md` asks for plain data and pure functions in `src/engine/`, all storage through `storage.ts` that never throws, no new libraries, and no extracting components before repetition appears. Word Rush's passage rules allow ASCII only and no apostrophe, because of dead keys. Its engine treats every non ASCII key as a layout mistake. Both rules clash with Uzbek (which writes `o'`, `g'`) and Russian (Cyrillic). The dashboard has no router: views are local state that resets to Home on every remount, and that remount happens after every run. The phone tab bar holds exactly 5 items.

If these points are left open, /develop would have to invent how progress is shaped and when it is saved, which a later change can't easily fix once players have saved data.

## Options considered

### A. Resume point (amended 2026-12-04)

The first version of this spec resumed at the start of a short passage (200 to 400 characters). It was changed to exact character resume inside each book's real chapters. Real chapters run to thousands of characters, which can be an hour of typing, and passage boundaries invented by us would cut sentences in places the author never meant.

**Exact character, with the typed text saved (chosen).** The entry saves the chapter id, the typed text, and the chapter's counters.
- Pros: nothing typed is ever lost. Backspace works across sessions, and the player's mistakes are still on screen when they return, so resuming feels the same as never having left.
- Cons: more state to save and check (up to 30000 characters per book), saves during typing instead of only at a clean boundary, and a chapter's WPM blends every session.

**Exact character, offset only, earlier text locked.** Save the offset and the counts. Text before the offset is locked as "done".
- Pros: a tiny entry and no typed text to check.
- Cons: Backspace stops at the resume point, and right and wrong marks from earlier sessions are gone. You chose to keep them.

**Passage start (the first version).**
- Pros: one number per book, saved once per passage.
- Cons: up to a passage lost on every quit, and it does not fit real chapters.

### A2. When points and averages count (new)

**At every save, banking only the growth (chosen).** Points use a high water mark of correct characters per chapter. The typing totals gain the growth in counters and seconds since the last save.
- Pros: a long chapter rewards every session, not only the last one. A save is an absolute snapshot compared with stored values, so repeating it (StrictMode, `pagehide` after a pause) adds nothing. The high water mark means deleting and typing text again never earns twice.
- Cons: banked points can be slightly above the final text's points when a player deletes good text and stops (accepted, and it can't be farmed).

**Only at chapter end.**
- Pros: the exact Word Rush rule, with no banking logic.
- Cons: forty minutes of typing across breaks shows nothing until the chapter ends, and a player who never finishes earns nothing.

### A3. Paragraphs and rendering (new)

**Paragraphs joined by a typed Enter, shown as a break with a `↵` mark (chosen, amended 2026-12-05).** The first version had players type the joining space with Space, so no new key rule was needed and Enter stayed ignored as in Word Rush. In practice that was confusing: the screen shows `↵`, which reads as "press Enter", but only Space worked and Enter did nothing. It misled the team too (it was first reported as a bug). So the key now matches the mark. The rule is Library only and lives at the break alone (`classifyBreakKey`), so Word Rush, Syntax Rush and every other position keep their keys.

The text keeps a plain space at each break, and Enter types that space. Space at a break types a stand in character (`BREAK_MISTAKE`) that book text can never hold. This way the chapter text, chapter lengths, points, accuracy and the save format all stay as they were, and saves made under the old rule (a space at each break) still resume with those breaks counted correct. The runner up stored a line break in the text itself: more literal, but it changes every chapter's text and needs a migration for every existing save.

Rendering: a 30000 character chapter as one span per character, all rendered again on every key, would be too slow (0005 already called 400 spans the one place to watch). Each paragraph is a memoized block, and a paragraph with nothing typed renders as one text run. So a key press renders only the caret's paragraph. The runner up, a sliding window of mounted paragraphs, mounts less, but it makes the scroll position jump as paragraphs come and go. Measure first, and add it only if the performance check fails.

### A4. When to save (new)

**Every 5 s while typing (only when changed), on every pause, on `pagehide`, and on Save and Quit (chosen).** A hidden tab and a blur already pause the run, so the pause save covers leaving the page in most browsers, and `pagehide` covers closing it. The runner up was saving on every key: simpler to reason about, but it rewrites up to 200 KB of JSON several times a second.

### B. What to store per book

**Exact place + chapter counters + per book `TypingTotals` (chosen).**
- Pros: the book totals use the same four number shape and math as `progress.ts`, so the badge can show the book's real WPM and accuracy with no new formula. The chapter counters give the chapter's results across sessions.
- Cons: more fields, and the totals have to be reset on abandon and on Read again (done by removing the entry).

**Place only.**
- Pros: smallest.
- Cons: the badge could only show a date, and chapter results could not span sessions.

### C. Badge storage

**Its own key, `bookId → { earnedAt, wpm, accuracy }` (chosen).**
- Pros: abandon and Read again can delete progress freely without touching badges.
- Cons: two keys to validate and to clear on reset.

**Inside the progress key.**
- Pros: one key.
- Cons: every progress removal has to carefully keep the badge, which is the one rule most likely to be broken later.

### D. Typing screen reuse

**Extract a shared `TypingScreen` with `KeyRules` (chosen).**
- Pros: a single implementation of caret, scroll, pause, timing and the finish that fires once (the subtle StrictMode fix of 0005 AC-16b). Library gets every future fix for free.
- Cons: touches a shipped screen. A missed prop could change Word Rush.

**Make `WordRushScreen` aware of the mode.** Pros: no new file. Cons: `mode` branches spread through a 346 line component.

**Copy into `LibraryScreen`.** Pros: zero risk to Word Rush today. Cons: two copies of the hardest code in the app to keep in step. 0005 put off sharing until "repetition actually hurts". A second identical screen is that moment.

### E. Languages

**Per book language with its own character set, normalizing and hint (chosen).**
- Pros: keeps the original language goal. The rules are data (`layoutRules`), so Word Rush is untouched.
- Cons: curators must rewrite unsupported punctuation. The apostrophe brings back the dead key risk that Word Rush avoided.

**Latin only, or English only, for v1.** Pros: simpler. Cons: drops Russian classics, or all the Uzbek ones, which was the point of the mode.

### F. Placement

**A fourth game card that opens a dashboard view (chosen).**
- Pros: follows the 0004 pattern (`games.ts` drives the hero and the cards), keeps the 5 item phone bar, and the keyboard gate stops phones before they reach a page they can't use.
- Cons: Library has no nav item of its own. Coming back from a run needs the "`mode === 'library'` at mount" rule.

**A new nav item.** Pros: always visible. Cons: a sixth item crowds the phone bar with a page phones can't use.

### G. The limit and abandoning

**Inline note plus an inline confirm (chosen).** It is the Reset Progress pattern players have already seen: Cancel gets focus, and nothing happens by accident.
- Cons: two clicks to abandon.

**A swap dialog when starting a 4th book.** Pros: fewer steps. Cons: abandoning becomes a side effect of starting, and a modal is new UI.

**Undo toast.** Pros: lightest. Cons: easy to miss, and it needs state to hold the undo.

## Rationale

Real chapters make exact resume necessary rather than nice to have. With chapters of thousands of characters, any boundary based rule loses a lot of work on every break, and Library exists for short breaks. Saving the typed text keeps the resumed screen honest (the same marks, and Backspace still works). Its cost, a larger entry, fits easily in `localStorage`.

The hard part is counting each character once while saves happen often and from several events. Sending absolute snapshots and banking only the growth turns that into a pure, repeatable function (`applySave`). Its rules are unit testable on plain objects, as `AGENTS.md` asks, and it is safe under StrictMode without the ref guards 0005 needed for its single finish. The high water mark for points closes the one farming loophole that saving typed text opens (delete and type again). The chapter end keeps its Word Rush role: the one `game_over`, the results screen and the move to the next chapter.

The store stays the only writer, with pure functions doing every calculation. That makes the limit, the content edit fallbacks and "never grant a badge by accident" unit testable. The two keys are split by lifetime: progress is temporary (created on start, deleted on finish or abandon), and badges are permanent. Each entry is validated on its own, so one corrupted book never wipes the others.

Extracting `TypingScreen` is justified now, and wasn't in 0005, because the second user of it is identical in every behavior except three small rules (normalize, mismatch, hint). Those become a `KeyRules` object, and the alternative is a second copy of the AC-16b finish logic. Languages are handled by data, not by branches, so the Word Rush path passes its old rule set and does not change.

Ignoring unknown ids, and restarting a chapter whose text length changed, protects players from your own content edits. Neither one can grant a badge, because a badge is earned only inside `endLibraryGame`. Opening the shell on Library when `mode` is `'library'` reuses state the store already keeps (`resetToMenu` leaves `mode` alone), so the trip back to the bookshelf needs no new store field.

## Out of scope (from the request)

Music/Karaoke mode, any backend or leaderboard, the final excerpt content (a curation follow up), and Library art.
