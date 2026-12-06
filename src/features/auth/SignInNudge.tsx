import { useAuthStore } from '../../store/authStore'
import { useGameStore } from '../../store/gameStore'

/**
 * One quiet line on each results screen for signed out players (spec 0009,
 * AC-18). Obeys the screen's 400 ms input lock (`ready`) and is never auto
 * focused. It returns to the menu and opens the sign in screen; the run just
 * finished is not submitted afterwards.
 */
export function SignInNudge({ ready }: { ready: boolean }) {
  const status = useAuthStore((state) => state.status)
  if (status !== 'signedOut') return null

  const open = () => {
    if (!ready) return
    useGameStore.getState().resetToMenu()
    useAuthStore.getState().openAuth()
  }

  return (
    <button
      type="button"
      onClick={open}
      className="mx-auto mt-3 cursor-pointer rounded text-sm font-medium text-muted underline decoration-muted/50 underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      Sign in to join the leaderboard
    </button>
  )
}
