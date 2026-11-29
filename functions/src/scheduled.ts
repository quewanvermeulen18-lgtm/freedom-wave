import { onSchedule } from 'firebase-functions/scheduler';
import { onDocumentCreated } from 'firebase-functions/firestore';
import { logger } from 'firebase-functions';
import { REGION } from './config';
import { db, FieldValue, Timestamp } from './util';
import { getSiteSettings } from './settings';
import { deleteLeadCompletely } from './admin';
import { providers, type NotificationRecord } from './notifications';

/**
 * Sends each queued notification through every configured provider. If none is configured,
 * the record is marked "skipped" so admins can see that nothing was actually sent.
 */
export const dispatchNotification = onDocumentCreated({ document: 'notifications/{id}', region: REGION }, async (event) => {
  const snap = event.data;
  if (!snap) return;
  const n = snap.data() as NotificationRecord;
  const active = providers.filter((p) => p.isConfigured());
  if (!active.length) {
    await snap.ref.update({ status: 'skipped', reason: 'No messaging provider configured', processedAt: FieldValue.serverTimestamp() });
    return;
  }
  const deliveries: Record<string, string> = {};
  for (const p of active) {
    try {
      await p.send({ ...n, id: snap.id });
      deliveries[p.name] = 'sent';
    } catch (err) {
      logger.error('Notification failed', { provider: p.name, id: snap.id, err: String(err) });
      deliveries[p.name] = 'failed';
    }
  }
  await snap.ref.update({
    status: Object.values(deliveries).every((v) => v === 'sent') ? 'sent' : 'failed',
    deliveries,
    processedAt: FieldValue.serverTimestamp(),
  });
});

const CLOSED_UNCONVERTED = ['New Lead', 'Contacted', 'Interested', 'Interested - No Booking Yet', 'Not Interested', 'Unreachable'];

/**
 * POPIA data retention (daily, 02:00 SAST): deletes leads that never converted once they are older than the
 * retention period set in Admin > Settings (default 24 months), and clears expired rate-limit records.
 */
export const dataRetention = onSchedule({ schedule: '0 2 * * *', timeZone: 'Africa/Johannesburg', region: REGION }, async () => {
  const settings = await getSiteSettings();
  const months = Math.max(1, settings.legal.leadRetentionMonths || 24);
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  const old = await db.collection('leads').where('createdAt', '<', Timestamp.fromDate(cutoff)).limit(300).get();
  let deleted = 0;
  for (const doc of old.docs) {
    const l = doc.data();
    if (CLOSED_UNCONVERTED.includes(l.leadStatus) && l.installationStatus !== 'Installed') {
      await deleteLeadCompletely(doc.id);
      deleted++;
    }
  }
  const expired = await db.collection('rateLimits').where('expiresAt', '<', Timestamp.now()).limit(500).get();
  const batch = db.batch();
  expired.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  logger.info('Data retention run', { deletedLeads: deleted, clearedRateLimits: expired.size, retentionMonths: months });
});
