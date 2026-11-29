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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), tailwindcss(), seoPlugin(env)],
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
