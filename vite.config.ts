import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { lunaPwa } from './vite/pwa'

function portfolioCloudUrl(mode: string): string {
  if (mode === 'portfolio-demo') return ''

  const env = loadEnv(mode, process.cwd(), ['LUNA_', 'VITE_DEXIE_CLOUD_DATABASE_URL'])
  const demoUrl = env.LUNA_DEMO_DATABASE_URL?.trim().toLowerCase()
  const demoId = demoUrl?.match(/^https:\/\/([a-z0-9]+(?:-[a-z0-9]+)*)\.dexie\.cloud\/?$/)?.[1]
  const protectedIds = env.LUNA_PROTECTED_DATABASE_IDS?.trim().toLowerCase().split(/\s*,\s*/) ?? []
  if (!demoId || !protectedIds.length || protectedIds.some((id) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) {
    throw new Error('Portfolio cloud builds require a hosted Demo database URL and protected database IDs.')
  }
  const existingUrl = env.VITE_DEXIE_CLOUD_DATABASE_URL?.trim().toLowerCase().replace(/\/$/, '')
  if (protectedIds.includes(demoId) || existingUrl === `https://${demoId}.dexie.cloud`) {
    throw new Error('The portfolio Demo database must be separate from existing Luna databases.')
  }
  return `https://${demoId}.dexie.cloud`
}

export default defineConfig(({ mode }) => ({
  ...(mode === 'portfolio-demo' || mode === 'portfolio-demo-cloud' ? {
    // Publish only the URL selected by this mode, regardless of inherited VITE_ settings.
    envPrefix: [],
    define: { 'import.meta.env.VITE_DEXIE_CLOUD_DATABASE_URL': JSON.stringify(portfolioCloudUrl(mode)) },
  } : {}),
  plugins: [react(), tailwindcss(), lunaPwa()],
  resolve: {
    alias: [
      // The SDK's development entry logs private rows and account identifiers.
      { find: /^dexie-cloud-addon$/, replacement: fileURLToPath(import.meta.resolve('dexie-cloud-addon')) },
    ],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    restoreMocks: true,
  },
}))
