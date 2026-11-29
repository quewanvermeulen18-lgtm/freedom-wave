// Copies the shared domain code into functions/src/shared so Cloud Functions can import it.
// (Firebase only uploads the functions/ folder when deploying, so it cannot import from ../shared directly.)
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'functions', 'src', 'shared');
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(join(root, 'shared'), dest, { recursive: true, filter: (src) => !src.endsWith('.test.ts') });
console.log('shared/ copied to functions/src/shared');
