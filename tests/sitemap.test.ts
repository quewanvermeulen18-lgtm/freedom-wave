import { describe, expect, it } from 'vitest';
import { buildSitemap } from '../api/sitemap';

describe('buildSitemap', () => {
  it('lists static pages and the given service areas', () => {
    const xml = buildSitemap('https://fw.example/', [{ slug: 'internet-in-florida', updated_at: '2026-11-01T10:00:00Z' }]);
    expect(xml).toContain('<loc>https://fw.example/home</loc>');
    expect(xml).toContain('<loc>https://fw.example/packages</loc>');
    expect(xml).toContain('<loc>https://fw.example/internet-in-florida</loc><lastmod>2026-11-01</lastmod>');
  });
  it('ignores unsafe slugs', () => {
    expect(buildSitemap('https://fw.example', [{ slug: '<script>' }])).not.toContain('script');
  });
});
