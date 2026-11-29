/**
 * Vercel serverless function: the XML sitemap at /sitemap.xml (see the rewrite in vercel.json).
 * Reads only PUBLISHED service areas through the public API, which Row Level Security already limits.
 */
/** Pages included in the XML sitemap (published service-area pages are added from the database). */
const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: '/home', priority: '1.0', changefreq: 'weekly' },
  { path: '/packages', priority: '0.9', changefreq: 'weekly' },
  { path: '/coverage', priority: '0.9', changefreq: 'weekly' },
  { path: '/check-availability', priority: '0.9', changefreq: 'monthly' },
  { path: '/free-wifi-test', priority: '0.8', changefreq: 'monthly' },
  { path: '/referral-programme', priority: '0.6', changefreq: 'monthly' },
  { path: '/about', priority: '0.6', changefreq: 'monthly' },
  { path: '/contact', priority: '0.6', changefreq: 'monthly' },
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
  const env = process.env;
  const site = (env.VITE_SITE_URL || 'https://example.com').replace(/\/$/, '');
  const url = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim();
  let areas: { slug: string; updated_at?: string | null }[] = [];
  if (url && key) {
    const headers: Record<string, string> = { apikey: key };
    if (key.split('.').length === 3) headers.authorization = `Bearer ${key}`; // legacy anon JWT key
    const res = await fetch(`${url}/rest/v1/service_areas?select=slug,updated_at&published=eq.true&order=city,suburb`, { headers });
    if (res.ok) areas = (await res.json()) as typeof areas;
  }
  return new Response(buildSitemap(site, areas), {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' },
  });
}
