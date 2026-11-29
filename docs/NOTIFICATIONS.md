# Notifications (WhatsApp, SMS, email)

## How it works now

Each business event is written to the `notifications` table by the server:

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

`queueNotification` (`supabase/functions/api/lib.ts`) records each event and sends it through every **configured** provider. Right now **no provider is configured**, so records are marked `skipped – No messaging provider configured`. You can see them in **Admin › Notifications**. The system never claims a message was sent when it wasn't.

Records contain **references only** (lead/booking IDs and a short summary), not full personal data.

## Connecting a provider

1. Choose a provider and get credentials:
   - **WhatsApp Business Platform (Cloud API)** from Meta: a *permanent access token*, a *phone number ID*, and approved **message templates** (needed for business-initiated messages).
   - **SMS**: e.g. Clickatell, BulkSMS or Twilio. You need an API key and a sender ID.
   - **Email**: e.g. SendGrid, Postmark, Mailgun or Amazon SES. You need an API key and a verified sender domain.
2. Add each secret in Supabase → **Edge Functions → Secrets** (e.g. `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`).
3. Implement `ChannelProvider` from `supabase/functions/api/lib.ts` and add it to the `providers` array. Example for WhatsApp:

```ts
// supabase/functions/api/providers/whatsapp.ts
import { sql, type ChannelProvider } from '../lib.ts';

const TOKEN = Deno.env.get('WHATSAPP_TOKEN');
const PHONE_NUMBER_ID = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');

export const whatsapp: ChannelProvider = {
  name: 'whatsapp',
  isConfigured: () => Boolean(TOKEN && PHONE_NUMBER_ID),
  async send(n) {
    if (n.audience !== 'customer' || !n.refs.leadId) return;
    const [lead] = await sql`select phone from leads where lead_id = ${n.refs.leadId}`;
    if (!lead) return;
    const res = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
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

Then register it in `lib.ts` (`providers.push(whatsapp)`) and deploy (merging to `main` runs the deploy workflow).

**POPIA:** only send marketing messages to people with `marketingConsent: true`. Service messages about a booking they requested are fine.
