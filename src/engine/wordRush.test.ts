import { describe, expect, it } from 'vitest'
import { WORD_POINTS_PER_CHAR } from '../constants/game'
import type { Passage } from '../constants/passages'
import type { WordKeyInput } from './types'
import {
  addChar,
  backspace,
  charStates,
  classifyWordKey,
  clockSeconds,
  correctChars,
  currentWordRange,
  deleteWord,
  EMPTY_RUN,
  isFinished,
  NEW_CLOCK,
  pauseClock,
  passageScrollTarget,
  pickPassage,
  resumeClock,
  startClock,
  wordRushPoints,
  wordRushStats,
} from './wordRush'

const key = (k: string, extra: Partial<WordKeyInput> = {}): WordKeyInput => ({
  key: k,
  code: '',
  repeat: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  isComposing: false,
  ...extra,
})

/** Types every character of `text` in order, from a fresh run. */
const typeAll = (passage: string, text: string) => [...text].reduce((state, char) => addChar(state, passage, char), EMPTY_RUN)

describe('pickPassage (AC-6)', () => {
  const passages: Passage[] = [
    { id: 'a', text: 'first' },
    { id: 'b', text: 'second' },
    { id: 'c', text: 'third' },
  ]

  it('never returns the previous passage, at either end of the random range', () => {
    for (const previous of ['a', 'b', 'c']) {
      expect(pickPassage(passages, previous, () => 0).id).not.toBe(previous)
      expect(pickPassage(passages, previous, () => 0.999).id).not.toBe(previous)
    }
  })

  it('can return any passage when there is no previous one', () => {
    expect(pickPassage(passages, null, () => 0).id).toBe('a')
    expect(pickPassage(passages, null, () => 0.999).id).toBe('c')
  })

  it('returns the only passage when given just one, even if it was the previous one', () => {
    expect(pickPassage([passages[0]], 'a', () => 0.5).id).toBe('a')
  })
})

describe('classifyWordKey (AC-11, AC-14)', () => {
  it('types letters, capitals, digits, punctuation and Space', () => {
    expect(classifyWordKey(key('a'))).toEqual({ kind: 'typed', char: 'a', nonAscii: false })
    expect(classifyWordKey(key('A', { shiftKey: true }))).toEqual({ kind: 'typed', char: 'A', nonAscii: false })
    expect(classifyWordKey(key('7'))).toEqual({ kind: 'typed', char: '7', nonAscii: false })
    expect(classifyWordKey(key(','))).toEqual({ kind: 'typed', char: ',', nonAscii: false })
    expect(classifyWordKey(key(' '))).toEqual({ kind: 'typed', char: ' ', nonAscii: false })
  })

  it('types AltGr characters (Ctrl and Alt together)', () => {
    expect(classifyWordKey(key('q', { ctrlKey: true, altKey: true }))).toEqual({ kind: 'typed', char: 'q', nonAscii: false })
  })

  it('flags a non ASCII character, still as typed', () => {
    expect(classifyWordKey(key('ж'))).toEqual({ kind: 'typed', char: 'ж', nonAscii: true })
    expect(classifyWordKey(key('é'))).toEqual({ kind: 'typed', char: 'é', nonAscii: true })
  })

  it('sorts Backspace by its modifiers', () => {
    expect(classifyWordKey(key('Backspace'))).toEqual({ kind: 'backspace' })
    expect(classifyWordKey(key('Backspace', { repeat: true }))).toEqual({ kind: 'backspace' })
    expect(classifyWordKey(key('Backspace', { shiftKey: true }))).toEqual({ kind: 'backspace' })
    expect(classifyWordKey(key('Backspace', { ctrlKey: true }))).toEqual({ kind: 'deleteWord' })
    expect(classifyWordKey(key('Backspace', { altKey: true }))).toEqual({ kind: 'deleteWord' })
    expect(classifyWordKey(key('Backspace', { ctrlKey: true, altKey: true }))).toEqual({ kind: 'deleteWord' })
    expect(classifyWordKey(key('Backspace', { ctrlKey: true, repeat: true }))).toEqual({ kind: 'deleteWord' })
    expect(classifyWordKey(key('Backspace', { metaKey: true }))).toEqual({ kind: 'ignore' })
  })

  it('blocks a held key and Tab', () => {
    expect(classifyWordKey(key('a', { repeat: true }))).toEqual({ kind: 'block' })
    expect(classifyWordKey(key('Tab'))).toEqual({ kind: 'block' })
    expect(classifyWordKey(key('Tab', { shiftKey: true }))).toEqual({ kind: 'block' })
    expect(classifyWordKey(key('Tab', { ctrlKey: true }))).toEqual({ kind: 'ignore' })
  })

  it('ignores control keys, shortcuts and composing keys', () => {
    for (const k of ['Escape', 'Enter', 'ArrowLeft', 'Shift', 'CapsLock', 'Dead', 'Process', 'F5']) {
      expect(classifyWordKey(key(k))).toEqual({ kind: 'ignore' })
    }
    expect(classifyWordKey(key('r', { ctrlKey: true }))).toEqual({ kind: 'ignore' })
    expect(classifyWordKey(key('a', { metaKey: true }))).toEqual({ kind: 'ignore' })
    expect(classifyWordKey(key('a', { isComposing: true }))).toEqual({ kind: 'ignore' })
    expect(classifyWordKey(key('Backspace', { isComposing: true }))).toEqual({ kind: 'ignore' })
  })
})

describe('typing (AC-12, AC-13, AC-15)', () => {
  it('counts every key, and a key as correct only at a matching position', () => {
    const state = typeAll('The', 'Thx')
    expect(state).toEqual({ typed: 'Thx', correctKeys: 2, totalKeys: 3 })
    expect(charStates('The', state.typed)).toEqual(['correct', 'correct', 'wrong'])
  })

  it('is case sensitive', () => {
    expect(typeAll('The', 't').correctKeys).toBe(0)
  })

  it('a fixed mistake leaves the text correct but still costs accuracy', () => {
    const fixed = addChar(backspace(typeAll('The', 'Thx')), 'The', 'e')
    expect(fixed).toEqual({ typed: 'The', correctKeys: 3, totalKeys: 4 })
    expect(correctChars('The', fixed.typed)).toBe(3)
    expect(wordRushStats(3, fixed.correctKeys, fixed.totalKeys, 60).accuracy).toBe(75)
  })

  it('never types past the end of the passage', () => {
    const full = typeAll('ab', 'ab')
    expect(addChar(full, 'ab', 'c')).toBe(full)
  })

  it('backspace at the start does nothing, and never changes the counters', () => {
    expect(backspace(EMPTY_RUN)).toBe(EMPTY_RUN)
    expect(backspace(typeAll('the cat', 'the'))).toEqual({ typed: 'th', correctKeys: 3, totalKeys: 3 })
  })

  it('backspace can go back into earlier, correct words', () => {
    let state = typeAll('the cat', 'the c')
    for (let i = 0; i < 4; i++) state = backspace(state)
    expect(state.typed).toBe('t')
  })

  it('deleteWord removes back to the start of the word', () => {
    const at = (typed: string) => deleteWord({ typed, correctKeys: 0, totalKeys: 0 }).typed
    expect(at('the cat')).toBe('the ')
    expect(at('the ')).toBe('')
    expect(at('the')).toBe('')
    expect(at('the  ')).toBe('')
    expect(at('one two ')).toBe('one ')
    expect(deleteWord(EMPTY_RUN)).toBe(EMPTY_RUN)
  })

  it('is finished once every position is filled, right or wrong', () => {
    expect(isFinished(typeAll('abc', 'ab'), 'abc')).toBe(false)
    expect(isFinished(typeAll('abc', 'abx'), 'abc')).toBe(true)
  })
})

describe('charStates and currentWordRange (AC-7, AC-8)', () => {
  it('marks untyped characters pending', () => {
    expect(charStates('ab c', 'a')).toEqual(['correct', 'pending', 'pending', 'pending'])
  })

  it('a wrong space is wrong like any character', () => {
    expect(charStates('a b', 'ax')).toEqual(['correct', 'wrong', 'pending'])
  })

  it('finds the word the caret is in, or the next word on a space', () => {
    const text = 'the cat sat'
    expect(currentWordRange(text, 0)).toEqual([0, 3])
    expect(currentWordRange(text, 2)).toEqual([0, 3])
    expect(currentWordRange(text, 3)).toEqual([4, 7])
    expect(currentWordRange(text, 5)).toEqual([4, 7])
    expect(currentWordRange(text, 9)).toEqual([8, 11])
    expect(currentWordRange(text, 11)).toEqual([11, 11])
  })
})

describe('results (AC-17, AC-18)', () => {
  it('computes net WPM and keystroke accuracy', () => {
    expect(wordRushStats(50, 60, 64, 30)).toEqual({ wpm: 20, accuracy: 93 })
  })

  it('shows 0 WPM for a run under 1 s', () => {
    expect(wordRushStats(50, 60, 64, 0.5).wpm).toBe(0)
  })

  it('counts only positions that match in the final text', () => {
    expect(correctChars('hello', 'hxllo')).toBe(4)
    expect(correctChars('hello', 'he')).toBe(2)
  })

  it('gives WORD_POINTS_PER_CHAR points per correct character, rounded to a whole point', () => {
    expect(WORD_POINTS_PER_CHAR).toBe(0.4)
    expect(wordRushPoints(0)).toBe(0)
    expect(wordRushPoints(45)).toBe(18)
    expect(wordRushPoints(273)).toBe(109) // 109.2
    expect(wordRushPoints(274)).toBe(110) // 109.6
    expect(Number.isInteger(wordRushPoints(1))).toBe(true)
  })
})

describe('run clock (AC-16)', () => {
  it('counts nothing before the first key', () => {
    expect(clockSeconds(NEW_CLOCK, 5000)).toBe(0)
  })

  it('counts from the first key, minus pauses', () => {
    let clock = startClock(NEW_CLOCK, 1000)
    clock = startClock(clock, 2000) // later keys do not restart it
    clock = pauseClock(clock, 3000)
    clock = resumeClock(clock, 13000)
    expect(clockSeconds(clock, 15000)).toBe(4)
  })

  it('a pause before the first key subtracts nothing, so time is never negative', () => {
    let clock = pauseClock(NEW_CLOCK, 0)
    clock = resumeClock(clock, 10000)
    clock = startClock(clock, 10000)
    expect(clockSeconds(clock, 12000)).toBe(2)
  })

  it('does not count an open pause', () => {
    const clock = pauseClock(startClock(NEW_CLOCK, 0), 2000)
    expect(clockSeconds(clock, 9000)).toBe(2)
  })

  it('ignores a double pause and a resume without a pause', () => {
    let clock = startClock(NEW_CLOCK, 0)
    clock = resumeClock(clock, 500)
    clock = pauseClock(clock, 1000)
    clock = pauseClock(clock, 4000)
    clock = resumeClock(clock, 5000)
    expect(clockSeconds(clock, 6000)).toBe(2)
  })
})

describe('passageScrollTarget (AC-9)', () => {
  // The real numbers from the browser: 30 px text, 51 px lines, a 5 line (255 px) box,
  // and an inline character 34 px tall sitting 8.5 px below its line's top.
  const LH = 51
  const VIEW = 255
  const charTop = (line: number) => line * LH + 8.5
  const CHAR_H = 34

  it('does nothing while the caret line is fully in view', () => {
    for (let line = 0; line < 5; line++) {
      expect(passageScrollTarget(charTop(line), CHAR_H, LH, 0, VIEW)).toBeNull()
    }
  })

  it('scrolls a whole number of lines, keeping one full line above the caret', () => {
    // Caret on line 6 (index 5): scroll so it is the second line, line 5 (index 4) on top.
    expect(passageScrollTarget(charTop(5), CHAR_H, LH, 0, VIEW)).toBe(4 * LH)
    expect((4 * LH) % LH).toBe(0)
  })

  it('never lands between lines (the old bug scrolled to top minus one character height)', () => {
    const target = passageScrollTarget(charTop(5), CHAR_H, LH, 0, VIEW)!
    expect(target % LH).toBe(0)
    expect(target).not.toBe(charTop(5) - CHAR_H)
  })

  it('scrolls back up when the caret line is above the view (after Backspace)', () => {
    expect(passageScrollTarget(charTop(2), CHAR_H, LH, 4 * LH, VIEW)).toBe(1 * LH)
    expect(passageScrollTarget(charTop(0), CHAR_H, LH, 4 * LH, VIEW)).toBe(0)
  })

  it('treats subpixel line heights as in view', () => {
    const lh = 40.8
    expect(passageScrollTarget(4 * lh + 6.8, 27, lh, 0, 5 * lh)).toBeNull()
  })

  it('does nothing with no layout yet', () => {
    expect(passageScrollTarget(0, 0, 0, 0, 0)).toBeNull()
  })
})
