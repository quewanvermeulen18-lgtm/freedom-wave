// Copies the shared domain code (validation, statuses, settings, booking slots) into supabase/functions/_shared
// so the `api` Edge Function uses exactly the same rules as the website.
// Deno needs explicit ".ts" extensions on relative imports, so those are added while copying.
// Run with --check (CI) to fail when the copy is out of date instead of rewriting it.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'shared');
const dest = join(root, 'supabase', 'functions', '_shared');
const check = process.argv.includes('--check');
const header = '// GENERATED from /shared by scripts/sync-shared.mjs. Do not edit here; edit /shared and run `npm run sync:shared`.\n';

mkdirSync(dest, { recursive: true });
let stale = [];
for (const file of readdirSync(src).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))) {
  const body = readFileSync(join(src, file), 'utf8').replace(/(from\s+['"]\.\/[\w-]+)(['"])/g, '$1.ts$2');
  const out = header + body;
  const target = join(dest, file);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (current === out) continue;
  if (check) stale.push(file);
  else writeFileSync(target, out);
}
if (check && stale.length) {
  console.error(`supabase/functions/_shared is out of date (${stale.join(', ')}). Run: npm run sync:shared`);
  process.exit(1);
}
console.log(check ? 'shared code is in sync' : 'shared/ copied to supabase/functions/_shared');
