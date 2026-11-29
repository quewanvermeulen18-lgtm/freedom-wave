const { chromium } = require('playwright');
const BASE = 'http://localhost:4173';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-freedom-wave/databases/(default)/documents';
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
const sv = (v) => (typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(sv) } } : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sv(x)])) } } : { stringValue: String(v) });
async function put(path, obj) {
  await fetch(`${FS}/${path}`, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, sv(v)])) }) });
}
(async () => {
  const area = { suburb: 'Florida', city: 'Roodepoort', coverageStatus: 'available', availableServices: ['Home internet'], seoTitle: '', seoDescription: '', localInfo: 'Test local information paragraph about connectivity in Florida, Roodepoort. '.repeat(2), faqs: [] };
  await put('serviceAreas/a1', { ...area, slug: 'internet-in-florida', published: true });
  await put('serviceAreas/a2', { ...area, suburb: 'Hidden', slug: 'internet-in-hidden', published: false });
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
  const xml = await (await fetch('http://127.0.0.1:5001/demo-freedom-wave/africa-south1/sitemap')).text();
  assert(xml.includes('/internet-in-florida') && !xml.includes('hidden') && xml.includes('/packages'), 'sitemap lists published areas only');
  await p.goto(`${BASE}/`);
  for (const path of ['/', '/about', '/packages', '/coverage', '/free-wifi-test', '/referral-programme', '/contact']) {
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
