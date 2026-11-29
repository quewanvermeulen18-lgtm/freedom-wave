/**
 * End-to-end test runner. Use: npm run test:e2e
 * (builds the site against the Firebase emulators, starts them, serves the site and runs every suite).
 */
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');

const reset = async () => {
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-freedom-wave/databases/(default)/documents', { method: 'DELETE' });
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-freedom-wave/accounts', { method: 'DELETE' });
};

(async () => {
  const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', cwd: path.join(__dirname, '..') });
  await new Promise((r) => setTimeout(r, 2500));
  let failed = false;
  try {
    for (const [suite, fresh] of [['auth', true], ['referral', true], ['admin', true], ['bookings-api', false], ['seo', false]]) {
      if (fresh) await reset();
      console.log(`\n=== ${suite} ===`);
      try {
        execFileSync('node', [path.join(__dirname, `${suite}.cjs`)], { stdio: 'inherit' });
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
