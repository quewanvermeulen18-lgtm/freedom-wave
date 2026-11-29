import { onRequest } from 'firebase-functions/https';
import { REGION, SITE_URL } from './config';
import { db } from './util';

const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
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

/** XML sitemap served at /sitemap.xml (Firebase Hosting rewrite). Includes only PUBLISHED service areas. */
export const sitemap = onRequest({ region: REGION, cors: false }, async (_req, res) => {
  const base = SITE_URL.value().replace(/\/$/, '');
  const areas = await db.collection('serviceAreas').where('published', '==', true).get();
  const urls = [
    ...STATIC_PAGES.map((p) => ({ loc: `${base}${p.path === '/' ? '' : p.path}` || base, lastmod: '', ...p })),
    ...areas.docs.map((d) => {
      const a = d.data();
      const updated = a.updatedAt?.toDate?.() as Date | undefined;
      return { loc: `${base}/${a.slug}`, lastmod: updated ? updated.toISOString().slice(0, 10) : '', changefreq: 'monthly', priority: '0.8' };
    }),
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map((u) => `  <url><loc>${esc(u.loc || base + '/')}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`)
      .join('\n') +
    '\n</urlset>\n';
  res.set('Content-Type', 'application/xml; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.status(200).send(xml);
});
