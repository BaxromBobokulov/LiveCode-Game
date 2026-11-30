# Review, feat/word-rush-mode (Settings + About), 2026-11-30

**Reviewed by**: Sonnet 5.5 (author on same family, fresh reviewer)
**Scope**: 17 files, uncommitted (working tree vs HEAD 446b0c2)
**Verdict**: Approve with nits

## Summary
Builds the Settings page (persisted sound toggle, two-step Reset Progress) and the About page, makes the shell scroll area relative and scroll to top on view change, and adds a blurred Settings background. The logic is correct and matches AC-27 to AC-32: reset writes total "0" so AC-19 seeding cannot rerun, the sound key is never touched, storage/sound code never throws, tokens and inline SVG icons are used, no new deps. Only minor polish items found.

## Minor
### 🟡 Focus is lost after Cancel, `src/features/dashboard/SettingsView.tsx:140-147`
**Problem**: The focus effect restores focus to Reset only for the `done` step. Cancel sets `idle`, the confirm panel and Cancel button unmount, and the Reset button remounts without focus, so focus falls to `body`.
**Why it matters**: Keyboard and screen reader users lose their place after Cancel.
**Suggested fix**: Also focus the Reset button when returning to `idle` from `confirm` (not on first mount).

### 🟡 Unrequested wordmark change, `src/features/dashboard/DashboardShell.tsx:146-155`
**Problem**: `Logo` changes from "TypeCode" to "LiveCode Games" and its gap changes. No AC or rationale entry in the diffed spec covers it.
**Why it matters**: Silent branding change bundled into a Settings/About change; spec and code drift.
**Suggested fix**: Record it in spec 0004 (or split it out) so the spec stays the source of truth.

### 🟡 Spec test count is wrong, `docs/specs/0004-dashboard-shell/index.md:161`
**Problem**: The spec says `resetProgress.test.ts` has 15 tests; the file has 13.
**Suggested fix**: Correct the number.

## Nits
- ⚪ `src/components/Button.tsx:1-3`, switch to `ComponentPropsWithRef<'button'>` is unrelated to this change and unexplained (harmless with React 19).
- ⚪ `src/features/dashboard/SettingsView.tsx:76-81`, `toggle` calls `setSoundEnabled(!on)` then `setOn(!on)`; deriving `next` once reads cleaner.
- ⚪ `src/features/dashboard/SettingsView.tsx:93`, hint names only Syntax Rush; fine today (only caller of `playBlip`), will go stale when another mode plays sound.
- ⚪ `src/store/gameStore.ts:219-223`, the literal zero typing totals duplicate the shape in `engine/progress`; an exported empty-totals constant would avoid drift.

## Strengths
- Reset semantics are exactly right: total written as "0" (never removed), each key removed in its own try/catch, sound key untouched, store zeroed in the same call so the UI updates without reload.
- Sound defaults to on for anyone without the key (no silent mute for existing players), and a muted `playBlip` returns before creating an AudioContext.
- Accessible controls: `role="switch"` with label/description, `alertdialog` with focus on the safe choice, `role="status"` announcement, reduced-motion handling, `noopener noreferrer` with sr-only "opens in new tab".

## Test coverage
`src/store/resetProgress.test.ts` (13 tests) covers reset clearing and zeroing, total "0", sound key untouched, other app keys untouched, reload not reseeding, new runs counting from zero, blocked storage, first-load no silent reset, sound defaults/persistence, and no AudioContext when muted. Good behavior-level coverage. Not covered (acceptable, no DOM test library): the SettingsView confirm/focus flow and shell scroll-to-top.
