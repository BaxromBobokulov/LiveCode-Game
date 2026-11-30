import { describe, expect, it } from 'vitest'
import { PASSAGES, passageProblems } from './passages'

describe('Word Rush passages (spec 0005, AC-5)', () => {
  it('has at least 2 passages, so the no repeat rule can always pick another', () => {
    expect(PASSAGES.length).toBeGreaterThanOrEqual(2)
  })

  it('has unique, non empty ids', () => {
    const ids = PASSAGES.map((passage) => passage.id)
    expect(ids.every((id) => id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(PASSAGES.map((passage) => [passage.id, passage.text]))('%s follows every passage rule', (_id, text) => {
    expect(passageProblems(text)).toEqual([])
  })
})

describe('passageProblems', () => {
  const ok = 'This sentence is long enough to pass the check, yes.'

  it('accepts a plain sentence with allowed punctuation', () => {
    expect(passageProblems(ok)).toEqual([])
    expect(passageProblems('Wait: is this one fine? Yes; it is - and so is this!')).toEqual([])
  })

  it('rejects quote marks of every kind', () => {
    expect(passageProblems(`${ok} Don't`)).toHaveLength(1)
    expect(passageProblems(`${ok} "hi"`)).toHaveLength(1)
    expect(passageProblems(`${ok} \`code\``)).toHaveLength(1)
  })

  it('rejects a line break, a double space, and an edge space', () => {
    expect(passageProblems(`${ok}\nNext line here.`)).toHaveLength(1)
    expect(passageProblems(ok.replace(' ', '  '))).toEqual(['has two spaces in a row'])
    expect(passageProblems(` ${ok}`)).toEqual(['starts or ends with a space'])
  })

  it('rejects 39 characters and 401 characters, accepts 40 and 400', () => {
    expect(passageProblems('a'.repeat(39))).toHaveLength(1)
    expect(passageProblems('a'.repeat(40))).toEqual([])
    expect(passageProblems('a'.repeat(400))).toEqual([])
    expect(passageProblems('a'.repeat(401))).toHaveLength(1)
  })

  it('rejects accented letters', () => {
    expect(passageProblems(`${ok} Café`)).toHaveLength(1)
  })
})
