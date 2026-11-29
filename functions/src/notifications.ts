import { db, FieldValue } from './util';

/**
 * Notification architecture.
 *
 * Every business event is written to the `notifications` collection as an "outbox" record.
 * `dispatchNotification` (see index.ts) picks each record up and hands it to every configured channel provider.
 * When no provider is configured the record is marked `skipped` with the reason, so nothing pretends to have been sent.
 * Admins can see all events in Admin > Notifications.
 *
 * To connect a real provider later, implement `ChannelProvider` (e.g. WhatsApp Business Cloud API, an SMS gateway,
 * or an email service), register it in `providers` below, and add its API key as a secret.
 */
export type NotificationEvent =
  | 'lead.created'
  | 'booking.requested'
  | 'booking.confirmed'
  | 'booking.rescheduled'
  | 'booking.cancelled'
  | 'test.completed'
  | 'installation.completed'
  | 'contact.message'
  | 'account.deletion_requested';

export interface NotificationRecord {
  event: NotificationEvent;
  /** Who should be told: the business team, or the customer/lead. */
  audience: 'admin' | 'customer';
  /** References only, never full personal data. Providers look up what they need. */
  refs: { leadId?: string; bookingId?: string; uid?: string; messageId?: string };
  summary: string;
}

export interface ChannelProvider {
  name: 'email' | 'sms' | 'whatsapp';
  isConfigured(): boolean;
  send(n: NotificationRecord & { id: string }): Promise<void>;
}

/** Register real providers here once credentials are available. */
export const providers: ChannelProvider[] = [];

export async function queueNotification(n: NotificationRecord): Promise<void> {
  await db.collection('notifications').add({ ...n, status: 'queued', createdAt: FieldValue.serverTimestamp(), deliveries: {} });
}
