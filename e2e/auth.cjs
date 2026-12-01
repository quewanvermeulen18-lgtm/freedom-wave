const { chromium } = require('playwright');
const stack = require('./stack.cjs');
const BASE = 'http://localhost:4173';
const OUT = process.env.E2E_OUT || require('node:os').tmpdir();
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok -', m); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const step = (s) => console.log('STEP', s);

  step('back button on login and sign-up');
  await p.goto(BASE + '/check-availability');
  await p.getByRole('link', { name: 'Customer login' }).click();
  await p.waitForURL('**/login');
  await p.getByRole('button', { name: 'Back' }).click();
  await p.waitForURL('**/check-availability');
  assert(true, 'back button returns to the previous page');
  await p.goto(BASE + '/register');
  await p.getByRole('button', { name: 'Back' }).click();
  await p.waitForURL(BASE + '/');
  assert(true, 'opened directly, back goes to the login page');
  await p.goto(BASE + '/about');
  await p.waitForURL(BASE + '/');
  assert(true, 'old website pages open the login page');
  await p.goto(BASE + '/');
  await p.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await p.getByRole('link', { name: 'Create an account' }).click();
  await p.waitForURL('**/register');
  assert(true, 'site opens on the login page, which links to create account');

  step('register validation');
  await p.goto(BASE + '/register');
  await p.getByRole('button', { name: 'Create account' }).click();
  console.log('errors shown:', await p.locator('.text-red-600').count());

  step('register');
  await p.getByLabel('First name').fill('Thandi');
  await p.getByLabel('Surname').fill('Mokoena');
  await p.getByLabel('Email address').fill('thandi2@test.co.za');
  await p.getByLabel('Phone number').fill('082 123 4567');
  await p.getByLabel('Street address').fill('12 Main Road');
  await p.getByLabel('Suburb').fill('Florida');
  await p.getByLabel('City / town').fill('Roodepoort');
  await p.getByLabel('Postal code').fill('1709');
  await p.locator('input[autocomplete=new-password]').first().fill('Secret123');
  assert((await p.locator('input[autocomplete=new-password]').count()) === 1, 'sign-up has a single password box');
  await p.getByRole('button', { name: 'Show password' }).click();
  assert((await p.locator('input[autocomplete=new-password]').getAttribute('type')) === 'text', 'show password reveals it');
  await p.getByRole('button', { name: 'Hide password' }).click();
  assert((await p.locator('input[autocomplete=new-password]').getAttribute('type')) === 'password', 'hide password masks it again');
  await p.locator('input[type=checkbox]').first().check();
  await p.getByRole('button', { name: 'Create account' }).click();
  await p.waitForURL('**/verify-email**', { timeout: 20000 });
  await p.getByText('thandi2@test.co.za').waitFor();
  await p.screenshot({ path: OUT + '/verify.png' });

  step('cannot log in before confirming');
  await p.goto(BASE + '/login');
  await p.getByLabel('Email address').fill('thandi2@test.co.za');
  await p.locator('input[type=password]').fill('Secret123');
  await p.getByRole('button', { name: 'Log in' }).click();
  await p.getByText('confirm your email address first').waitFor();

  step('confirm via the link in the email (local mail catcher)');
  const mail = await stack.latestEmail('thandi2@test.co.za');
  const link = (mail.Text || mail.HTML).match(/https?:\/\/[^\s"<>]+verify\?[^\s"<>]+/)[0].replace(/&amp;/g, '&');
  await p.goto(link);
  await p.waitForURL('**/dashboard**', { timeout: 15000 });
  await p.getByRole('heading', { name: 'Share your referral link' }).waitFor();
  assert((await p.getByText('Customer ID').count()) === 0, 'customer ID is not shown to the customer');
  await p.waitForTimeout(500);
  console.log('dashboard text:', (await p.locator('main').innerText()).slice(0, 300).replace(/\n/g, ' | '));
  await p.screenshot({ path: OUT + '/dash.png', fullPage: true });

  step('referral link page');
  await p.goto(BASE + '/dashboard/referral-link');
  await p.getByText('Your personal link').waitFor();
  console.log('wa href:', await p.locator('a', { hasText: 'WhatsApp' }).getAttribute('href'));
  await p.screenshot({ path: OUT + '/reflink.png', fullPage: true });

  step('profile update');
  await p.goto(BASE + '/dashboard/profile');
  await p.getByLabel('Suburb').fill('Witpoortjie');
  await p.getByRole('button', { name: 'Save changes' }).click();
  await p.getByText('Your profile has been updated.').waitFor({ timeout: 15000 });

  step('deletion request');
  await p.goto(BASE + '/dashboard/account');
  await p.getByLabel('I understand that my account').check();
  await p.getByRole('button', { name: 'Request account deletion' }).click();
  await p.getByText('deletion request has been received').waitFor({ timeout: 15000 });
  await p.getByRole('button', { name: 'Cancel deletion request' }).click();
  await p.getByText('has been cancelled').waitFor({ timeout: 15000 });

  step('logout + login');
  await p.getByRole('button', { name: 'Log out of this device' }).click();
  await p.waitForURL(BASE + '/');
  await p.goto(BASE + '/login');
  await p.getByLabel('Email address').fill('thandi2@test.co.za');
  await p.locator('input[type=password]').fill('wrongpass1');
  await p.getByRole('button', { name: 'Log in' }).click();
  await p.getByText('incorrect').waitFor();
  await p.locator('input[type=password]').fill('Secret123');
  await p.getByRole('button', { name: 'Log in' }).click();
  await p.waitForURL('**/dashboard');

  step('home page never enters the account silently');
  await p.goto(BASE + '/terms');
  await p.getByRole('link', { name: 'Home' }).first().click();
  await p.waitForURL(BASE + '/');
  await p.getByRole('heading', { name: "You're still signed in" }).waitFor();
  assert(p.url() === BASE + '/', 'Home from the terms page shows who is signed in instead of opening the account');
  await p.getByRole('link', { name: 'Continue to my account' }).click();
  await p.waitForURL('**/dashboard');

  step('idle session ends');
  await p.evaluate(() => localStorage.setItem('fw-last-active', String(Date.now() - 31 * 60 * 1000)));
  await p.goto(BASE + '/dashboard');
  await p.waitForURL('**/login');
  assert(true, 'a session idle for over 30 minutes must sign in again');
  await p.goto(BASE + '/');
  await p.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
  await p.getByLabel('Email address').fill('thandi2@test.co.za');
  await p.locator('input[type=password]').fill('Secret123');
  await p.getByRole('button', { name: 'Log in' }).click();
  await p.waitForURL('**/dashboard');

  step('password reset');
  await p.goto(BASE + '/reset-password');
  await p.getByLabel('Email address').fill('thandi2@test.co.za');
  await p.getByRole('button', { name: 'Send reset link' }).click();
  await p.getByText('reset link is on its way').waitFor();

  step('contact page is hidden; the message API still works');
  await p.goto(BASE + '/contact');
  await p.waitForURL(BASE + '/');
  const msg = await stack.call('submitContactMessage', { name: 'Sipho', email: 'sipho@test.co.za', message: 'Do you cover Florida Park?', popiaConsent: true, elapsedMs: 5000 });
  assert(msg.result && !msg.error, 'contact message saved through the API');

  step('guard: logged out user to /dashboard');
  const p2 = await b.newPage();
  await p2.goto(BASE + '/dashboard');
  await p2.waitForURL('**/login');
  console.log('ALL OK. errors:', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
