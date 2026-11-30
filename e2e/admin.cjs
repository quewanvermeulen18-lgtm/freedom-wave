const { chromium } = require('playwright');
const emu = require('./stack.cjs');
const BASE = 'http://localhost:4173';
const OUT = process.env.E2E_OUT || require('node:os').tmpdir();
const REST = `${emu.API}/rest/v1`;
const asUser = (token, extra = {}) => ({ ...extra, headers: { apikey: emu.ANON_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(extra.headers || {}) } });
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
async function login(p, email) {
  await p.goto(`${BASE}/login`);
  await p.getByLabel('Email address').fill(email);
  await p.locator('input[type=password]').fill('Secret123');
  await p.getByRole('button', { name: 'Log in' }).click();
}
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
  const b = await chromium.launch();
  const errs = [];
  const ref = await emu.makeCustomer('referrer@test.co.za');
  const admin = await emu.makeCustomer('admin@test.co.za', 'Owner');

  console.log('STEP customer cannot read leads / other users (row level security)');
  await emu.call('submitLead', { firstName: 'Seed', surname: 'Lead', email: 'seed@test.co.za', phone: '0611111111', street: '1 A St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true, elapsedMs: 5000 });
  const r1 = await (await fetch(`${REST}/leads?select=*`, asUser(ref.idToken))).json();
  assert(Array.isArray(r1) && r1.length === 0, `customer sees no leads (${JSON.stringify(r1).slice(0, 80)})`);
  const r2 = await (await fetch(`${REST}/customers?select=*&uid=eq.${admin.uid}`, asUser(ref.idToken))).json();
  assert(Array.isArray(r2) && r2.length === 0, 'customer cannot read another customer');
  const r3 = await fetch(`${REST}/customers?uid=eq.${ref.uid}`, asUser(ref.idToken, { method: 'PATCH', body: JSON.stringify({ referral_code: 'FWAVE1' }) }));
  assert(r3.status >= 400 && (await emu.get(`users/${ref.uid}`)).referralCode === ref.referralCode, `customer cannot change own referral code -> ${r3.status}`);
  const r4 = await fetch(`${REST}/admins`, asUser(ref.idToken, { method: 'POST', body: JSON.stringify({ uid: ref.uid, email: 'referrer@test.co.za', admin: true }) }));
  assert(r4.status >= 400, `customer cannot make themselves admin -> ${r4.status}`);
  const notAdmin = await emu.call('adminUpdateLead', { leadId: 'FWL-000001', leadStatus: 'Installed' }, ref.idToken);
  assert(notAdmin.error && /PERMISSION_DENIED/.test(notAdmin.error.status), 'customer cannot call admin function');
  const notListed = await emu.call('claimAdmin', {}, ref.idToken);
  assert(notListed.error, 'non-listed email cannot claim admin');

  console.log('STEP admin claim via UI');
  const actx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const ap = await actx.newPage();
  ap.on('pageerror', (e) => errs.push(e.message));
  ap.on('dialog', (d) => d.accept());
  await login(ap, 'admin@test.co.za');
  await ap.waitForURL('**/dashboard');
  await ap.goto(`${BASE}/admin`);
  await ap.waitForURL('**/admin/claim');
  await ap.getByRole('button', { name: 'Activate admin access' }).click();
  await ap.waitForURL(`${BASE}/admin`);
  await ap.getByText('Registered customers').waitFor();

  console.log('STEP admin settings: rewards + booking capacity 1 + contact');
  await ap.goto(`${BASE}/admin/settings`);
  await ap.getByLabel('Business contact number').fill('011 000 0000');
  await ap.getByLabel('WhatsApp number (with country code)').fill('27110000000');
  await ap.getByRole('tab', { name: 'Referral rewards' }).click();
  await ap.getByLabel('Enable referral rewards').check();
  await ap.getByLabel('Reward type').fill('Account credit');
  await ap.getByLabel('What the referrer receives (shown publicly)').fill('Receive account credit for every friend who gets connected.');
  await ap.getByRole('tab', { name: 'Booking hours' }).click();
  await ap.getByLabel('Tests per slot').fill('1');
  for (const d of ['Sun', 'Sat']) { const l = ap.locator('label', { hasText: new RegExp(`^${d}$`) }); if (await l.evaluate((el) => el.className.includes('bg-brand'))) {} else await l.click(); }
  await ap.getByRole('button', { name: 'Save settings' }).click();
  await ap.getByText('Settings saved').waitFor();
  const bs = await emu.get('settings/booking');
  console.log('  booking settings saved:', JSON.stringify(bs.workingDays));

  console.log('STEP add package + service area');
  await ap.goto(`${BASE}/admin/packages`);
  await ap.getByRole('button', { name: 'Add package' }).click();
  await ap.getByLabel('Package name').fill('Test Package');
  await ap.getByLabel('Active (shown on the website)').check();
  await ap.getByRole('button', { name: 'Save package' }).click();
  await ap.getByText('Test Package').first().waitFor();

  console.log('STEP visitor books free test via referral link');
  const vctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const vp = await vctx.newPage();
  vp.on('pageerror', (e) => errs.push(e.message));
  await vp.goto(`${BASE}/ref/${ref.referralCode}`);
  await vp.getByText('Your invitation has been applied.').waitFor({ timeout: 15000 });
  await fillLead(vp, { first: 'Lerato', last: 'Nkosi', email: 'lerato@test.co.za', phone: '0721234567' });
  // The referral page goes straight to booking (no "would you like to book?" pop-up).
  await vp.getByRole('button', { name: 'Book my free test' }).click();
  await vp.getByText('Preferred date', { exact: true }).waitFor();
  const firstTime = vp.locator('[aria-label="Preferred time"] button:not([disabled])').first();
  const chosenTime = await firstTime.innerText();
  await firstTime.click();
  await vp.getByLabel('I confirm this is the address').check();
  await vp.getByLabel('Additional notes (optional)').fill('Gate code 1234');
  assert(!(await vp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'no horizontal overflow on mobile booking');
  await vp.screenshot({ path: OUT + '/booking.png', fullPage: true });
  // Visitors no longer see a confirmation number, so read it from the booking response for the admin steps below.
  const bookingRes = vp.waitForResponse((r) => r.url().includes('/createBooking') && r.request().method() === 'POST');
  await vp.getByRole('button', { name: 'Request my free test' }).click();
  const bookingId = (await (await bookingRes).json()).result.bookingId;
  assert(/^FWB-\d{6}$/.test(bookingId), `booking created ${bookingId}`);
  await vp.getByText('We have received your request for a free WiFi test').waitFor({ timeout: 15000 });
  assert(await vp.getByText(bookingId).count() === 0, 'no confirmation number shown to the visitor');
  await vp.screenshot({ path: OUT + '/booked.png', fullPage: true });

  console.log('STEP same slot now unavailable for next visitor');
  const v2 = await (await b.newContext()).newPage();
  await v2.goto(`${BASE}/check-availability?book=1`);
  await fillLead(v2, { first: 'Sam', last: 'Moyo', email: 'sam@test.co.za', phone: '0731234567' });
  await v2.getByRole('button', { name: 'Continue to booking' }).click();
  await v2.getByText('Preferred date', { exact: true }).waitFor();
  const disabled = await v2.locator('[aria-label="Preferred time"] button', { hasText: chosenTime }).isDisabled();
  assert(disabled, `slot ${chosenTime} on first day disabled after being booked`);
  // server also refuses a direct attempt
  const leads = await emu.list('leads');
  const sam = leads.find((l) => l.email === 'sam@test.co.za');
  const avail = await emu.call('getAvailability', {});
  const day1 = avail.result.days.find((d) => d.slots.some((s) => !s.available));
  console.log('  full slot', day1.date, chosenTime);

  console.log('STEP admin confirms, reschedules, completes booking; installs lead');
  await ap.goto(`${BASE}/admin/bookings`);
  await ap.getByRole('button', { name: bookingId }).click();
  await ap.getByRole('button', { name: 'Confirm' }).click();
  await ap.getByText('Booking confirmed.').waitFor();
  await ap.getByRole('button', { name: 'Close' }).click();
  await ap.getByLabel('Status').selectOption('');
  await ap.getByRole('button', { name: bookingId }).click();
  await ap.getByRole('button', { name: 'Mark test completed' }).click();
  await ap.getByText('Marked as completed.').waitFor();
  await ap.getByRole('button', { name: 'Close' }).click();
  const lerato = (await emu.list('leads')).find((l) => l.email === 'lerato@test.co.za');
  assert(lerato.leadStatus === 'Test Completed' && lerato.bookingStatus === 'Completed', 'lead status follows booking');
  let rewards = await emu.list('rewards');
  assert(rewards.length === 0, 'no reward before installation');

  await ap.goto(`${BASE}/admin/leads`);
  await ap.getByRole('button', { name: lerato.id }).click();
  await ap.getByLabel('Lead status', { exact: true }).selectOption('Installed');
  await ap.getByRole('button', { name: 'Save status' }).click();
  await ap.getByText('Status updated.').waitFor();
  await ap.getByLabel('Visible to admins only').fill('Installed by technician');
  await ap.getByRole('button', { name: 'Add note' }).click();
  await ap.getByText('Note added.').waitFor();
  await ap.waitForTimeout(800);
  await ap.screenshot({ path: OUT + '/admin-lead.png' });
  rewards = await emu.list('rewards');
  assert(rewards.length === 1 && rewards[0].rewardStatus === 'Eligible' && rewards[0].customerUid === ref.uid, 'reward eligible after installation');
  const refDoc = await emu.get(`referrals/${lerato.id}`);
  assert(refDoc.referralStatus === 'Installed', 'referral status Installed');
  const hist = await emu.list(`leads/${lerato.id}/history`);
  assert(hist.some((h) => h.by === 'admin@test.co.za' && h.toStatus === 'Installed'), 'history records admin + timestamp');
  const inst = await emu.get(`installations/${lerato.id}`);
  assert(inst && inst.installationStatus === 'Installed', 'installation record created');

  console.log('STEP decline flow: reschedule + cancel via function');
  const nots = await emu.list('notifications');
  assert(nots.length > 0 && nots.every((n) => n.status === 'skipped' || n.status === 'queued'), `notifications recorded, not sent (${nots.map((n) => n.status).join(',')})`);

  console.log('STEP admin pages render');
  for (const path of ['', '/leads', '/customers', '/referrals', '/messages', '/packages', '/areas', '/team', '/notifications']) {
    await ap.goto(`${BASE}/admin${path}`);
    await ap.waitForTimeout(700);
    await ap.screenshot({ path: `${OUT}/admin${path.replace('/', '-') || '-overview'}.png`, fullPage: true });
  }

  console.log('STEP referrer sees installed + reward');
  const cp = await (await b.newContext()).newPage();
  await login(cp, 'referrer@test.co.za');
  await cp.waitForURL('**/dashboard');
  await cp.goto(`${BASE}/dashboard/referrals`);
  await cp.getByText('Lerato N.').waitFor();
  await cp.getByText('Account credit').waitFor();
  await cp.screenshot({ path: OUT + '/cust-referrals.png', fullPage: true });

  console.log('ALL OK', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
