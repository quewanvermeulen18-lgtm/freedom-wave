const { chromium } = require('playwright');
const emu = require('./stack.cjs');
const BASE = 'http://localhost:4173';
const OUT = process.env.E2E_OUT || require('node:os').tmpdir();
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
async function fillLead(p, o) {
  await p.getByLabel('First name').fill(o.first);
  await p.getByLabel('Surname').fill(o.last);
  await p.getByLabel('Email address').fill(o.email);
  await p.getByLabel('Phone number').fill(o.phone);
  await p.getByLabel('Street address').fill('5 Oak Avenue');
  await p.getByLabel('Suburb').fill('Florida');
  await p.getByLabel('City / town').fill('Roodepoort');
  await p.getByLabel('Postal code').fill('1709');
  await p.getByLabel(/I consent to/).check();
  await p.waitForTimeout(2600);
}
(async () => {
  const ref = await emu.makeCustomer('referrer@test.co.za');
  console.log('referrer', ref.customerId, ref.referralCode);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));

  console.log('STEP referral link -> navigate away -> submit on check-availability');
  await p.goto(`${BASE}/ref/${ref.referralCode}`);
  await p.getByText('Your invitation has been applied.').waitFor({ timeout: 15000 });
  await p.screenshot({ path: OUT + '/ref-landing.png', fullPage: true });
  await p.goto(`${BASE}/about`);
  await p.goto(`${BASE}/packages`);
  await p.goto(`${BASE}/check-availability`);
  await fillLead(p, { first: 'Bongani', last: 'Dlamini', email: 'bongani@test.co.za', phone: '0831234567' });
  await p.getByRole('button', { name: 'Check availability' }).click();
  await p.getByText("You're One Step Closer to Better Internet!").waitFor({ timeout: 15000 });
  await p.screenshot({ path: OUT + '/prompt.png' });
  await p.getByRole('button', { name: 'NOT RIGHT NOW' }).click();
  await p.getByText('No problem!').waitFor();
  await p.waitForTimeout(1500);
  let leads = await emu.list('leads');
  let lead = leads.find((l) => l.email === 'bongani@test.co.za');
  assert(lead && lead.referralCode === ref.referralCode && lead.referredByCustomerId === ref.customerId, 'lead attributed to referrer after navigating pages');
  assert(lead.leadStatus === 'Interested - No Booking Yet', 'Not right now sets status');
  const r1 = await emu.get(`referrals/${lead.id}`);
  assert(r1 && r1.referredName === 'Bongani D.' && r1.referringUid === ref.uid, 'referral record created with first name + initial only');
  assert(!('email' in r1) && !('phone' in r1), 'referral record has no contact details');
  const visits = (await emu.get(`users/${ref.uid}`)).linkVisits;
  assert(visits === 1, `referral link visit counted (${visits})`);

  console.log('STEP sharing is tracked and shown to the admin as activity');
  assert((await emu.call('trackShare', { channel: 'whatsapp' }, ref.idToken)).result, 'WhatsApp share recorded');
  assert((await emu.call('trackShare', { channel: 'copy' }, ref.idToken)).result, 'copy recorded');
  assert((await emu.call('trackShare', { channel: 'facebook' }, ref.idToken)).error, 'unknown share option rejected');
  assert((await emu.get(`users/${ref.uid}`)).shareCount === 2, 'share count is 2');
  const types = (await emu.listActivity(ref.uid)).map((a) => a.type);
  assert(['registered', 'link_opened', 'referral_received', 'link_shared'].every((t) => types.includes(t)), `activity recorded: ${types.join(', ')}`);

  console.log('STEP duplicate submission (same email+phone, different referral code) keeps original attribution');
  const other = await emu.makeCustomer('other@test.co.za', 'Other');
  const r = await emu.call('submitLead', { firstName: 'Bongani', surname: 'Dlamini', email: 'BONGANI@test.co.za', phone: '+27 83 123 4567', street: '5 Oak Avenue', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, referralCode: other.referralCode, elapsedMs: 5000 });
  assert(r.result && r.result.duplicate === true && r.result.leadId === lead.id, 'duplicate detected and mapped to original lead');
  lead = await emu.get(`leads/${lead.id}`);
  assert(lead.referralCode === ref.referralCode, 'referral ownership unchanged');
  assert((await emu.list('referrals')).length === 1, 'no duplicate referral records');

  console.log('STEP self-referral blocked');
  const self = await emu.call('submitLead', { firstName: 'Thandi', surname: 'Mokoena', email: 'referrer@test.co.za', phone: '0829998888', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, referralCode: ref.referralCode, elapsedMs: 5000 });
  const selfLead = await emu.get(`leads/${self.result.leadId}`);
  assert(selfLead.referralCode === null && selfLead.referralNote === 'Self-referral blocked', 'self-referral not attributed');

  console.log('STEP manipulated / unknown code ignored');
  const fake = await emu.call('submitLead', { firstName: 'Zanele', surname: 'K', email: 'zanele@test.co.za', phone: '0841110000', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, referralCode: 'FWAVE999999', elapsedMs: 5000 });
  const fakeLead = await emu.get(`leads/${fake.result.leadId}`);
  assert(fakeLead.referralCode === null && /Invalid/.test(fakeLead.referralNote), 'unknown code ignored');
  const inj = await emu.call('submitLead', { firstName: 'Zanele', surname: 'K', email: 'z2@test.co.za', phone: '0841110001', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, referralCode: '../users/x', elapsedMs: 5000 });
  assert(inj.result && !inj.result.referred, 'malformed code ignored, lead still saved');

  console.log('STEP bot checks');
  const bot = await emu.call('submitLead', { firstName: 'Bot', surname: 'B', email: 'b@test.co.za', phone: '0841110002', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, hp: 'http://spam', elapsedMs: 5000 });
  assert(bot.error, 'honeypot rejected');
  const fast = await emu.call('submitLead', { firstName: 'Bot', surname: 'B', email: 'b2@test.co.za', phone: '0841110003', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, elapsedMs: 300 });
  assert(fast.error, 'too-fast submission rejected');
  const noConsent = await emu.call('submitLead', { firstName: 'A', surname: 'B', email: 'c@test.co.za', phone: '0841110004', street: '9 X St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: false, elapsedMs: 5000 });
  assert(noConsent.error, 'POPIA consent required server-side');

  console.log('STEP invalid link page');
  await p.goto(`${BASE}/ref/FWAVE4242`);
  await p.getByText('This referral link is not valid').waitFor({ timeout: 15000 });

  console.log('STEP referrer sees referral in dashboard');
  const p2 = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p2.goto(`${BASE}/login`);
  await p2.getByLabel('Email address').fill('referrer@test.co.za');
  await p2.locator('input[type=password]').fill('Secret123');
  await p2.getByRole('button', { name: 'Log in' }).click();
  await p2.waitForURL('**/dashboard');
  await p2.goto(`${BASE}/dashboard/referrals`);
  await p2.getByText('Bongani D.').waitFor({ timeout: 15000 });
  await p2.screenshot({ path: OUT + '/my-referrals.png' });
  const body = await p2.locator('main').innerText();
  assert(!body.includes('bongani@test.co.za') && !body.includes('083'), 'no private info of referred person shown');

  console.log('ALL OK', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
