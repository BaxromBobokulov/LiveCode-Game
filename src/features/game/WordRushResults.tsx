import { useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { ArrowLeftIcon, PlayIcon } from '../../components/icons'
import startMascot from '../../assets/start-mascot.webp'
import { useGameStore } from '../../store/gameStore'
import { ScreenFrame } from './ScreenFrame'
import { SignInNudge } from '../auth/SignInNudge'
import { keyboardGateNote, useCanPlaySyntaxRush } from './useCanPlaySyntaxRush'

/**
 * How long the buttons ignore input after the screen appears, in ms. Same rule
 * as the other Game Over screens: the last key of the passage is often still
 * being pressed, and must not start a new run straight away.
 */
const INPUT_LOCK_MS = 400

/** Active seconds as m:ss, rounded down (AC-20). */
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

/** Results for Word Rush (spec 0005, AC-20): WPM, accuracy, time, points and best WPM. */
export function WordRushResults() {
  const result = useGameStore((state) => state.lastWordResult)
  const startWordGame = useGameStore((state) => state.startWordGame)
  const resetToMenu = useGameStore((state) => state.resetToMenu)
  // Same keyboard gate as the dashboard (AC-2). A gated press does nothing and sends no event.
  const canPlay = useCanPlaySyntaxRush()

  const [inputReady, setInputReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setInputReady(true), INPUT_LOCK_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <ScreenFrame>
      <h1 className="-rotate-3 text-5xl leading-none font-extrabold tracking-tight italic">
        <span className="text-ink">Passage </span>
        <span className="text-accent">Done!</span>
      </h1>

      <div className="flex flex-1 items-center justify-center">
        <img src={startMascot} alt="" className="max-h-[22dvh] w-auto" />
      </div>

      <div className="mb-6 flex flex-col items-center gap-1">
        <p className="text-lg font-medium text-muted">Your Speed</p>
        <p className="text-6xl leading-none font-extrabold text-ink tabular-nums">
          {result?.wpm ?? '–'}
          <span className="ml-2 text-2xl text-muted">WPM</span>
        </p>
        <div className="mt-3 flex gap-3">
          <Stat label="Accuracy" value={result ? `${result.accuracy}%` : '–'} />
          <Stat label="Time" value={result ? formatTime(result.seconds) : '–'} />
        </div>
        <p className="mt-3 text-base font-semibold text-gold tabular-nums">+{result?.points ?? 0} points</p>
        <p className="flex items-center gap-2 text-sm text-muted">
          Best <span className="font-bold text-gold tabular-nums">{result?.bestWpm ?? 0} WPM</span>
          {result?.isNewBest && (
            <span className="rounded-full bg-gold/15 px-2 py-0.5 text-xs font-bold text-gold">New best</span>
          )}
        </p>
      </div>

      <div className="flex w-full flex-col gap-3">
        {/* No autoFocus on purpose: a key still held from the run must not land on a button. */}
        <Button
          aria-disabled={!canPlay}
          aria-describedby={canPlay ? undefined : 'word-results-gate'}
          className={canPlay ? '' : 'cursor-not-allowed opacity-50'}
          onClick={() => inputReady && canPlay && startWordGame()}
        >
          <PlayIcon />
          Play Again
        </Button>
        {!canPlay && (
          <p id="word-results-gate" className="text-sm text-muted">
            {keyboardGateNote('Word Rush')}
          </p>
        )}
        <Button variant="secondary" onClick={() => inputReady && resetToMenu()}>
          <ArrowLeftIcon className="size-4" />
          Back to Menu
        </Button>
      </div>
      <SignInNudge ready={inputReady} />
    </ScreenFrame>
  )
}
