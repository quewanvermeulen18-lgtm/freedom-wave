const { chromium } = require('playwright');
const BASE = 'http://localhost:4173';
const stack = require('./stack.cjs');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
// The site opens on the login page. Only the enquiry form, referral links and legal pages are public.
(async () => {
  const area = { suburb: 'Florida', city: 'Roodepoort', coverageStatus: 'available', availableServices: ['Home internet'], seoTitle: '', seoDescription: '', localInfo: 'Test local information paragraph about connectivity in Florida, Roodepoort. '.repeat(2), faqs: [] };
  await stack.putArea({ ...area, slug: 'internet-in-florida', published: true });
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(`${BASE}/`);
  await p.getByRole('heading', { name: 'Sign in', exact: true }).waitFor({ timeout: 15000 });
  assert((await p.locator('meta[name=robots]').getAttribute('content'))?.includes('noindex'), 'login page is not indexed');
  for (const path of ['/home', '/packages', '/coverage', '/internet-in-florida']) {
    await p.goto(BASE + path);
    await p.waitForURL(BASE + '/');
    assert(true, `${path} opens the login page`);
  }
  // The sitemap function that Vercel runs at /sitemap.xml
  process.env.VITE_SITE_URL = BASE;
  const { GET } = await import('../api/sitemap.ts');
  const xml = await (await GET()).text();
  assert(xml.includes('/check-availability') && !xml.includes('/packages') && !xml.includes('florida'), 'sitemap lists only the public pages');
  for (const path of ['/check-availability', '/privacy-policy', '/terms']) {
    await p.goto(BASE + path);
    await p.waitForTimeout(300);
    const h1 = await p.locator('h1').count();
    const canon = await p.locator('link[rel=canonical]').count();
    const titles = await p.locator('title').count();
    assert(h1 === 1 && canon === 1 && titles === 1, `${path}: one h1, one canonical, one title`);
  }
  console.log('ALL OK');
  await b.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
