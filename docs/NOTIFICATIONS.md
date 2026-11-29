# Notifications (WhatsApp, SMS, email)

## How it works now

Each business event is written to the `notifications` collection by the server:

| Event | When | Audience |
| --- | --- | --- |
| `lead.created` | New enquiry received | admin |
| `booking.requested` | New free WiFi test request | admin |
| `booking.confirmed` | Admin confirms a booking | customer |
| `booking.rescheduled` | Admin reschedules | customer |
| `booking.cancelled` | Admin cancels | customer |
| `test.completed` | Admin marks the test complete | customer |
| `installation.completed` | Lead marked Installed | customer |
| `contact.message` | Contact form message | admin |
| `account.deletion_requested` | Customer asks to delete their account | admin |

`dispatchNotification` (functions/src/scheduled.ts) runs for every new record and sends it through each **configured** provider. Right now **no provider is configured**, so records are marked `skipped – No messaging provider configured`. You can see them in **Admin › Notifications**. The system never claims a message was sent when it wasn't.

Records contain **references only** (lead/booking IDs and a short summary), not full personal data.

## Connecting a provider

1. Choose a provider and get credentials:
   - **WhatsApp Business Platform (Cloud API)** from Meta: a *permanent access token*, a *phone number ID*, and approved **message templates** (needed for business-initiated messages).
   - **SMS**: e.g. Clickatell, BulkSMS or Twilio. You need an API key and a sender ID.
   - **Email**: e.g. SendGrid, Postmark, Mailgun or Amazon SES. You need an API key and a verified sender domain.
2. Store each secret with `npx firebase functions:secrets:set NAME`.
3. Implement `ChannelProvider` from `functions/src/notifications.ts` and add it to the `providers` array. Example for WhatsApp:

```ts
// functions/src/providers/whatsapp.ts
import { defineSecret } from 'firebase-functions/params';
import type { ChannelProvider } from '../notifications';
import { db } from '../util';

export const WHATSAPP_TOKEN = defineSecret('WHATSAPP_TOKEN');
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID; // add to functions/.env.<project>

export const whatsapp: ChannelProvider = {
  name: 'whatsapp',
  isConfigured: () => Boolean(PHONE_NUMBER_ID),
  async send(n) {
    if (n.audience !== 'customer' || !n.refs.leadId) return;
    const lead = (await db.collection('leads').doc(n.refs.leadId).get()).data();
    if (!lead) return;
    const res = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN.value()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: lead.phone.replace('+', ''),
        type: 'template',
        template: { name: n.event.replace('.', '_'), language: { code: 'en' } },
      }),
    });
    if (!res.ok) throw new Error(`WhatsApp API ${res.status}`);
  },
};
```

Then register it (`providers.push(whatsapp)`) and add `secrets: [WHATSAPP_TOKEN]` to the `dispatchNotification` options. Deploy with `npx firebase deploy --only functions`.

**POPIA:** only send marketing messages to people with `marketingConsent: true`. Service messages about a booking they requested are fine.
