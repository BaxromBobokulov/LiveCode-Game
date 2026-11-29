import { describe, expect, it } from 'vitest'
import { GAMES, launchStateFor } from './games'

const byId = (id: string) => GAMES.find((game) => game.id === id)!

describe('game registry (spec 0004, AC-13)', () => {
  it('lists Classic Runner, Syntax Rush and Word Rush in that order', () => {
    expect(GAMES.map((game) => game.id)).toEqual(['classic', 'syntax', 'word-rush'])
  })
})

describe('launchStateFor (spec 0004, AC-10 and AC-14)', () => {
  it('Classic Runner is always ready', () => {
    expect(launchStateFor(byId('classic'), true)).toBe('ready')
    expect(launchStateFor(byId('classic'), false)).toBe('ready')
  })

  it('Syntax Rush is ready only where the keyboard gate passes', () => {
    expect(launchStateFor(byId('syntax'), true)).toBe('ready')
    expect(launchStateFor(byId('syntax'), false)).toBe('gated')
  })

  it('Word Rush is coming soon, gate or not', () => {
    expect(launchStateFor(byId('word-rush'), true)).toBe('soon')
    expect(launchStateFor(byId('word-rush'), false)).toBe('soon')
  })
})
