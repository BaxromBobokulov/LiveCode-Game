import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, PauseIcon, PlayIcon } from '../../components/icons'
import pauseMascot from '../../assets/pause-mascot.webp'
import { LIBRARY_SAVE_MS, WORD_BOX_LINES, WORD_CARET_IDLE_MS, WORD_HINT_MS } from '../../constants/game'
import { classifyBreakKey, paragraphBreaks } from '../../engine/library'
import type { ChapterSnapshot, KeyRules, WordRunState } from '../../engine/types'
import {
  addChar,
  backspace,
  charStates,
  classifyWordKey,
  clockSeconds,
  currentWordRange,
  deleteWord,
  isFinished,
  NEW_CLOCK,
  passageScrollTarget,
  pauseClock,
  resumeClock,
  startClock,
  type CharState,
} from '../../engine/wordRush'
import { useGameStore } from '../../store/gameStore'

// The shared typing screen of Word Rush (spec 0005) and Library (spec 0006),
// drawn with plain DOM, one span per character where it matters. No canvas
// and no animation loop: the screen only changes when a key is pressed.
//
// The run (typed text and counters) lives in a closure inside the keydown
// effect and is advanced by the pure engine functions. A copy goes into React
// state only so the spans render. The handler, never a state updater, spots
// the finish and calls `onFinish` once, so React StrictMode (which runs
// updaters twice in dev) can never finish twice (0005 AC-16b).
//
// Library adds: a starting state (`resume`), paragraphs (each break, drawn as
// `↵`, takes Enter instead of Space, 0006 AC-26), and `onSave`, which
// gets an absolute snapshot every LIBRARY_SAVE_MS, on every pause, on
// pagehide and on Save and Quit (0006 AC-14). Word Rush passes none of these.

/** Line height of the text, in em. The box is WORD_BOX_LINES of these tall. */
const LINE_HEIGHT_EM = 1.7

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false

export type TypingScreenProps = {
  text: string
  keyRules: KeyRules
  /** A line above the text naming what is being typed. */
  label?: string
  /** Indexes in `text` where a paragraph begins (Library). Without it the text is one paragraph. */
  paragraphStarts?: readonly number[]
  /** Where to start from instead of empty. Read once, on mount. */
  resume?: ChapterSnapshot
  /** The pause panel's quit button text. */
  quitLabel?: string
  /** Called with the current snapshot at each save moment. */
  onSave?: (snapshot: ChapterSnapshot) => void
  /** Called once, on the key that fills the last position. */
  onFinish: (snapshot: ChapterSnapshot) => void
}

const SINGLE_PARAGRAPH: readonly number[] = [0]

export function TypingScreen({
  text,
  keyRules,
  label,
  paragraphStarts = SINGLE_PARAGRAPH,
  resume,
  quitLabel = 'Quit to Menu',
  onSave,
  onFinish,
}: TypingScreenProps) {
  // Paragraph breaks take Enter, not Space (0006 AC-26). Word Rush is one paragraph, so it has none.
  const breaks = useMemo(() => paragraphBreaks(paragraphStarts), [paragraphStarts])
  // Props the key handler reads go through refs, so a parent re-render never restarts the run.
  const latest = useRef({ keyRules, breaks, onSave, onFinish })
  useLayoutEffect(() => {
    latest.current = { keyRules, breaks, onSave, onFinish }
  })
  const resumeRef = useRef(resume)

  const [run, setRun] = useState<WordRunState>(() => ({
    typed: resume?.typed ?? '',
    correctKeys: resume?.correctKeys ?? 0,
    totalKeys: resume?.totalKeys ?? 0,
  }))
  const [idle, setIdle] = useState(true)
  const [capsLock, setCapsLock] = useState(false)
  const [layoutHint, setLayoutHint] = useState(false)
  const [touched, setTouched] = useState(false)
  /** Takes the current snapshot; set by the effect, used by Save and Quit. */
  const snapshotRef = useRef<() => ChapterSnapshot>(() => ({ typed: '', correctKeys: 0, totalKeys: 0, seconds: 0 }))

  useEffect(() => {
    // Everything the handlers need is local to this run, so a fresh mount is a fresh run.
    const start = resumeRef.current
    let state: WordRunState = { typed: start?.typed ?? '', correctKeys: start?.correctKeys ?? 0, totalKeys: start?.totalKeys ?? 0 }
    const earlierSeconds = start?.seconds ?? 0
    let clock = NEW_CLOCK
    let finished = false
    let layoutHintShown = false
    let lastSaved: ChapterSnapshot | null = null
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let hintTimer: ReturnType<typeof setTimeout> | undefined

    const snapshot = (now: number): ChapterSnapshot => ({
      typed: state.typed,
      correctKeys: state.correctKeys,
      totalKeys: state.totalKeys,
      seconds: earlierSeconds + clockSeconds(clock, now),
    })

    /** Sends a snapshot to onSave when it differs from the last one sent. */
    const save = () => {
      const onSave = latest.current.onSave
      if (!onSave || finished) return
      const next = snapshot(performance.now())
      if (
        lastSaved &&
        lastSaved.typed === next.typed &&
        lastSaved.correctKeys === next.correctKeys &&
        lastSaved.totalKeys === next.totalKeys &&
        lastSaved.seconds === next.seconds
      ) {
        return
      }
      lastSaved = next
      onSave(next)
    }
    snapshotRef.current = () => snapshot(performance.now())

    // Pause time comes only from here, so Esc, blur, a hidden tab and the
    // pause button all share one source (0005 AC-16). Every pause also saves (0006 AC-14).
    const unsubscribe = useGameStore.subscribe((now, previous) => {
      if (now.status === previous.status) return
      if (now.status === 'paused') {
        clock = pauseClock(clock, performance.now())
        save()
      } else if (now.status === 'playing' && previous.status === 'paused') {
        clock = resumeClock(clock, performance.now())
      }
    })

    // The periodic save, only while playing.
    const saveTimer = latest.current.onSave
      ? setInterval(() => {
          if (useGameStore.getState().status === 'playing') save()
        }, LIBRARY_SAVE_MS)
      : undefined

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

      // Esc pauses and resumes; P is a typing key here (0005 AC-19).
      if (event.key === 'Escape') {
        if (event.repeat || finished) return
        if (store.status === 'paused') store.resumeGame()
        else store.pauseGame()
        return
      }
      // Paused or done: leave every key alone, so Space and Enter still press buttons.
      if (store.status !== 'playing' || finished) return

      const atBreak = latest.current.breaks.has(state.typed.length)
      const keyClass = atBreak ? classifyBreakKey(event) : classifyWordKey(event)
      if (keyClass.kind === 'ignore') return
      // Stop browser shortcuts (quick find on /, page scroll on Space, focus moves on Tab).
      event.preventDefault()
      if (keyClass.kind === 'block') return

      const now = performance.now()
      if (keyClass.kind === 'backspace') state = backspace(state)
      else if (keyClass.kind === 'deleteWord') state = deleteWord(state)
      else {
        const rules = latest.current.keyRules
        const char = rules.normalize(keyClass.char)
        clock = startClock(clock, now)
        state = addChar(state, text, char)
        if (rules.mismatch(char) && !layoutHintShown) {
          layoutHintShown = true
          setLayoutHint(true)
          hintTimer = setTimeout(() => setLayoutHint(false), WORD_HINT_MS)
        }
      }
      setRun(state)
      setTouched(true)

      // The caret holds still while you type and blinks once you stop (0005 AC-8).
      setIdle(false)
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => setIdle(true), WORD_CARET_IDLE_MS)

      if (isFinished(state, text)) {
        finished = true
        latest.current.onFinish(snapshot(now))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', readCapsLock)
    window.addEventListener('blur', pauseGame)
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      unsubscribe()
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', readCapsLock)
      window.removeEventListener('blur', pauseGame)
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearTimeout(idleTimer)
      clearTimeout(hintTimer)
      clearInterval(saveTimer)
    }
  }, [text])

  const caret = run.typed.length
  const resumed = (resume?.typed.length ?? 0) > 0
  // Word Rush: "Start typing" until the first typed key. Library: "Continue typing" until the first key.
  const hint = resumed ? (touched ? null : 'Continue typing') : run.totalKeys === (resume?.totalKeys ?? 0) ? 'Start typing' : null

  const quit = () => {
    if (latest.current.onSave) latest.current.onSave(snapshotRef.current())
    useGameStore.getState().resetToMenu()
  }

  return (
    <div className="relative flex h-full flex-col">
      <WordHud typed={caret} length={text.length} />

      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16">
        <div className="w-full max-w-3xl">
          {label && <p className="mb-2 text-center text-sm font-semibold text-muted">{label}</p>}
          {/* One line of hints above the box; it keeps its height so the box never jumps. */}
          <p aria-live="polite" className="mb-4 h-6 text-center text-sm font-medium">
            {capsLock ? (
              <span className="text-gold">Caps Lock is on</span>
            ) : layoutHint ? (
              <span className="text-gold">{keyRules.hint}</span>
            ) : hint ? (
              <span className="text-muted">{hint}</span>
            ) : null}
          </p>
          <Passage text={text} typed={run.typed} caret={caret} idle={idle} paragraphStarts={paragraphStarts} />
        </div>
      </div>

      <PausedOverlay quitLabel={quitLabel} onQuit={quit} />
    </div>
  )
}

// --- The text (0005 AC-7 to AC-9, 0006 AC-26, AC-27) ---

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
  paragraphStarts,
}: {
  text: string
  typed: string
  caret: number
  idle: boolean
  paragraphStarts: readonly number[]
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const firstScroll = useRef(true)
  const isPaused = useGameStore((state) => state.status === 'paused')
  const [wordStart, wordEnd] = currentWordRange(text, caret)

  // Keep the caret's line in view: when it would leave the box, scroll so it
  // becomes the second visible line (the first line stays as context). The
  // line height is the real line box (font size x LINE_HEIGHT_EM), so
  // scrolling always moves whole lines. The first time (a resumed chapter)
  // it jumps there at once, with no animation (0006 AC-27).
  useLayoutEffect(() => {
    const box = boxRef.current
    const caretEl = caretRef.current
    const instant = firstScroll.current
    firstScroll.current = false
    if (!box || !caretEl) return
    const lineHeight = parseFloat(getComputedStyle(box).fontSize) * LINE_HEIGHT_EM
    const target = passageScrollTarget(caretEl.offsetTop, caretEl.offsetHeight, lineHeight, box.scrollTop, box.clientHeight)
    if (target !== null && typeof box.scrollTo === 'function') {
      box.scrollTo({ top: target, behavior: instant || prefersReducedMotion() ? 'instant' : 'smooth' })
    }
  }, [caret])

  return (
    <>
      {/* Screen readers get the text as plain prose, not one span per character. */}
      <p className="sr-only">{text}</p>
      <div
        ref={boxRef}
        aria-hidden
        style={{ maxHeight: `${WORD_BOX_LINES * LINE_HEIGHT_EM}em`, lineHeight: LINE_HEIGHT_EM }}
        className={`relative overflow-hidden font-mono text-2xl whitespace-pre-wrap break-words transition-opacity select-none motion-reduce:transition-none sm:text-3xl ${
          isPaused ? 'opacity-30' : ''
        }`}
      >
        {paragraphStarts.map((start, p) => {
          const end = p + 1 < paragraphStarts.length ? paragraphStarts[p + 1] : text.length
          const holdsCaret = caret >= start && caret < end
          return (
            <Paragraph
              key={start}
              text={text}
              start={start}
              end={end}
              // Only the part of `typed` inside this paragraph, so other paragraphs keep equal props.
              typedPart={typed.slice(start, end)}
              caret={holdsCaret ? caret : -1}
              idle={holdsCaret && idle}
              wordStart={holdsCaret ? wordStart : -1}
              wordEnd={holdsCaret ? wordEnd : -1}
              joined={end < text.length}
              first={p === 0}
              caretRef={caretRef}
            />
          )
        })}
      </div>
    </>
  )
})

/**
 * One paragraph, `text[start, end)`. The last character of a joined paragraph
 * is the space that joins it to the next one, drawn as a small `↵`. A
 * paragraph with nothing typed and no caret is one muted run of text, so a
 * key press re-renders one paragraph, not the whole chapter (0006 AC-26).
 */
const Paragraph = memo(function Paragraph({
  text,
  start,
  end,
  typedPart,
  caret,
  idle,
  wordStart,
  wordEnd,
  joined,
  first,
  caretRef,
}: {
  text: string
  start: number
  end: number
  typedPart: string
  caret: number
  idle: boolean
  wordStart: number
  wordEnd: number
  joined: boolean
  first: boolean
  caretRef: RefObject<HTMLSpanElement | null>
}) {
  // A blank line exactly one line tall between paragraphs, so lines stay on the scroll grid.
  const style = first ? undefined : { marginTop: `${LINE_HEIGHT_EM}em` }
  const source = text.slice(start, end)

  if (typedPart.length === 0 && caret === -1) {
    const body = joined ? source.slice(0, -1) : source
    return (
      <div style={style}>
        <span className="text-muted">{body}</span>
        {joined && <span className="text-muted">↵</span>}
      </div>
    )
  }

  const states = charStates(source, typedPart)
  return (
    <div style={style}>
      {Array.from(source, (char, local) => {
        const i = start + local
        const state = states[local]
        const isJoin = joined && local === source.length - 1
        const inWord = i >= wordStart && i < wordEnd
        const isWrongSpace = state === 'wrong' && char === ' '
        const classes = [
          isWrongSpace ? 'bg-danger/40 rounded-sm' : CHAR_CLASS[state],
          // A correctly typed joining mark disappears; the space it stands for stays.
          isJoin && state === 'correct' && 'invisible',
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
            {isJoin ? '↵' : char}
          </span>
        )
      })}
    </div>
  )
})

// --- HUD and pause (0005 AC-10, AC-19) ---

/** Progress through the text and the pause button. No live WPM, accuracy or clock (0005 AC-10). */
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

/**
 * Same panel as the other modes: Resume, or quit. In Word Rush the run is
 * thrown away; in Library it is saved first ("Save and Quit").
 */
function PausedOverlay({ quitLabel, onQuit }: { quitLabel: string; onQuit: () => void }) {
  const isPaused = useGameStore((state) => state.status === 'paused')
  const resumeGame = useGameStore((state) => state.resumeGame)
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
          <Button variant="secondary" onClick={onQuit}>
            <ArrowLeftIcon className="size-4" />
            {quitLabel}
          </Button>
        </div>
        <p className="text-sm text-muted">Press Esc to resume</p>
      </div>
    </div>
  )
}
