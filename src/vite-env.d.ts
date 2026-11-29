/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PostHog project API key (US cloud). Unset means analytics is off. See src/lib/analytics.ts. */
  readonly VITE_POSTHOG_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
