import { HttpsError, onCall } from 'firebase-functions/https';
import { REGION } from './config';
import { assertHuman, db, FieldValue, ipHash, rateLimit } from './util';
import { queueNotification } from './notifications';
import { cleanText, isValidEmail, normalizeEmail, normalizeSaPhone } from './shared/validation';

export const submitContactMessage = onCall({ region: REGION }, async (req) => {
  const d = (req.data ?? {}) as Record<string, unknown>;
  assertHuman(d);
  await rateLimit(`contact:${ipHash(req)}`, 5, 3600);
  const name = cleanText(d.name, 100);
  const email = normalizeEmail(cleanText(d.email, 254));
  const phoneRaw = cleanText(d.phone, 30);
  const message = typeof d.message === 'string' ? d.message.replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, 2000) : '';
  if (name.length < 2) throw new HttpsError('invalid-argument', 'Please enter your name.');
  if (!isValidEmail(email)) throw new HttpsError('invalid-argument', 'Please enter a valid email address.');
  if (phoneRaw && !normalizeSaPhone(phoneRaw)) throw new HttpsError('invalid-argument', 'Please enter a valid South African phone number.');
  if (message.length < 10) throw new HttpsError('invalid-argument', 'Please tell us a little more.');
  if (d.popiaConsent !== true) throw new HttpsError('invalid-argument', 'Please consent so we can respond to your message.');
  const ref = await db.collection('messages').add({
    name,
    email,
    phone: phoneRaw ? normalizeSaPhone(phoneRaw) : null,
    message,
    status: 'new',
    popiaConsentAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  });
  await queueNotification({ event: 'contact.message', audience: 'admin', refs: { messageId: ref.id }, summary: `New contact message from ${name}` });
  return { ok: true };
});
