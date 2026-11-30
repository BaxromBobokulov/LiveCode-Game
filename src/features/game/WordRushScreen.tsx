import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, PauseIcon, PlayIcon } from '../../components/icons'
import pauseMascot from '../../assets/pause-mascot.webp'
import { WORD_BOX_LINES, WORD_CARET_IDLE_MS, WORD_HINT_MS } from '../../constants/game'
import { PASSAGES } from '../../constants/passages'
import type { WordRunState } from '../../engine/types'
import {
  addChar,
  backspace,
  charStates,
  classifyWordKey,
  clockSeconds,
  correctChars,
  currentWordRange,
  deleteWord,
  EMPTY_RUN,
  isFinished,
  NEW_CLOCK,
  passageScrollTarget,
  pauseClock,
  resumeClock,
  startClock,
  type CharState,
} from '../../engine/wordRush'
import { useGameStore } from '../../store/gameStore'

// Word Rush (spec 0005): a typing test drawn with plain DOM, one span per
// character. No canvas and no animation loop: the screen only changes when a
// key is pressed.
//
// The run (typed text and counters) lives in a ref and is advanced by the
// pure engine functions inside the keydown handler. A copy goes into React
// state only so the spans render. The handler, never a state updater, spots
// the finish and calls the store once, so React StrictMode (which runs
// updaters twice in dev) can never add the points twice (AC-16b).

/** Line height of the passage, in em. The box is WORD_BOX_LINES of these tall. */
const LINE_HEIGHT_EM = 1.7

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false

export function WordRushScreen() {
  const passageId = useGameStore((state) => state.passageId)
  // startWordGame always sets a passage; the fallback only keeps the types honest.
  const passage = PASSAGES.find((p) => p.id === passageId) ?? PASSAGES[0]
  const text = passage.text

  const [run, setRun] = useState<WordRunState>(EMPTY_RUN)
  const [idle, setIdle] = useState(true)
  const [capsLock, setCapsLock] = useState(false)
  const [layoutHint, setLayoutHint] = useState(false)

  useEffect(() => {
    // Everything the handlers need is local to this run, so a fresh mount is a fresh run.
    let state: WordRunState = EMPTY_RUN
    let clock = NEW_CLOCK
    let finished = false
    let layoutHintShown = false
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let hintTimer: ReturnType<typeof setTimeout> | undefined

    // Pause time comes only from here, so Esc, blur, a hidden tab and the
    // pause button all share one source (AC-16).
    const unsubscribe = useGameStore.subscribe((now, previous) => {
      if (now.status === previous.status) return
      if (now.status === 'paused') clock = pauseClock(clock, performance.now())
      else if (now.status === 'playing' && previous.status === 'paused') clock = resumeClock(clock, performance.now())
    })

    const pauseGame = () => useGameStore.getState().pauseGame()
    const handleVisibilityChange = () => {
      if (document.hidden) pauseGame()
    }

    const readCapsLock = (event: KeyboardEvent) => {
      // getModifierState is missing on some synthetic events; treat that as off.
      setCapsLock(event.getModifierState?.('CapsLock') ?? false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      readCapsLock(event)
      const store = useGameStore.getState()

      // Esc pauses and resumes; P is a typing key here (AC-19).
      if (event.key === 'Escape') {
        if (event.repeat || finished) return
        if (store.status === 'paused') store.resumeGame()
        else store.pauseGame()
        return
      }
      // Paused or done: leave every key alone, so Space and Enter still press buttons.
      if (store.status !== 'playing' || finished) return

      const keyClass = classifyWordKey(event)
      if (keyClass.kind === 'ignore') return
      // Stop browser shortcuts (quick find on /, page scroll on Space, focus moves on Tab).
      event.preventDefault()
      if (keyClass.kind === 'block') return

      const now = performance.now()
      if (keyClass.kind === 'backspace') state = backspace(state)
      else if (keyClass.kind === 'deleteWord') state = deleteWord(state)
      else {
        clock = startClock(clock, now)
        state = addChar(state, text, keyClass.char)
        if (keyClass.nonAscii && !layoutHintShown) {
          layoutHintShown = true
          setLayoutHint(true)
          hintTimer = setTimeout(() => setLayoutHint(false), WORD_HINT_MS)
        }
      }
      setRun(state)

      // The caret holds still while you type and blinks once you stop (AC-8).
      setIdle(false)
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => setIdle(true), WORD_CARET_IDLE_MS)

      if (isFinished(state, text)) {
        finished = true
        store.endWordGame({
          passageId: passage.id,
          correctChars: correctChars(text, state.typed),
          correctKeys: state.correctKeys,
          totalKeys: state.totalKeys,
          seconds: clockSeconds(clock, now),
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', readCapsLock)
    window.addEventListener('blur', pauseGame)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', readCapsLock)
      window.removeEventListener('blur', pauseGame)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearTimeout(idleTimer)
      clearTimeout(hintTimer)
    }
  }, [text, passage.id])

  const caret = run.typed.length
  const notStarted = run.totalKeys === 0

  return (
    <div className="relative flex h-full flex-col">
      <WordHud typed={caret} length={text.length} />

      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16">
        <div className="w-full max-w-3xl">
          {/* One line of hints above the box; it keeps its height so the box never jumps. */}
          <p aria-live="polite" className="mb-4 h-6 text-center text-sm font-medium">
            {capsLock ? (
              <span className="text-gold">Caps Lock is on</span>
            ) : layoutHint ? (
              <span className="text-gold">Switch to an English keyboard layout</span>
            ) : notStarted ? (
              <span className="text-muted">Start typing</span>
            ) : null}
          </p>
          <Passage text={text} typed={run.typed} caret={caret} idle={idle} />
        </div>
      </div>

      <PausedOverlay />
    </div>
  )
}

// --- The passage (AC-7, AC-8, AC-9) ---

const CHAR_CLASS: Record<CharState, string> = {
  pending: 'text-muted',
  correct: 'text-ink',
  wrong: 'text-danger underline decoration-2 underline-offset-4',
}

/** Re-renders only when the typed text changes or the caret starts or stops blinking. */
const Passage = memo(function Passage({
  text,
  typed,
  caret,
  idle,
}: {
  text: string
  typed: string
  caret: number
  idle: boolean
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const isPaused = useGameStore((state) => state.status === 'paused')
  const states = charStates(text, typed)
  const [wordStart, wordEnd] = currentWordRange(text, caret)

  // Keep the caret's line in view: when it would leave the box, scroll so it
  // becomes the second visible line (the first line stays as context). The
  // line height is the real line box (font size x LINE_HEIGHT_EM, 51 px at
  // 30 px text), not one character's height, so scrolling always moves whole
  // lines and never leaves a line cut in half.
  useLayoutEffect(() => {
    const box = boxRef.current
    const caretEl = caretRef.current
    if (!box || !caretEl) return
    const lineHeight = parseFloat(getComputedStyle(box).fontSize) * LINE_HEIGHT_EM
    const target = passageScrollTarget(caretEl.offsetTop, caretEl.offsetHeight, lineHeight, box.scrollTop, box.clientHeight)
    if (target !== null && typeof box.scrollTo === 'function') {
      box.scrollTo({ top: target, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
    }
  }, [caret])

  return (
    <>
      {/* Screen readers get the passage as one sentence, not 400 spans. */}
      <p className="sr-only">{text}</p>
      <div
        ref={boxRef}
        aria-hidden
        style={{ maxHeight: `${WORD_BOX_LINES * LINE_HEIGHT_EM}em`, lineHeight: LINE_HEIGHT_EM }}
        className={`relative overflow-hidden font-mono text-2xl whitespace-pre-wrap break-words transition-opacity select-none motion-reduce:transition-none sm:text-3xl ${
          isPaused ? 'opacity-30' : ''
        }`}
      >
        {Array.from(text, (char, i) => {
          const state = states[i]
          const inWord = i >= wordStart && i < wordEnd
          const isWrongSpace = state === 'wrong' && char === ' '
          const classes = [
            isWrongSpace ? 'bg-danger/40 rounded-sm' : CHAR_CLASS[state],
            inWord && 'bg-surface',
            inWord && i === wordStart && 'rounded-l-md',
            inWord && i === wordEnd - 1 && 'rounded-r-md',
            i === caret && 'relative',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <span key={i} ref={i === caret ? caretRef : undefined} className={classes}>
              {i === caret && (
                <span
                  className={`absolute top-[0.2em] bottom-[0.2em] left-0 w-0.5 -translate-x-1/2 rounded-full bg-accent ${
                    idle ? 'animate-caret motion-reduce:animate-none' : ''
                  }`}
                />
              )}
              {char}
            </span>
          )
        })}
      </div>
    </>
  )
})

// --- HUD and pause (AC-10, AC-19) ---

/** Progress through the passage and the pause button. No live WPM, accuracy or clock (AC-10). */
function WordHud({ typed, length }: { typed: number; length: number }) {
  return (
    <div className="flex items-center gap-4 p-4 sm:px-6">
      <div
        role="progressbar"
        aria-label="Passage progress"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={typed}
        className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${(typed / length) * 100}%` }} />
      </div>
      <span className="text-sm text-muted tabular-nums">
        {typed} / {length}
      </span>
      <span className="hidden text-sm text-muted sm:inline">Esc to pause</span>
      <PauseToggle />
    </div>
  )
}

function PauseToggle() {
  const isPaused = useGameStore((state) => state.status === 'paused')
  const pauseGame = useGameStore((state) => state.pauseGame)
  const resumeGame = useGameStore((state) => state.resumeGame)

  return (
    <button
      type="button"
      aria-label={isPaused ? 'Resume game' : 'Pause game'}
      onClick={(event) => {
        // Give focus back to the page, so typing never lands on this button.
        event.currentTarget.blur()
        if (isPaused) resumeGame()
        else pauseGame()
      }}
      className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-accent hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      {isPaused ? <PlayIcon /> : <PauseIcon />}
    </button>
  )
}

/** Same panel as the other modes: Resume, or Quit to Menu (the run is thrown away). */
function PausedOverlay() {
  const isPaused = useGameStore((state) => state.status === 'paused')
  const resumeGame = useGameStore((state) => state.resumeGame)
  const resetToMenu = useGameStore((state) => state.resetToMenu)
  if (!isPaused) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="word-paused-title"
      className="absolute inset-0 flex items-center justify-center bg-canvas/60 p-6 backdrop-blur-xs"
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-6 rounded-3xl border border-line bg-surface p-8 text-center">
        <h2 id="word-paused-title" className="text-3xl font-extrabold text-ink italic">
          Paused
        </h2>
        <div>
          <img src={pauseMascot} alt="" />
        </div>
        <div className="flex w-full flex-col gap-3">
          <Button autoFocus onClick={resumeGame}>
            <PlayIcon />
            Resume
          </Button>
          {/* Quitting throws the run away: no points, no best, no typing totals. */}
          <Button variant="secondary" onClick={resetToMenu}>
            <ArrowLeftIcon className="size-4" />
            Quit to Menu
          </Button>
        </div>
        <p className="text-sm text-muted">Press Esc to resume</p>
      </div>
    </div>
  )
}
