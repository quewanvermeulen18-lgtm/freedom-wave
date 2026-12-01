import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Build-time SEO helpers:
 * - writes robots.txt with the absolute sitemap URL for VITE_SITE_URL
 * - injects the Google Search Console verification meta tag (VITE_GOOGLE_SITE_VERIFICATION) into index.html,
 *   so Google can verify without running JavaScript
 * - sets the canonical/og:url of the static HTML shell
 */
function seoPlugin(env: Record<string, string>): Plugin {
  const site = (env.VITE_SITE_URL || 'https://example.com').replace(/\/$/, '');
  let outDir = 'dist';
  return {
    name: 'freedom-wave-seo',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    transformIndexHtml(html) {
      const tags = [];
      if (env.VITE_GOOGLE_SITE_VERIFICATION) {
        tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: env.VITE_GOOGLE_SITE_VERIFICATION }, injectTo: 'head' as const });
      }
      return { html, tags };
    },
    closeBundle() {
      writeFileSync(
        resolve(outDir, 'robots.txt'),
        ['User-agent: *', 'Allow: /', 'Disallow: /dashboard', 'Disallow: /admin', 'Disallow: /login', 'Disallow: /register', 'Disallow: /reset-password', 'Disallow: /update-password', 'Disallow: /verify-email', 'Disallow: /ref/', '', `Sitemap: ${site}/sitemap.xml`, ''].join('\n'),
      );
    },
  };
}

/**
 * The website needs the Supabase Project URL and the PUBLIC publishable/anon key. They are normally set as
 * VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY, but the Supabase integration on Vercel names them differently
 * (SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, ...). Accept those public names too.
 * Only public values are read here: the service_role / secret keys are never put into the website.
 */
const PUBLIC_FALLBACKS: Record<string, string[]> = {
  VITE_SUPABASE_URL: ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL'],
  VITE_SUPABASE_PUBLISHABLE_KEY: [
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY',
  ],
};

export function resolvePublicEnv(all: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, fallbacks] of Object.entries(PUBLIC_FALLBACKS)) {
    const value = [name, ...fallbacks].map((n) => (all[n] ?? '').trim()).find(Boolean);
    // People often paste the API address (".../rest/v1/") instead of the Project URL; keep only the base address.
    if (value) out[name] = name === 'VITE_SUPABASE_URL' ? value.replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/$/, '') : value;
  }
  return out;
}

/**
 * Stops the build if the key meant for the browser is actually a secret key (service_role or sb_secret_...).
 * A secret key in the website would let anyone bypass every database rule, so it must never be published.
 */
export function assertPublicKey(key: string | undefined): void {
  if (!key) return;
  if (key.startsWith('sb_secret_')) throw new Error('The Supabase key given to the website is a SECRET key. Use the publishable (or anon) key instead.');
  const parts = key.split('.');
  if (parts.length === 3) {
    let role = '';
    try {
      role = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')).role ?? '';
    } catch {
      /* not a JWT */
    }
    if (role && role !== 'anon') throw new Error(`The Supabase key given to the website has the "${role}" role. Use the anon (or publishable) key instead.`);
  }
}

export default defineConfig(({ mode }) => {
  const all = loadEnv(mode, process.cwd(), '');
  const publicEnv = resolvePublicEnv(all);
  assertPublicKey(publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY);
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...publicEnv };
  return {
    plugins: [react(), tailwindcss(), seoPlugin(env)],
    define: Object.fromEntries(Object.entries(publicEnv).map(([k, v]) => [`import.meta.env.${k}`, JSON.stringify(v)])),
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/@supabase')) return 'supabase';
            if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) return 'charts';
            return undefined;
          },
        },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'shared/**/*.test.ts', 'tests/**/*.test.ts'],
      exclude: ['tests/**/*.rls.test.ts', 'node_modules/**'],
    },
  };
});
