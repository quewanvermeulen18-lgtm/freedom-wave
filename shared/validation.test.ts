import { describe, expect, it } from 'vitest';
import { normalizeSaPhone, validateLead, validateRegistration } from './validation';
import { formatCustomerId, formatReferralCode, REFERRAL_CODE_PATTERN, slugify } from './domain';

describe('normalizeSaPhone', () => {
  it.each([
    ['0821234567', '+27821234567'],
    ['082 123 4567', '+27821234567'],
    ['+27 82 123 4567', '+27821234567'],
    ['27821234567', '+27821234567'],
    ['011 555 1234', '+27115551234'],
  ])('%s -> %s', (raw, expected) => expect(normalizeSaPhone(raw)).toBe(expected));
  it.each(['12345', '082123456', '+44 20 7946 0958', '0021234567', ''])('rejects %s', (raw) =>
    expect(normalizeSaPhone(raw)).toBeNull(),
  );
});

describe('ids', () => {
  it('formats customer id and referral code', () => {
    expect(formatCustomerId(1024)).toBe('FW-0001024');
    expect(formatReferralCode(1024)).toBe('FWAVE1024');
    expect(REFERRAL_CODE_PATTERN.test('FWAVE1024')).toBe(true);
    expect(REFERRAL_CODE_PATTERN.test('fwave1024')).toBe(false);
    expect(REFERRAL_CODE_PATTERN.test("FWAVE1'; drop")).toBe(false);
  });
  it('slugifies', () => expect(slugify('Witpoortjie / Roodepoort')).toBe('witpoortjie-roodepoort'));
});

const good = {
  firstName: 'Thandi',
  surname: 'van der Merwe',
  email: 'thandi@example.co.za',
  phone: '082 123 4567',
  street: '12 Main Road',
  suburb: 'Florida',
  city: 'Roodepoort',
  postalCode: '1709',
  popiaConsent: true,
  marketingConsent: false,
};

describe('validateLead', () => {
  it('accepts a valid lead', () => expect(validateLead(good)).toEqual({}));
  it('requires POPIA consent but not marketing consent', () => {
    expect(validateLead({ ...good, popiaConsent: false }).popiaConsent).toBeDefined();
    expect(validateLead({ ...good, marketingConsent: false })).toEqual({});
  });
  it('flags bad fields', () => {
    const e = validateLead({ ...good, email: 'nope', phone: '123', postalCode: '12', firstName: '' });
    expect(Object.keys(e).sort()).toEqual(['email', 'firstName', 'phone', 'postalCode']);
  });
  it('rejects malformed referral codes', () =>
    expect(validateLead({ ...good, referralCode: '../admin' }).referralCode).toBeDefined());
});

describe('validateRegistration', () => {
  it('enforces password strength', () => {
    expect(validateRegistration({ ...good, password: 'short' }).password).toBeDefined();
    expect(validateRegistration({ ...good, password: 'longenough1' }).password).toBeUndefined();
  });
});
