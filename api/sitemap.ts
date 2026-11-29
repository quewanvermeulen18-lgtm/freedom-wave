/**
 * Vercel serverless function: the XML sitemap at /sitemap.xml (see the rewrite in vercel.json).
 * Reads only PUBLISHED service areas through the public API, which Row Level Security already limits.
 */
/** Pages included in the XML sitemap (published service-area pages are added from the database). */
const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  // The site opens on the login page; only the enquiry form and legal pages are public.
  { path: '/check-availability', priority: '0.9', changefreq: 'monthly' },
  { path: '/privacy-policy', priority: '0.2', changefreq: 'yearly' },
  { path: '/terms', priority: '0.2', changefreq: 'yearly' },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Builds the sitemap XML. Only PUBLISHED service areas may be passed in. */
export function buildSitemap(siteUrl: string, areas: { slug: string; updated_at?: string | null }[]): string {
  const base = siteUrl.replace(/\/$/, '');
  const urls = [
    ...STATIC_PAGES.map((p) => ({ loc: p.path === '/' ? `${base}/` : `${base}${p.path}`, lastmod: '', changefreq: p.changefreq, priority: p.priority })),
    ...areas
      .filter((a) => /^[a-z0-9-]+$/.test(a.slug))
      .map((a) => ({ loc: `${base}/${a.slug}`, lastmod: a.updated_at ? a.updated_at.slice(0, 10) : '', changefreq: 'monthly', priority: '0.8' })),
  ];
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`)
      .join('\n') +
    '\n</urlset>\n'
  );
}


export async function GET(): Promise<Response> {
  const site = (process.env.VITE_SITE_URL || 'https://example.com').replace(/\/$/, '');
  // Area pages are switched off while the public website is hidden, so none are listed.
  return new Response(buildSitemap(site, []), {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' },
  });
}
