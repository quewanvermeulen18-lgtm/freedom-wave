/**
 * End-to-end test runner. Use: npm run test:e2e  (after `npm run db:start`).
 * Builds the website against the local Supabase stack, serves it and runs every suite on a clean database.
 * Set E2E_FUNCTIONS_URL to use an api function served elsewhere (e.g. `deno run` on the host).
 */
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const status = JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/^[^{]*/, ''));
const env = {
  ...process.env,
  SUPABASE_URL: status.API_URL,
  SUPABASE_ANON_KEY: status.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  SUPABASE_DB_URL: status.DB_URL,
  MAILPIT_URL: status.MAILPIT_URL || status.INBUCKET_URL,
  VITE_SUPABASE_URL: status.API_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: status.ANON_KEY,
  VITE_SITE_URL: 'http://localhost:4173',
  ...(process.env.E2E_FUNCTIONS_URL ? { VITE_FUNCTIONS_URL: process.env.E2E_FUNCTIONS_URL } : {}),
};
Object.assign(process.env, env);
const stack = require('./stack.cjs');

(async () => {
  execFileSync('npx', ['vite', 'build', '--mode', 'test'], { cwd: root, env, stdio: 'inherit' });
  const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', cwd: root, env });
  await new Promise((r) => setTimeout(r, 2500));
  let failed = false;
  try {
    for (const [suite, fresh] of [['auth', true], ['referral', true], ['admin', true], ['bookings-api', false], ['seo', false]]) {
      if (fresh) await stack.reset();
      console.log(`\n=== ${suite} ===`);
      try {
        execFileSync('node', [path.join(__dirname, `${suite}.cjs`)], { stdio: 'inherit', env });
      } catch {
        failed = true;
        console.error(`Suite ${suite} FAILED`);
      }
    }
  } finally {
    preview.kill();
  }
  process.exit(failed ? 1 : 0);
})();
