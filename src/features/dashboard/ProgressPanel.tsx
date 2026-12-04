import { LEVEL_SIZE } from '../../constants/game'
import { ChartIcon, StarIcon } from '../../components/icons'
import { averageAccuracy, averageWpm, levelFor, levelProgress } from '../../engine/progress'
import { useGameStore } from '../../store/gameStore'

/**
 * Avg WPM and Avg Accuracy (spec 0005, AC-24), from Syntax Rush and Word
 * Rush runs together. Shows "–" until there is something to average:
 * typing stats were never saved before this, so everyone starts empty.
 */
function TypingAverages() {
  const totals = useGameStore((state) => state.typingTotals)
  const wpm = averageWpm(totals)
  const accuracy = averageAccuracy(totals)

  return (
    <div className="mt-6">
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-canvas/60 px-4 py-3">
          <dt className="text-xs font-medium text-muted">Avg WPM</dt>
          <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">{wpm ?? '–'}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-canvas/60 px-4 py-3">
          <dt className="text-xs font-medium text-muted">Avg Accuracy</dt>
          <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">{accuracy === null ? '–' : `${accuracy}%`}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted">From Syntax Rush, Word Rush and Library</p>
    </div>
  )
}

/**
 * Your Progress (spec 0004, AC-20): the device's total score across all
 * modes, and the level it gives. No Global Rank: there is no backend yet.
 */
export function ProgressPanel() {
  const total = useGameStore((state) => state.totalScore)
  const level = levelFor(total)
  const into = levelProgress(total)

  return (
    <section aria-labelledby="progress-heading" className="flex flex-col rounded-3xl border border-line bg-surface/70 p-6">
      <h2 id="progress-heading" className="flex items-center gap-2.5 text-base font-semibold text-ink">
        <ChartIcon className="size-5 text-accent" />
        Your Progress
      </h2>

      <p className="mt-6 text-5xl leading-none font-extrabold text-ink tabular-nums">{total}</p>
      <p className="mt-2 text-sm text-muted">Total Score</p>

      <TypingAverages />

      <div className="mt-auto pt-8">
        <p className="flex items-center gap-2 text-xl font-bold text-ink">
          <StarIcon className="size-6 text-gold" />
          Level {level}
        </p>
        <div className="mt-3 flex items-center gap-4">
          <div
            role="progressbar"
            aria-label={`Progress to level ${level + 1}`}
            aria-valuemin={0}
            aria-valuemax={LEVEL_SIZE}
            aria-valuenow={into}
            className="h-2.5 flex-1 overflow-hidden rounded-full bg-canvas"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${(into / LEVEL_SIZE) * 100}%` }} />
          </div>
          <span className="text-sm text-muted tabular-nums">
            {into} / {LEVEL_SIZE}
          </span>
        </div>
      </div>
    </section>
  )
}
