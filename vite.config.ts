import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { libraryBooksPlugin } from './vite/libraryBooksPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  // libraryBooksPlugin: Library book text, one lazy chunk per chapter (spec 0007).
  plugins: [react(), tailwindcss(), libraryBooksPlugin()],
  test: {
    // Engine + store tests are pure logic, so no DOM environment is needed.
    environment: 'node',
    include: ['src/**/*.test.ts', 'vite/**/*.test.ts'],
  },
})
