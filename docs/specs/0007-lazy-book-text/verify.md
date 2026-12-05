# Verify: Lazy loaded book text · spec 0007 · updated 2026-12-05
_Steps derived from spec 0007 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Open the app with DevTools Network open, filter by `bob-`. Load the dashboard and open the Library view → no `bob-*.js` request until you press a button → AC-1, AC-2
- [ ] Press Start on O'tkan kunlar → exactly one `bob-01-*.js` request, then the typing screen shows "O'tkan kunlar · 1. Otabek Yusufbek Hoji O'g'li (1 of 57)", and a `bob-02-*.js` request follows (prefetch) → AC-2, AC-7, AC-12
- [ ] With Network throttled to Slow 3G, press Continue → the button reads "Opening..." and is disabled; pressing it again does nothing → AC-8
- [ ] Set Network to Offline, press Continue on a book whose chapter you have not opened this visit → you stay on the Library view, the message "Could not open this chapter. Check your connection and try again." shows under the button, and the reading slot count and progress bar do not change → AC-9, AC-7
- [ ] Still offline, press it again → the message adds "If this keeps happening, reload the page." Go back online, press again → the chapter opens → AC-9
- [ ] Offline, press Start on a book not in progress → the reading slot count stays the same (no slot used) → AC-7
- [ ] Finish a chapter, then press Next chapter on the results screen → the next chapter opens with no visible "Opening..." (it was prefetched) → AC-12
- [ ] Type part of a chapter, Save and Quit, reload the page, Continue → the same typed text and position come back → AC-11, AC-13
- [ ] With a save made before this change (an O'tkan kunlar save in `livecode-game-library` from the previous build), Continue → it resumes at the same character, not from zero → AC-13
- [ ] Shelf for a book in progress shows "Chapter N of M · title · P%" and the progress bar before any chapter is loaded → AC-5
- [ ] A placeholder book (A Christmas Carol) starts with no chapter request in Network → AC-15

## Commands
- [ ] `npm run build` → passes and prints `check-book-bundle: ok`; the entry `index-*.js` is about 350 kB or less → AC-1, AC-3, AC-4
- [ ] `ls dist/assets/bob-*.js | wc -l` → 57, and no `yozguchidan` chunk → AC-2, AC-14
- [ ] Append a sentence from a book to the entry chunk and run `node scripts/check-book-bundle.mjs` → exits 1 naming `otkan-kunlar` and the file → AC-4
- [ ] `npx vitest run` (from PowerShell) → all pass, including `books.test.ts` (every chapter loaded, length equals metadata, typeable) and the "Loading chapter text on demand" block in `store/library.test.ts` → AC-6, AC-7, AC-8, AC-10, AC-11, AC-12, AC-16, AC-17

## Value sourcing checks
- [ ] Chapter length: for every chapter, `chapterText(await loadChapter(id)).length === ChapterMeta.length` (books.test.ts) → AC-6
- [ ] Old save lengths: metadata lengths equal `chapterText(sourceParagraphs(text)).length` from the raw JSON (books.test.ts) → AC-13
- [ ] Which chapter loads: a book at chapter 2 loads `chapter-2`; a new book loads its first chapter (`chapterToOpen` tests) → AC-7
- [ ] Failure attempt number: the second failed try sends `attempt: 2` with `library_chapter_load_failed` → AC-17

## Acceptance-criteria coverage
- AC-1 build guard + manual Network check · AC-2 chunk count + Network · AC-3 entry size · AC-4 guard negative test · AC-5 shelf before load · AC-6 books.test lengths · AC-7 store tests + offline Start · AC-8 store double press test + throttled click · AC-9 offline retry · AC-10 store status change and abandon tests · AC-11 store save tests + Save and Quit · AC-12 prefetch test + Next chapter · AC-13 books.test old lengths + old save · AC-14 chunk list · AC-15 placeholder test + Network · AC-16 books.test text check · AC-17 store failure test
