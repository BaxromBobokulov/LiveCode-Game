import { LIBRARY_MAX_IN_PROGRESS } from '../../constants/game'

// Small pieces shared by the Library book carousel and the chapter list.

/** The note under Start reading or Read again while every reading slot is used (spec 0006, AC-8). */
export const LIMIT_NOTE = `${LIBRARY_MAX_IN_PROGRESS} books in progress. Finish or abandon one to start this.`

export const PILL =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-2 px-5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none'
export const NEUTRAL_PILL = `${PILL} border-line text-ink hover:border-accent hover:bg-surface`
export const DANGER_PILL = `${PILL} border-danger/80 text-danger hover:border-danger hover:bg-danger/10`
export const DISABLED = 'cursor-not-allowed opacity-50'
