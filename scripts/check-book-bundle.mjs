// Fails the build if any Library book text landed in the first download
// (spec 0007, AC-1, AC-4). Runs after `vite build` (see the `build` script).
//
// For each `src/content/books/<book-id>.json` it takes a sentinel: the first
// 40 characters in a row made only of ASCII letters, spaces and , . ' (the
// cleanup in src/engine/bookText.ts never changes such a run). Then it reads
// dist/index.html, collects the entry script and every modulepreload file
// (what the browser loads before the dashboard shows), and checks none of
// them contains a sentinel. Chapter chunks are loaded later, so they are skipped.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const BOOKS_DIR = 'src/content/books'
const DIST = 'dist'
const SENTINEL = /[A-Za-z ,.']{40}/

function sentinels() {
  if (!existsSync(BOOKS_DIR)) return []
  return readdirSync(BOOKS_DIR)
    .filter((name) => name.endsWith('.json'))
    .flatMap((name) => {
      const bookId = basename(name, '.json')
      const { chapters = [] } = JSON.parse(readFileSync(join(BOOKS_DIR, name), 'utf8'))
      for (const chapter of chapters) {
        if (chapter.number === null || typeof chapter.text !== 'string') continue
        // Line by line, so a sentinel never spans two paragraphs.
        for (const line of chapter.text.split(/\r?\n/)) {
          const found = line.match(SENTINEL)
          if (found && !found[0].includes('  ')) return [{ bookId, text: found[0] }]
        }
      }
      console.warn(`check-book-bundle: no sentinel found in ${name}, skipped`)
      return []
    })
}

/** The files the browser loads up front: the entry script plus every modulepreload. */
function eagerFiles() {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8')
  const paths = [
    ...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g),
    ...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g),
  ].map((match) => match[1])
  return [...new Set(paths)].map((path) => join(DIST, path.replace(/^\//, '')))
}

const books = sentinels()
const files = eagerFiles()
if (files.length === 0) {
  console.error('check-book-bundle: no entry script found in dist/index.html')
  process.exit(1)
}

const problems = []
for (const file of files) {
  const code = readFileSync(file, 'utf8')
  for (const { bookId, text } of books) {
    if (code.includes(text)) problems.push(`  ${file} contains text from ${bookId} ("${text}")`)
  }
}

if (problems.length > 0) {
  console.error('check-book-bundle: book text is in the first download (spec 0007, AC-1).')
  console.error(problems.join('\n'))
  console.error('Chapter text must only be reached through a book\'s loadChapter(). See src/constants/books.ts.')
  process.exit(1)
}
console.log(`check-book-bundle: ok, ${files.length} up front file(s) hold no text from ${books.length} book(s).`)
