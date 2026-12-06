import { useEffect, useState } from 'react'
import { BookMedallion } from '../../components/BookMedallion'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, PlayIcon } from '../../components/icons'
import { findBook } from '../../constants/books'
import { bookProgressChars, chapterAction } from '../../engine/library'
import { useGameStore } from '../../store/gameStore'
import { ScreenFrame } from './ScreenFrame'
import { SignInNudge } from '../auth/SignInNudge'
import { keyboardGateNote, useCanPlaySyntaxRush } from './useCanPlaySyntaxRush'
import { useOpenChapter } from './useOpenChapter'

/**
 * How long the buttons ignore input after the screen appears, in ms. Same rule
 * as every other Game Over screen: the last key of the chapter is often still
 * being pressed, and must not start the next chapter straight away.
 */
const INPUT_LOCK_MS = 400

/** Active seconds as m:ss, rounded down. */
function formatTime(seconds: number): string {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-line bg-surface/60 px-4 py-2">
      <span className="text-sm font-medium text-muted">{label}</span>
      <span className="text-2xl font-extrabold text-ink tabular-nums">{value}</span>
    </div>
  )
}

/** Results of a finished Library chapter (spec 0006, AC-17), or of a replay (spec 0008, AC-15, AC-16). */
export function LibraryResults() {
  const result = useGameStore((state) => state.lastLibraryResult)
  const library = useGameStore((state) => state.library)
  const badges = useGameStore((state) => state.libraryBadges)
  // Next chapter loads the chapter first (spec 0007, AC-8, AC-9).
  const { open, opening, errorFor } = useOpenChapter()
  const resetToMenu = useGameStore((state) => state.resetToMenu)
  const canPlay = useCanPlaySyntaxRush()

  const [inputReady, setInputReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setInputReady(true), INPUT_LOCK_MS)
    return () => clearTimeout(timer)
  }, [])

  const book = findBook(result?.bookId)
  if (!result || !book) return null

  // The book bar: every chapter up to and including this one is done.
  const lengths = book.chapters.map((chapter) => chapter.length)
  const busy = opening !== null
  const loadError = errorFor(book.id)
  const total = lengths.reduce((sum, length) => sum + length, 0)
  // After a saved read, every chapter up to this one is done. A replay leaves the
  // saved place where it was, so the bar shows that place instead.
  const done = result.replay
    ? badges[book.id] && !library[book.id]
      ? total
      : bookProgressChars(library[book.id], book).done
    : lengths.slice(0, result.chapterIndex + 1).reduce((sum, length) => sum + length, 0)

  // The next button (spec 0008, AC-16), from the chapter after this one.
  const next = result.bookFinished ? undefined : book.chapters[result.chapterIndex + 1]
  const nextAction = next ? chapterAction(library, badges, book, next.id) : 'locked'
  const nextLabel =
    nextAction === 'replay' || !result.replay ? 'Next chapter' : `Continue chapter ${result.chapterIndex + 2}`

  return (
    <ScreenFrame>
      <h1 className="-rotate-3 text-5xl leading-none font-extrabold tracking-tight italic">
        {result.bookFinished ? (
          <>
            <span className="text-ink">Book </span>
            <span className="text-accent">finished!</span>
          </>
        ) : (
          <>
            <span className="text-ink">Chapter </span>
            <span className="text-accent">done!</span>
          </>
        )}
      </h1>

      {/* pt-6 keeps the title clear of the tilted heading, even when the
          badge block makes this group tall enough to reach it. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-6 text-center">
        <p className="text-base font-semibold text-ink">{book.title}</p>
        <p className="text-sm text-muted">{book.author}</p>
        {result.bookFinished && (
          <div className="mt-3 flex flex-col items-center gap-2">
            <BookMedallion color={book.color} earned />
            <p className="text-sm font-bold text-gold">{result.badgeIsNew ? 'Badge earned' : 'Finished again'}</p>
          </div>
        )}
      </div>

      <div className="mb-6 flex w-full flex-col items-center gap-1">
        <p className="text-lg font-medium text-muted">Your Speed</p>
        <p className="text-6xl leading-none font-extrabold text-ink tabular-nums">
          {result.wpm}
          <span className="ml-2 text-2xl text-muted">WPM</span>
        </p>
        <div className="mt-3 flex gap-3">
          <Stat label="Accuracy" value={`${result.accuracy}%`} />
          <Stat label="Time" value={formatTime(result.seconds)} />
        </div>
        <p className="mt-3 text-base font-semibold text-gold tabular-nums">+{result.points} points</p>

        <div className="mt-3 flex w-full flex-col gap-1.5">
          <div
            role="progressbar"
            aria-label={`${book.title} progress`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <span className="text-sm text-muted tabular-nums">
            {result.replay
              ? `Chapter ${result.chapterIndex + 1} of ${result.chapterCount}, read again`
              : `Chapter ${result.chapterIndex + 1} of ${result.chapterCount} done`}
          </span>
        </div>
      </div>

      <div className="flex w-full flex-col gap-3">
        {/* No autoFocus on purpose: a key still held from the chapter must not land on a button. */}
        {next && nextAction !== 'locked' && (
          <>
            <Button
              aria-disabled={!canPlay || busy || undefined}
              aria-busy={busy || undefined}
              aria-describedby={[!canPlay && 'library-results-gate', loadError && 'library-results-error'].filter(Boolean).join(' ') || undefined}
              className={canPlay && !busy ? '' : 'cursor-not-allowed opacity-50'}
              onClick={() => {
                if (inputReady && canPlay && !busy) void open(book.id, nextAction === 'replay' ? next.id : undefined)
              }}
            >
              <PlayIcon />
              {busy ? 'Opening...' : nextLabel}
            </Button>
            {!canPlay && (
              <p id="library-results-gate" className="text-sm text-muted">
                {keyboardGateNote('Library')}
              </p>
            )}
            {loadError && (
              <p id="library-results-error" role="alert" className="text-sm font-medium text-danger">
                {loadError}
              </p>
            )}
          </>
        )}
        <Button variant="secondary" onClick={() => inputReady && resetToMenu()}>
          <ArrowLeftIcon className="size-4" />
          Back to chapters
        </Button>
      </div>
      <SignInNudge ready={inputReady} />
    </ScreenFrame>
  )
}
