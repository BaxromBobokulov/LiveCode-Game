// Product analytics with PostHog (US cloud). Every event the game sends lives
// in this file, so adding one later means adding one small function here.
// Like storage.ts and sound.ts, nothing here ever throws: with no API key,
// a blocked network, or an ad blocker, every call is a silent no op.

import type { PostHog } from 'posthog-js'
import type { GameMode, TypingStats, WordResult } from '../engine/types'

const POSTHOG_HOST = 'https://us.i.posthog.com'

/** The mode names sent to PostHog. The store says 'syntax' and 'word'; reports read better as 'syntax_rush' and 'word_rush'. */
type AnalyticsMode = 'classic' | 'syntax_rush' | 'word_rush'
const MODE_NAMES: Record<GameMode, AnalyticsMode> = { classic: 'classic', syntax: 'syntax_rush', word: 'word_rush' }
const modeName = (mode: GameMode): AnalyticsMode => MODE_NAMES[mode]

/**
 * Resolves to the ready PostHog client, or null when analytics is off or
 * failed to load. Events wait on this promise, so ones sent before PostHog
 * finished loading still go out, in order.
 */
let client: Promise<PostHog | null> | null = null

/**
 * Starts PostHog once, at app startup. Loads the library as its own chunk so
 * it never delays the first screen. Does nothing without VITE_POSTHOG_KEY
 * (local dev, tests), and calling it again is harmless.
 */
export function initAnalytics(): void {
  if (client) return
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key || typeof window === 'undefined') {
    client = Promise.resolve(null)
    return
  }
  client = import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: POSTHOG_HOST,
        // Only the events below plus page views. No recordings, heatmaps,
        // click autocapture, surveys or extra scripts.
        autocapture: false,
        capture_pageview: true,
        capture_pageleave: false,
        disable_session_recording: true,
        enable_heatmaps: false,
        capture_dead_clicks: false,
        capture_performance: false,
        capture_exceptions: false,
        disable_surveys: true,
        disable_external_dependency_loading: true,
        // No person profiles for anonymous players (there are no accounts).
        person_profiles: 'identified_only',
        respect_dnt: true,
      })
      return posthog
    })
    .catch(() => null)
}

/** Sends one event. Never throws, never blocks the caller. */
function track(event: string, properties: Record<string, unknown>): void {
  if (!client) return
  void client
    .then((posthog) => posthog?.capture(event, properties))
    .catch(() => {
      // A failed event never breaks the game.
    })
}

// --- The events ---

/**
 * The main menu rendered. `syntaxGatePassed` is the desktop keyboard gate
 * (spec 0002, AC-2), which both typing modes share (spec 0005, AC-25).
 */
export function trackModeAvailable(syntaxGatePassed: boolean): void {
  const modes: AnalyticsMode[] = syntaxGatePassed ? ['classic', 'syntax_rush', 'word_rush'] : ['classic']
  track('mode_available', { modes, desktop_gate: syntaxGatePassed ? 'passed' : 'failed' })
}

/** A fresh run started (not a resume from pause). */
export function trackGameStart(mode: GameMode): void {
  track('game_start', { mode: modeName(mode) })
}

/** A run ended in a game over. A run quit from the pause menu is not one. */
export function trackGameOver(mode: GameMode, score: number, stats?: TypingStats): void {
  track('game_over', {
    mode: modeName(mode),
    score,
    ...(mode === 'syntax' && stats && { wpm: stats.wpm, accuracy: stats.accuracy }),
  })
}

/** A finished Word Rush passage (spec 0005, AC-25). A run quit from the pause menu sends nothing. */
export function trackWordGameOver(result: WordResult): void {
  track('game_over', {
    mode: modeName('word'),
    score: result.points,
    wpm: result.wpm,
    accuracy: result.accuracy,
    seconds: Math.floor(result.seconds),
    passage_id: result.passageId,
  })
}

/** The player clicked or tapped the disabled Syntax Rush button on a device that fails the gate. */
export function trackSyntaxRushBlockedClick(): void {
  track('syntax_rush_blocked_click', {})
}

/** The same, for the disabled Word Rush button (spec 0005, AC-2). */
export function trackWordRushBlockedClick(): void {
  track('word_rush_blocked_click', {})
}

/** The result card PNG download started. Not called yet: the result card does not exist so far. */
export function trackResultImageDownloaded(mode: GameMode, score: number): void {
  track('result_image_downloaded', { mode: modeName(mode), score })
}
