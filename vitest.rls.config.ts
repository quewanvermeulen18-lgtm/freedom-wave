import { defineConfig } from 'vitest/config';

// Row Level Security tests. They run against the local Supabase stack: `npm run db:start` first.
export default defineConfig({
  test: { include: ['tests/**/*.rls.test.ts'], environment: 'node', testTimeout: 20000, hookTimeout: 30000, fileParallelism: false },
});
