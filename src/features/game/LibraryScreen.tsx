import { useCallback, useMemo, useState } from 'react'
import { findBook } from '../../constants/books'
import { chapterText, layoutRules, paragraphStarts, resumeChapter } from '../../engine/library'
import type { ChapterSnapshot } from '../../engine/types'
import { useGameStore } from '../../store/gameStore'
import { TypingScreen } from './TypingScreen'

// Library (spec 0006): one chapter of a book on the shared TypingScreen,
// starting from the exact saved place. Saves go to the store, which banks
// points and typing totals as they grow (AC-14). The chapter's text was
// loaded by startLibraryGame before the run started (spec 0007, AC-11).

export function LibraryScreen() {
  const bookId = useGameStore((state) => state.libraryBookId)
  const book = findBook(bookId)

  // The place is read once per mount; later saves must not restart the screen.
  // A replay (spec 0008) starts from its own empty state, never the saved place.
  const [start] = useState(() => {
    const { library, libraryChapter, libraryReplay } = useGameStore.getState()
    const entry = libraryReplay ?? (bookId ? library[bookId] : undefined)
    if (!book || !entry || libraryChapter?.bookId !== book.id) return null
    const place = resumeChapter(entry, book)
    if (place.chapter.id !== libraryChapter.chapterId) return null
    const { paragraphs } = libraryChapter
    return { ...place, replay: libraryReplay !== null, text: chapterText(paragraphs), starts: paragraphStarts(paragraphs) }
  })

  const keyRules = useMemo(() => layoutRules(book?.language ?? 'en'), [book?.language])
  const onSave = useCallback((snapshot: ChapterSnapshot) => useGameStore.getState().saveLibraryProgress(snapshot), [])
  const onFinish = useCallback((snapshot: ChapterSnapshot) => useGameStore.getState().endLibraryGame(snapshot), [])

  // startLibraryGame always leaves a known book in progress with its chapter
  // loaded; this only keeps the types honest.
  if (!book || !start) return null
  const { chapter, index, resume, text, starts, replay } = start

  return (
    <TypingScreen
      key={`${book.id}:${chapter.id}`}
      text={text}
      keyRules={keyRules}
      label={`${book.title} · ${chapter.title} (${index + 1} of ${book.chapters.length})`}
      paragraphStarts={starts}
      resume={resume}
      quitLabel={replay ? 'Quit to Chapters' : 'Save and Quit'}
      onSave={onSave}
      onFinish={onFinish}
    />
  )
}
