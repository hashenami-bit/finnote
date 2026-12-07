import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const here = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  resolve: {
    // Use the TypeScript source of the shared package (no build step needed for tests).
    alias: { '@finnote/shared': fileURLToPath(new URL('../shared/src/index.ts', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // All test files share ONE test database, so they must run one after another.
    fileParallelism: false,
    globalSetup: [`${here}tests/global-setup.ts`],
    setupFiles: [`${here}tests/setup-env.ts`],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
