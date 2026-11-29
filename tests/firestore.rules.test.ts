/**
 * Firestore security rules tests. Run with: npm run test:rules (starts the Firestore emulator automatically).
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where, deleteDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

const alice = () => env.authenticatedContext('alice', { email: 'alice@x.co', email_verified: true }).firestore();
const bob = () => env.authenticatedContext('bob', { email: 'bob@x.co', email_verified: true }).firestore();
const admin = () => env.authenticatedContext('boss', { email: 'boss@x.co', email_verified: true, admin: true }).firestore();
const unverifiedAdmin = () => env.authenticatedContext('boss2', { email: 'b2@x.co', email_verified: false, admin: true }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-freedom-wave-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx: { firestore: () => ReturnType<typeof anon> }) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { customerId: 'FW-0001001', referralCode: 'FWAVE1001', firstName: 'Alice', accountStatus: 'active' });
    await setDoc(doc(db, 'users/bob'), { customerId: 'FW-0001002', referralCode: 'FWAVE1002', firstName: 'Bob', accountStatus: 'active' });
    await setDoc(doc(db, 'referralCodes/FWAVE1001'), { uid: 'alice', active: true });
    await setDoc(doc(db, 'leads/FWL-000001'), { firstName: 'Lead', email: 'l@x.co', referredByUid: 'alice' });
    await setDoc(doc(db, 'referrals/FWL-000001'), { referringUid: 'alice', referredName: 'Lead L.' });
    await setDoc(doc(db, 'referrals/FWL-000002'), { referringUid: 'bob', referredName: 'Other O.' });
    await setDoc(doc(db, 'rewards/FWL-000001'), { customerUid: 'alice', rewardStatus: 'Eligible' });
    await setDoc(doc(db, 'bookings/FWB-000001'), { leadId: 'FWL-000001' });
    await setDoc(doc(db, 'settings/public'), { businessName: 'Freedom Wave' });
    await setDoc(doc(db, 'settings/private'), { secret: 'x' });
    await setDoc(doc(db, 'packages/p1'), { packageName: 'A', active: true, monthlyPrice: 1 });
    await setDoc(doc(db, 'packages/p2'), { packageName: 'B', active: false, monthlyPrice: 1 });
    await setDoc(doc(db, 'serviceAreas/a1'), { suburb: 'X', slug: 'internet-in-x', published: true });
    await setDoc(doc(db, 'serviceAreas/a2'), { suburb: 'Y', slug: 'internet-in-y', published: false });
    await setDoc(doc(db, 'messages/m1'), { name: 'n', status: 'new' });
  });
});

describe('customers', () => {
  it('can read only their own profile', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
    await assertFails(getDoc(doc(alice(), 'users/bob')));
    await assertFails(getDoc(doc(anon(), 'users/alice')));
  });
  it('can never write their profile (no changing customer ID or referral code)', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { referralCode: 'FWAVE1' }));
    await assertFails(setDoc(doc(alice(), 'users/alice'), { customerId: 'FW-1' }));
  });
  it('can list only their own referrals and rewards', async () => {
    await assertSucceeds(getDocs(query(collection(alice(), 'referrals'), where('referringUid', '==', 'alice'))));
    await assertFails(getDocs(query(collection(alice(), 'referrals'), where('referringUid', '==', 'bob'))));
    await assertFails(getDocs(collection(alice(), 'referrals')));
    await assertSucceeds(getDocs(query(collection(alice(), 'rewards'), where('customerUid', '==', 'alice'))));
    await assertFails(getDoc(doc(bob(), 'rewards/FWL-000001')));
    await assertFails(setDoc(doc(alice(), 'rewards/x'), { customerUid: 'alice', rewardStatus: 'Paid' }));
  });
  it('cannot read leads, bookings, referral code owners or private settings', async () => {
    await assertFails(getDoc(doc(alice(), 'leads/FWL-000001')));
    await assertFails(getDocs(collection(alice(), 'leads')));
    await assertFails(getDoc(doc(alice(), 'bookings/FWB-000001')));
    await assertFails(getDoc(doc(anon(), 'referralCodes/FWAVE1001')));
    await assertFails(getDoc(doc(alice(), 'settings/private')));
    await assertFails(setDoc(doc(anon(), 'leads/FWL-9'), { firstName: 'x' }));
  });
});

describe('public data', () => {
  it('anyone can read public settings, active packages and published areas only', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'settings/public')));
    await assertSucceeds(getDocs(query(collection(anon(), 'packages'), where('active', '==', true))));
    await assertFails(getDocs(collection(anon(), 'packages')));
    await assertFails(getDoc(doc(anon(), 'packages/p2')));
    await assertSucceeds(getDocs(query(collection(anon(), 'serviceAreas'), where('published', '==', true))));
    await assertFails(getDoc(doc(anon(), 'serviceAreas/a2')));
  });
  it('customers cannot change site content', async () => {
    await assertFails(setDoc(doc(alice(), 'settings/public'), { businessName: 'Hacked' }));
    await assertFails(setDoc(doc(alice(), 'packages/p3'), { packageName: 'Free', active: true, monthlyPrice: 0 }));
  });
});

describe('admins', () => {
  it('can read operational data and edit configuration', async () => {
    await assertSucceeds(getDocs(collection(admin(), 'leads')));
    await assertSucceeds(getDoc(doc(admin(), 'users/bob')));
    await assertSucceeds(setDoc(doc(admin(), 'settings/public'), { businessName: 'Freedom Wave' }));
    await assertSucceeds(setDoc(doc(admin(), 'packages/p3'), { packageName: 'C', active: true, monthlyPrice: null }));
    await assertSucceeds(setDoc(doc(admin(), 'serviceAreas/a3'), { suburb: 'Z', slug: 'internet-in-z', published: false }));
    await assertSucceeds(deleteDoc(doc(admin(), 'packages/p2')));
  });
  it('still cannot bypass Cloud Functions for leads or profiles', async () => {
    await assertFails(updateDoc(doc(admin(), 'leads/FWL-000001'), { leadStatus: 'Installed' }));
    await assertFails(updateDoc(doc(admin(), 'users/alice'), { referralCode: 'X' }));
  });
  it('validates admin-written data', async () => {
    await assertFails(setDoc(doc(admin(), 'serviceAreas/bad'), { suburb: 'Z', slug: '../admin', published: true }));
    await assertFails(setDoc(doc(admin(), 'packages/bad'), { packageName: '', active: true, monthlyPrice: 1 }));
  });
  it('may only change the status fields of contact messages', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'messages/m1'), { status: 'handled' }));
    await assertFails(updateDoc(doc(admin(), 'messages/m1'), { name: 'changed' }));
  });
  it('requires a verified email', async () => {
    await assertFails(getDocs(collection(unverifiedAdmin(), 'leads')));
  });
});
