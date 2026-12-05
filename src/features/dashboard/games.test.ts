import { describe, expect, it } from 'vitest'
import { GAMES, launchStateFor } from './games'

const byId = (id: string) => GAMES.find((game) => game.id === id)!

describe('game registry (spec 0004, AC-13)', () => {
  // Rewritten by spec 0006 (AC-3), then 2026-12-05: Library leads the list.
  it('lists Library, Classic Runner, Syntax Rush and Word Rush in that order', () => {
    expect(GAMES.map((game) => game.id)).toEqual(['library', 'classic', 'syntax', 'word-rush'])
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

  // Rewritten by spec 0005 (AC-1, AC-2, AC-26): Word Rush is built and shares the keyboard gate.
  it('Word Rush is ready only where the keyboard gate passes', () => {
    expect(launchStateFor(byId('word-rush'), true)).toBe('ready')
    expect(launchStateFor(byId('word-rush'), false)).toBe('gated')
  })

  it('Library is ready only where the keyboard gate passes (spec 0006, AC-3, AC-4)', () => {
    expect(launchStateFor(byId('library'), true)).toBe('ready')
    expect(launchStateFor(byId('library'), false)).toBe('gated')
  })
})
