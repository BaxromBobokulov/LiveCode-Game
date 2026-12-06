import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initAnalytics } from './lib/analytics'
import { initAuth } from './store/authStore'

initAnalytics()
// Accounts (spec 0009): loads Supabase as its own chunk, never delays the first screen.
initAuth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
