import { describe, expect, it } from 'vitest'

/**
 * Regression test for the garbled "Sending" label: AuthScreen.tsx once held an
 * ellipsis character whose UTF-8 bytes had been read as Windows-1251 and saved
 * back, so the button showed three Cyrillic letters. UI labels use plain "..."
 * instead of the U+2026 ellipsis character.
 *
 * Reads the source text itself (no DOM needed), so it catches a bad save of
 * the file, which is exactly where that bug lived.
 */

const authSources = import.meta.glob<string>('./*.tsx', { query: '?raw', import: 'default', eager: true })
const accountSources = import.meta.glob<string>(['../dashboard/SettingsView.tsx', '../dashboard/StatsView.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** "file:line: text" for every line that matches `bad`, so a failure points at the spot. */
function offendingLines(sources: Record<string, string>, bad: RegExp): string[] {
  return Object.entries(sources).flatMap(([file, text]) =>
    text.split('\n').flatMap((line, i) => (bad.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [])),
  )
}

describe('auth and account UI text', () => {
  it('finds the files it checks', () => {
    expect(Object.keys(authSources)).toContain('./AuthScreen.tsx')
    expect(Object.keys(accountSources)).toHaveLength(2)
  })

  it('keeps every auth screen file plain ASCII', () => {
    expect(offendingLines(authSources, /[^\x00-\x7F]/)).toEqual([])
  })

  it('uses plain "..." loading labels on the auth screen', () => {
    const auth = authSources['./AuthScreen.tsx']
    expect(auth).toContain("'Sending...'")
    expect(auth).toContain("'Checking...'")
  })

  it('has no ellipsis character or garbled text in Settings and Stats', () => {
    // U+2026 ellipsis, Cyrillic letters (how UTF-8 looks when read as Windows-1251),
    // the "â€" / "Ã" pattern (UTF-8 read as Latin-1), and the U+FFFD replacement character.
    expect(offendingLines(accountSources, /[…Ѐ-ӿ�]|â€|Ã/)).toEqual([])
  })

  it('uses plain "..." loading labels in Settings and Stats', () => {
    const all = Object.values(accountSources).join('\n')
    for (const label of ['Connecting...', 'Saving...', 'Loading...']) expect(all).toContain(`'${label}'`)
  })
})
