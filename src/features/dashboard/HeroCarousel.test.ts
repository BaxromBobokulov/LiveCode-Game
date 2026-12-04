// @vitest-environment jsdom
//
// Play Now grace after an automatic slide change (spec 0004, AC-10, amended
// 2026-12-04). Renders the real carousel with fake timers and a fake clock.
// Launches are watched through the Library slide: its Play Now calls
// openView('library') on the dashboard nav context.

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HERO_CLICK_GRACE_MS, HERO_ROTATE_MS } from '../../constants/game'
import { DashboardNavContext } from './DashboardNavContext'
import { HeroCarousel } from './HeroCarousel'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let now = 0
let root: Root
let container: HTMLDivElement
const openView = vi.fn()

/** Moves the fake clock and the fake timers together. */
function wait(ms: number) {
  act(() => {
    now += ms
    vi.advanceTimersByTime(ms)
  })
}

function click(label: string) {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!button) throw new Error(`no button "${label}"`)
  act(() => button.click())
}

function pressPlay() {
  const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Open Library'))
  if (!button) throw new Error('Play Now is not on the Library slide')
  act(() => button.click())
}

const currentSlide = () => container.querySelector('button[aria-current]')?.getAttribute('aria-label')

beforeEach(() => {
  openView.mockClear()
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  // A desktop with a mouse, so the keyboard gate passes and Library is playable.
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
  window.matchMedia = ((query: string) => ({
    matches: query.includes('pointer: fine'),
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia

  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(createElement(DashboardNavContext.Provider, { value: { openView } }, createElement(HeroCarousel)))
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Shows Word Rush by hand, then lets the carousel move on to Library by itself. */
function autoAdvanceToLibrary() {
  click('Show Word Rush')
  wait(HERO_ROTATE_MS)
  expect(currentSlide()).toBe('Show Library')
}

describe('HeroCarousel Play Now grace (0004 AC-10)', () => {
  it('ignores a press right after an automatic change', () => {
    autoAdvanceToLibrary()
    wait(100)
    pressPlay()
    expect(openView).not.toHaveBeenCalled()
  })

  it('acts on a press once the grace window has passed', () => {
    autoAdvanceToLibrary()
    wait(HERO_CLICK_GRACE_MS + 50)
    pressPlay()
    expect(openView).toHaveBeenCalledWith('library')
  })

  it('acts at once after a manual change with no recent automatic one', () => {
    click('Show Library')
    pressPlay()
    expect(openView).toHaveBeenCalledWith('library')
  })

  it('acts at once after a manual change made right after an automatic one', () => {
    click('Show Library')
    wait(HERO_ROTATE_MS) // automatic change: Library wraps to Classic Runner
    expect(currentSlide()).toBe('Show Classic Runner')
    wait(150)
    click('Show Library') // manual change, still inside the old grace window
    pressPlay()
    expect(openView).toHaveBeenCalledWith('library')
  })
})
