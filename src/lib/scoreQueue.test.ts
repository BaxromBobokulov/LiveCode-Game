import { describe, expect, it } from 'vitest'
import { SCORE_QUEUE_MAX, dbMode, enqueue, insertOutcome, removeEntry, sendable, toQueued, type QueuedScore } from './scoreQueue'

const entry = (id: string, userId: string | null = 'u1'): QueuedScore => ({
  id,
  userId,
  gameMode: 'classic',
  score: 10,
  wpm: null,
  accuracy: null,
})

describe('dbMode (spec 0009)', () => {
  it('maps every store mode to its database name', () => {
    expect(dbMode('classic')).toBe('classic')
    expect(dbMode('syntax')).toBe('syntax-rush')
    expect(dbMode('word')).toBe('word-rush')
    expect(dbMode('library')).toBe('library')
  })
})

describe('toQueued (AC-10)', () => {
  it('rounds and keeps the run values', () => {
    expect(toQueued({ mode: 'syntax', score: 41.6, wpm: 52.4, accuracy: 97.5 }, 'u1', 'id1')).toEqual({
      id: 'id1',
      userId: 'u1',
      gameMode: 'syntax-rush',
      score: 42,
      wpm: 52,
      accuracy: 98,
    })
  })

  it('sends nothing for a score of 0', () => {
    expect(toQueued({ mode: 'classic', score: 0 }, 'u1', 'id')).toBeNull()
    expect(toQueued({ mode: 'classic', score: 0.4 }, 'u1', 'id')).toBeNull()
    expect(toQueued({ mode: 'classic', score: Number.NaN }, 'u1', 'id')).toBeNull()
  })

  it('clamps to the database limits so a legal run never breaks a check', () => {
    const word = toQueued({ mode: 'word', score: 900, wpm: 900, accuracy: 140 }, 'u1', 'id')
    expect(word).toMatchObject({ gameMode: 'word-rush', score: 400, wpm: 400, accuracy: 100 })
    expect(toQueued({ mode: 'library', score: 5_000_000 }, 'u1', 'id')?.score).toBe(1_000_000)
  })

  it('sends a missing accuracy as null', () => {
    expect(toQueued({ mode: 'syntax', score: 5, wpm: 10, accuracy: null }, 'u1', 'id')?.accuracy).toBeNull()
    expect(toQueued({ mode: 'classic', score: 5 }, 'u1', 'id')).toMatchObject({ wpm: null, accuracy: null })
  })
})

describe('the queue (AC-11)', () => {
  it('keeps only the newest 20', () => {
    let queue: QueuedScore[] = []
    for (let i = 0; i < SCORE_QUEUE_MAX + 5; i++) queue = enqueue(queue, entry(`id${i}`))
    expect(queue).toHaveLength(SCORE_QUEUE_MAX)
    expect(queue[0].id).toBe('id5')
    expect(queue.at(-1)?.id).toBe(`id${SCORE_QUEUE_MAX + 4}`)
  })

  it('never holds the same id twice', () => {
    const queue = enqueue(enqueue([], entry('a')), entry('a'))
    expect(queue).toHaveLength(1)
  })

  it('sends only this user and entries without a user', () => {
    const queue = [entry('mine', 'u1'), entry('other', 'u2'), entry('nobody', null)]
    expect(sendable(queue, 'u1').map((e) => e.id)).toEqual(['mine', 'nobody'])
  })

  it('removes one entry by id', () => {
    expect(removeEntry([entry('a'), entry('b')], 'a').map((e) => e.id)).toEqual(['b'])
  })
})

describe('insertOutcome (AC-11)', () => {
  it('counts success and a duplicate id as sent', () => {
    expect(insertOutcome(null, 201)).toBe('sent')
    expect(insertOutcome({ code: '23505' }, 409)).toBe('sent')
  })

  it('retries network failures, 401 and 5xx', () => {
    expect(insertOutcome({ code: '' }, 0)).toBe('retry')
    expect(insertOutcome({ code: '' }, undefined)).toBe('retry')
    expect(insertOutcome({ code: 'PGRST301' }, 401)).toBe('retry')
    expect(insertOutcome({ code: '' }, 503)).toBe('retry')
  })

  it('drops refusals that would fail every time', () => {
    expect(insertOutcome({ code: '23514' }, 400)).toBe('drop')
    expect(insertOutcome({ code: '23503' }, 409)).toBe('drop')
    expect(insertOutcome({ code: '42501' }, 403)).toBe('drop')
    expect(insertOutcome({ code: '22P02' }, 400)).toBe('drop')
  })
})
