import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Unit tests for `@workspace/rr`:
 * - `test/**\/*.test.ts` runs in Node.js (server middleware, helpers, instrumentation)
 * - `test/**\/*.test.tsx` runs in jsdom with React Testing Library (refer to `test/_setup.ts`)
 *
 * @see https://vitest.dev/guide/projects
 */
export default defineConfig({
  test: {
    globals: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['test/**/*.test.ts'],
        },
      },
      {
        extends: true,
        plugins: [react()],
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: ['test/**/*.test.tsx'],
          setupFiles: ['./test/_setup.ts'],
        },
      },
    ],
  },
})
