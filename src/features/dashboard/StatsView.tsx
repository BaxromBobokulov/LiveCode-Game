import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { ChartIcon, TrophyIcon, UserIcon } from '../../components/icons'
import { accountsEnabled } from '../../lib/supabase'
import type { DbGameMode } from '../../lib/scoreQueue'
import {
  LEADERBOARD_SIZE,
  fetchLeaderboard,
  fetchMyRank,
  fetchMyStats,
  type LeaderRow,
  type MyStats,
} from '../../lib/scores'
import { trackLeaderboardViewed } from '../../lib/analytics'
import { useAuthStore } from '../../store/authStore'
import { GAMES, type GameId } from './games'

/** Each dashboard game's database mode, in the dashboard's own order (AC-13). */
const DB_MODE: Record<GameId, DbGameMode> = {
  library: 'library',
  classic: 'classic',
  syntax: 'syntax-rush',
  'word-rush': 'word-rush',
}

const MODES = GAMES.map((game) => ({ mode: DB_MODE[game.id], title: game.title }))
const titleOf = (mode: DbGameMode) => MODES.find((m) => m.mode === mode)?.title ?? mode

/** What a mode's score means (AC-13). */
const SCORE_LABEL: Record<DbGameMode, string> = {
  classic: 'points',
  'syntax-rush': 'points',
  'word-rush': 'WPM',
  library: 'chars read',
}

const number = new Intl.NumberFormat('en')

/** Stats (spec 0009): the public leaderboard, then the signed in player's own stats. */
export function StatsView() {
  const status = useAuthStore((state) => state.status)
  return (
    <section aria-labelledby="stats-heading" className="mx-auto flex max-w-5xl flex-col gap-10">
      <div>
        <h2 id="stats-heading" className="text-4xl font-extrabold text-ink sm:text-5xl">
          Stats
        </h2>
        <p className="mt-2 text-lg text-muted">See who's on top, and how your own runs are going.</p>
      </div>
      <Leaderboard />
      {accountsEnabled && status !== 'disabled' && <YourStats />}
    </section>
  )
}

// --- Leaderboard (AC-13 to AC-17) ---

type BoardState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; rows: LeaderRow[]; me: { rank: number; score: number } | null }

function Leaderboard() {
  const userId = useAuthStore((state) => state.userId)
  const status = useAuthStore((state) => state.status)
  const [mode, setMode] = useState<DbGameMode>(MODES[0].mode)
  const [attempt, setAttempt] = useState(0)
  // The result is tagged with the request it answers; any other request shows as loading.
  const request = `${mode}|${userId ?? ''}|${attempt}`
  const [result, setResult] = useState<{ request: string; board: BoardState } | null>(null)
  const board: BoardState = result?.request === request ? result.board : { kind: 'loading' }
  const tabsId = useId()

  useEffect(() => {
    if (!accountsEnabled) return
    let live = true
    trackLeaderboardViewed(mode)
    void (async () => {
      const top = await fetchLeaderboard(mode)
      if (!live) return
      if (!top.ok) return setResult({ request, board: { kind: 'error' } })
      // Outside the top 20: fetch just this player's own rank (AC-15).
      let me: { rank: number; score: number } | null = null
      if (userId && !top.value.some((row) => row.userId === userId)) {
        const mine = await fetchMyRank(mode, userId)
        if (!live) return
        if (mine.ok) me = mine.value
      }
      setResult({ request, board: { kind: 'ready', rows: top.value, me } })
    })()
    return () => {
      live = false
    }
  }, [mode, userId, request])

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + MODES.length) % MODES.length
    setMode(MODES[next].mode)
    document.getElementById(`${tabsId}-tab-${next}`)?.focus()
  }

  return (
    <section aria-labelledby="leaderboard-heading">
      <h3 id="leaderboard-heading" className="flex items-center gap-3 text-lg font-bold tracking-wide text-ink uppercase">
        <TrophyIcon className="size-7 text-gold" />
        Leaderboard
      </h3>
      <p className="mt-1 mb-4 text-muted">
        Top {LEADERBOARD_SIZE} players per game. Library counts every chapter you finish; the others count your best
        run.
      </p>

      {!accountsEnabled ? (
        <div className="rounded-3xl border border-line bg-surface/80 p-8 text-center text-muted">
          Leaderboard isn't available right now.
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line bg-surface/80">
          <div role="tablist" aria-label="Game" className="scrollbar-subtle flex gap-1 overflow-x-auto border-b border-line p-2">
            {MODES.map((item, index) => {
              const selected = item.mode === mode
              return (
                <button
                  key={item.mode}
                  id={`${tabsId}-tab-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${tabsId}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setMode(item.mode)}
                  onKeyDown={(e) => onTabKey(e, index)}
                  className={`shrink-0 cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none ${
                    selected ? 'bg-accent-strong text-white' : 'text-muted hover:bg-canvas/60 hover:text-ink'
                  }`}
                >
                  {item.title}
                </button>
              )
            })}
          </div>
          <div
            id={`${tabsId}-panel`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-tab-${MODES.findIndex((m) => m.mode === mode)}`}
            aria-busy={board.kind === 'loading'}
            className="p-2 sm:p-3"
          >
            <BoardBody board={board} mode={mode} userId={userId} signedIn={status === 'signedIn'} onRetry={() => setAttempt((n) => n + 1)} />
          </div>
        </div>
      )}
    </section>
  )
}

function BoardBody(props: { board: BoardState; mode: DbGameMode; userId: string | null; signedIn: boolean; onRetry: () => void }) {
  const { board, mode, userId, signedIn, onRetry } = props

  if (board.kind === 'loading') {
    return (
      <ul aria-label="Loading leaderboard" className="flex flex-col gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="h-14 animate-pulse rounded-2xl bg-canvas/50 motion-reduce:animate-none" />
        ))}
      </ul>
    )
  }

  if (board.kind === 'error') {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
        <p className="text-ink">Couldn't load the leaderboard.</p>
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-full border-2 border-line px-6 py-2.5 font-bold text-ink transition-colors hover:border-accent hover:bg-canvas/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Try again
        </button>
      </div>
    )
  }

  const label = SCORE_LABEL[mode]
  const inTop = board.rows.some((row) => row.userId === userId)

  return (
    <>
      {board.rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-muted">No scores yet. Be the first!</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {board.rows.map((row) => (
            <BoardRow key={row.userId} rank={row.rank} name={row.name} score={row.score} label={label} mine={row.userId === userId} />
          ))}
        </ol>
      )}
      {signedIn && !inTop && (
        <div className="mt-3 border-t border-dashed border-line pt-3">
          {board.me ? (
            <ol aria-label="Your place">
              <BoardRow rank={board.me.rank} name="You" score={board.me.score} label={label} mine />
            </ol>
          ) : (
            <p className="px-4 py-2 text-center text-sm text-muted">Finish a run to get on the board.</p>
          )}
        </div>
      )}
    </>
  )
}

const MEDALS = ['text-gold', 'text-slate-300', 'text-amber-600']

function BoardRow(props: { rank: number; name: string; score: number; label: string; mine: boolean }) {
  const { rank, name, score, label, mine } = props
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 sm:gap-4 sm:px-4 ${
        mine ? 'bg-accent-strong/20 ring-1 ring-accent/70' : 'bg-canvas/40'
      }`}
    >
      <span className={`w-9 shrink-0 text-center text-lg font-extrabold tabular-nums ${MEDALS[rank - 1] ?? 'text-muted'}`}>
        {rank}
      </span>
      <span className="min-w-0 flex-1 truncate font-semibold text-ink">
        {name}
        {mine && name !== 'You' && <span className="ml-2 text-xs font-semibold text-accent">You</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="font-bold text-ink tabular-nums">{number.format(score)}</span>
        <span className="ml-1.5 text-sm text-muted">{label}</span>
      </span>
    </li>
  )
}

// --- Your stats (Stats v1, confirmed 2026-12-06) ---

function YourStats() {
  const status = useAuthStore((state) => state.status)
  const userId = useAuthStore((state) => state.userId)
  const openAuth = useAuthStore((state) => state.openAuth)
  const [attempt, setAttempt] = useState(0)
  type StatsState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: MyStats }
  const request = `${userId ?? ''}|${attempt}`
  const [result, setResult] = useState<{ request: string; stats: StatsState } | null>(null)
  const stats: StatsState = result?.request === request ? result.stats : { kind: 'loading' }

  useEffect(() => {
    if (!userId) return
    let live = true
    void fetchMyStats(userId).then((answer) => {
      if (live) setResult({ request, stats: answer.ok ? { kind: 'ready', value: answer.value } : { kind: 'error' } })
    })
    return () => {
      live = false
    }
  }, [userId, request])

  return (
    <section aria-labelledby="your-stats-heading">
      <h3 id="your-stats-heading" className="flex items-center gap-3 text-lg font-bold tracking-wide text-ink uppercase">
        <ChartIcon className="size-7 text-accent" />
        Your stats
      </h3>
      <p className="mt-1 mb-4 text-muted">Runs you finished while signed in.</p>

      {status !== 'signedIn' ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface/80 px-6 py-10 text-center">
          <p className="text-ink">
            {status === 'signedOut' ? 'Sign in to see your stats.' : status === 'unavailable' ? "Stats can't be reached right now." : 'Loading...'}
          </p>
          {status === 'signedOut' && (
            <button
              type="button"
              onClick={openAuth}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-accent-strong px-7 font-bold text-white transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <UserIcon className="size-5" />
              Sign in
            </button>
          )}
        </div>
      ) : stats.kind === 'loading' ? (
        <div aria-busy className="h-64 animate-pulse rounded-3xl border border-line bg-surface/50 motion-reduce:animate-none" />
      ) : stats.kind === 'error' ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface/80 px-6 py-10 text-center">
          <p className="text-ink">Couldn't load your stats.</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="cursor-pointer rounded-full border-2 border-line px-6 py-2.5 font-bold text-ink transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Try again
          </button>
        </div>
      ) : (
        <StatsBody stats={stats.value} />
      )}
    </section>
  )
}

const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** "3 minutes ago", "yesterday", "2 weeks ago". */
function timeAgo(iso: string): string {
  const seconds = (Date.parse(iso) - Date.now()) / 1000
  if (!Number.isFinite(seconds)) return ''
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
  }
  return 'just now'
}

function StatsBody({ stats }: { stats: MyStats }) {
  const totalRuns = stats.modes.reduce((sum, m) => sum + m.runs, 0)
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Tile label="Total runs" value={number.format(totalRuns)} />
        <Tile label="Member since" value={stats.memberSince ? dateFormat.format(new Date(stats.memberSince)) : '–'} />
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        {MODES.map(({ mode, title }) => {
          const m = stats.modes.find((row) => row.gameMode === mode)
          return (
            <li key={mode} className="rounded-3xl border border-line bg-surface/80 p-5">
              <p className="font-bold text-ink">{title}</p>
              {m ? (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <Stat term={mode === 'library' ? 'Chars read' : 'Best'} value={`${number.format(m.best)}${mode === 'word-rush' ? ' WPM' : ''}`} />
                  <Stat term="Rank" value={`#${m.rank}`} />
                  <Stat term="Runs" value={number.format(m.runs)} />
                  <Stat term="Last played" value={timeAgo(m.lastPlayedAt)} />
                </dl>
              ) : (
                <p className="mt-3 text-sm text-muted">No runs yet.</p>
              )}
            </li>
          )
        })}
      </ul>

      <div className="rounded-3xl border border-line bg-surface/80 p-5">
        <p className="font-bold text-ink">Recent activity</p>
        {stats.recent.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Your finished runs will show up here.</p>
        ) : (
          <ol className="mt-3 flex flex-col divide-y divide-line">
            {stats.recent.map((run) => (
              <li key={run.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate text-ink">{titleOf(run.gameMode)}</span>
                <span className="font-semibold text-ink tabular-nums">
                  {number.format(run.score)} <span className="font-normal text-muted">{SCORE_LABEL[run.gameMode]}</span>
                </span>
                <span className="w-28 shrink-0 text-right text-muted">{timeAgo(run.createdAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-line bg-surface/80 p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-ink tabular-nums sm:text-3xl">{value}</p>
    </div>
  )
}

function Stat({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{term}</dt>
      <dd className="font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  )
}
