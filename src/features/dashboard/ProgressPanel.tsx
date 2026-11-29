import { LEVEL_SIZE } from '../../constants/game'
import { ChartIcon, StarIcon } from '../../components/icons'
import { levelFor, levelProgress } from '../../engine/progress'
import { useGameStore } from '../../store/gameStore'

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
