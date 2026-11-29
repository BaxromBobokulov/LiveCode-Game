import { trackSyntaxRushBlockedClick } from '../../lib/analytics'
import { useGameStore } from '../../store/gameStore'
import { useCanPlaySyntaxRush } from '../game/useCanPlaySyntaxRush'
import { launchStateFor, type GameInfo, type LaunchState } from './games'

/**
 * The one place that decides what a game's button does (spec 0004, AC-10,
 * AC-14, AC-15). The hero's Play Now and every game card use it, so the
 * keyboard gate logic lives once. The gate is read live, so a resize across
 * the width limit updates every button at once.
 */
export function useGameLaunch(game: GameInfo): { state: LaunchState; launch: () => void } {
  const canPlaySyntax = useCanPlaySyntaxRush()
  const startGame = useGameStore((state) => state.startGame)
  const startSyntaxGame = useGameStore((state) => state.startSyntaxGame)
  const state = launchStateFor(game, canPlaySyntax)

  const launch = () => {
    if (state === 'soon') return
    if (state === 'gated') {
      trackSyntaxRushBlockedClick()
      return
    }
    if (game.id === 'classic') startGame()
    else if (game.id === 'syntax') startSyntaxGame()
  }

  return { state, launch }
}
