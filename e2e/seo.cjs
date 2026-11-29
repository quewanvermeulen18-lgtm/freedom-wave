const { chromium } = require('playwright');
const BASE = 'http://localhost:4173';
const stack = require('./stack.cjs');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
(async () => {
  const area = { suburb: 'Florida', city: 'Roodepoort', coverageStatus: 'available', availableServices: ['Home internet'], seoTitle: '', seoDescription: '', localInfo: 'Test local information paragraph about connectivity in Florida, Roodepoort. '.repeat(2), faqs: [] };
  await stack.putArea({ ...area, slug: 'internet-in-florida', published: true });
  await stack.putArea({ ...area, suburb: 'Hidden', slug: 'internet-in-hidden', published: false });
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(`${BASE}/internet-in-florida`);
  await p.getByRole('heading', { level: 1, name: 'Internet in Florida' }).waitFor({ timeout: 15000 });
  assert((await p.title()) === 'Internet in Florida, Roodepoort | Freedom Wave', 'unique title: ' + (await p.title()));
  assert((await p.locator('meta[name=description]').getAttribute('content')).includes('Florida'), 'unique meta description');
  assert((await p.locator('link[rel=canonical]').getAttribute('href')).endsWith('/internet-in-florida'), 'canonical URL');
  const ld = await p.locator('script[type="application/ld+json"]').allInnerTexts();
  assert(ld.some((t) => t.includes('"LocalBusiness"')) && ld.some((t) => t.includes('"Service"')) && ld.some((t) => t.includes('BreadcrumbList')) && ld.some((t) => t.includes('FAQPage')), 'LocalBusiness, Service, Breadcrumb, FAQ structured data');
  await p.goto(`${BASE}/coverage`);
  await p.getByRole('link', { name: /Florida/ }).first().waitFor();
  assert((await p.getByText('Hidden').count()) === 0, 'unpublished area not listed');
  await p.goto(`${BASE}/internet-in-hidden`);
  await p.getByText('This page has lost its signal').waitFor({ timeout: 15000 });
  assert(true, 'unpublished area page is 404');
  await p.goto(`${BASE}/internet-in-nowhere`);
  await p.getByText('This page has lost its signal').waitFor({ timeout: 15000 });
  // The sitemap function that Vercel runs at /sitemap.xml
  process.env.VITE_SITE_URL = BASE;
  const { GET } = await import('../api/sitemap.ts');
  const xml = await (await GET()).text();
  assert(xml.includes('/internet-in-florida') && !xml.includes('hidden') && xml.includes('/packages'), 'sitemap lists published areas only');
  await p.goto(`${BASE}/`);
  for (const path of ['/home', '/about', '/packages', '/coverage', '/free-wifi-test', '/referral-programme', '/contact']) {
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
