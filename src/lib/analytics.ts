// Product analytics with PostHog (US cloud). Every event the game sends lives
// in this file, so adding one later means adding one small function here.
// Like storage.ts and sound.ts, nothing here ever throws: with no API key,
// a blocked network, or an ad blocker, every call is a silent no op.

import type { PostHog } from 'posthog-js'
import type { GameMode, LibraryResult, TypingStats, WordResult } from '../engine/types'

const POSTHOG_HOST = 'https://us.i.posthog.com'

/** The mode names sent to PostHog. The store says 'syntax' and 'word'; reports read better as 'syntax_rush' and 'word_rush'. */
type AnalyticsMode = 'classic' | 'syntax_rush' | 'word_rush' | 'library'
const MODE_NAMES: Record<GameMode, AnalyticsMode> = {
  classic: 'classic',
  syntax: 'syntax_rush',
  word: 'word_rush',
  library: 'library',
}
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
  const modes: AnalyticsMode[] = syntaxGatePassed
    ? ['classic', 'syntax_rush', 'word_rush', 'library']
    : ['classic']
  track('mode_available', { modes, desktop_gate: syntaxGatePassed ? 'passed' : 'failed' })
}

/**
 * A fresh run started (not a resume from pause). Library adds `book_id`,
 * `chapter_id` and `resumed` (spec 0006, AC-24).
 */
export function trackGameStart(mode: GameMode, extra?: Record<string, unknown>): void {
  track('game_start', { mode: modeName(mode), ...extra })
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

/** A Library chapter ended (spec 0006, AC-24). Save and Quit and the periodic saves send nothing. */
export function trackLibraryGameOver(result: LibraryResult): void {
  track('game_over', {
    mode: modeName('library'),
    score: result.points,
    wpm: result.wpm,
    accuracy: result.accuracy,
    seconds: Math.floor(result.seconds),
    book_id: result.bookId,
    chapter_id: result.chapterId,
    replay: result.replay,
  })
}

/** The last chapter of a book ended. `first_time` is false after Read again. */
export function trackLibraryBookFinished(bookId: string, wpm: number, accuracy: number, firstTime: boolean): void {
  track('library_book_finished', { book_id: bookId, wpm, accuracy, first_time: firstTime })
}

/** The player abandoned a book in progress. `percent` is the chapter percent shown on its row. */
export function trackLibraryBookAbandoned(bookId: string, chapterId: string, percent: number): void {
  track('library_book_abandoned', { book_id: bookId, chapter_id: chapterId, percent })
}

/** A chapter's text could not be loaded (spec 0007, AC-17). `attempt` counts tries for that chapter, from 1. A failed prefetch sends nothing. */
export function trackLibraryChapterLoadFailed(bookId: string, chapterId: string, attempt: number): void {
  track('library_chapter_load_failed', { book_id: bookId, chapter_id: chapterId, attempt })
}

/** The player pressed the disabled Library button on a device that fails the keyboard gate. */
export function trackLibraryBlockedClick(): void {
  track('library_blocked_click', {})
}

/** The player clicked or tapped the disabled Syntax Rush button on a device that fails the gate. */
export function trackSyntaxRushBlockedClick(): void {
  track('syntax_rush_blocked_click', {})
}

/** The same, for the disabled Word Rush button (spec 0005, AC-2). */
export function trackWordRushBlockedClick(): void {
  track('word_rush_blocked_click', {})
}

// --- Accounts and leaderboard (spec 0009, AC-21). identify() is never called. ---

/** A sign in code was sent: from Continue, or from Resend (`resend: true`). */
export function trackAuthCodeSent(resend: boolean): void {
  track('auth_code_sent', { resend })
}

/** A code was verified. `new_user` is true on the account's first ever sign in. */
export function trackAuthSignedIn(newUser: boolean): void {
  track('auth_signed_in', { new_user: newUser })
}

/** The player chose Log out (a rejected token refresh sends nothing). */
export function trackAuthSignedOut(): void {
  track('auth_signed_out', {})
}

/** A leaderboard tab was shown. `mode` is the database name (`syntax-rush`, ...). */
export function trackLeaderboardViewed(mode: string): void {
  track('leaderboard_viewed', { mode })
}

/** The result card PNG download started. Not called yet: the result card does not exist so far. */
export function trackResultImageDownloaded(mode: GameMode, score: number): void {
  track('result_image_downloaded', { mode: modeName(mode), score })
}
