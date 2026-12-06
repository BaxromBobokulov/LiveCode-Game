/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PostHog project API key (US cloud). Unset means analytics is off. See src/lib/analytics.ts. */
  readonly VITE_POSTHOG_KEY?: string
  /** Supabase project URL. Unset means accounts are off. See src/lib/supabase.ts (spec 0009). */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase publishable key (sb_publishable_...). Unset means accounts are off. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
