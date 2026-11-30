import { useState, type ReactNode } from 'react';
import { CalendarCheck, CheckCircle2, PartyPopper, Wifi } from 'lucide-react';
import { LeadForm, type LeadResult } from './LeadForm';
import { Modal } from '../ui/Modal';
import { Button, ButtonLink } from '../ui/Button';
import { WhatsappIcon } from '../ui/BrandIcons';
import { BookingForm, type BookingResult } from '../booking/BookingForm';
import { call } from '../../lib/api';
import { whatsappLink } from '../../lib/contact';
import { useSettings } from '../../hooks/useSiteData';
import { formatSlot } from '../../lib/slots';

type Stage = 'form' | 'prompt' | 'booking' | 'booked' | 'declined';

/**
 * Complete enquiry journey used on the referral landing page and the Check Availability page:
 * lead form -> "book your free WiFi test?" pop-up -> booking interface or "not right now".
 */
export function LeadFlow({
  referralCode,
  source,
  packageInterest,
  autoBook,
  formHeading,
}: {
  referralCode: string | null;
  source: string;
  packageInterest?: string;
  autoBook?: boolean;
  /** Shown above the form only, so it disappears once the visitor moves on to booking. */
  formHeading?: ReactNode;
}) {
  const s = useSettings();
  const [stage, setStage] = useState<Stage>('form');
  const [lead, setLead] = useState<LeadResult | null>(null);
  const [booking, setBooking] = useState<BookingResult | null>(null);
  const wa = whatsappLink(s.contact.whatsapp, lead ? `Hi ${s.businessName}, I submitted an availability enquiry (ref ${lead.leadId}) and would like to chat about internet in my area.` : undefined);

  function onSubmitted(r: LeadResult) {
    setLead(r);
    if (r.hasActiveBooking) {
      setStage('booked');
      return;
    }
    setStage(autoBook ? 'booking' : 'prompt');
  }

  async function notNow() {
    setStage('declined');
    if (lead) call('declineBooking', { leadId: lead.leadId, leadToken: lead.leadToken }).catch(() => undefined);
  }

  if (stage === 'form') {
    return (
      <>
        {formHeading}
        <LeadForm referralCode={referralCode} source={source} packageInterest={packageInterest} onSubmitted={onSubmitted} submitLabel={autoBook ? 'Continue to booking' : 'Check availability'} />
      </>
    );
  }

  return (
    <div aria-live="polite">
      {stage === 'declined' && (
        <div className="text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><CheckCircle2 className="size-8" aria-hidden /></div>
          <h2 className="mt-5 text-2xl font-semibold">No problem!</h2>
          <p className="mt-3 text-slate-600">Our team can contact you to discuss internet availability in your area.</p>
          {lead && <p className="mt-2 text-sm text-slate-500">Your enquiry reference: <span className="font-mono font-semibold text-ink">{lead.leadId}</span></p>}
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 font-semibold text-[#073b1d] hover:bg-[#1fbd5a]">
                <WhatsappIcon className="size-4" /> Chat on WhatsApp
              </a>
            )}
            <Button variant="ghost" className="border-2 border-ink bg-white/70 hover:bg-ink hover:text-white" onClick={() => setStage('booking')}>Actually, book my free test</Button>
          </div>
        </div>
      )}
      {stage === 'booking' && lead && (
        <div>
          <h2 className="text-2xl font-semibold">Book your free WiFi test</h2>
          <p className="mt-2 text-slate-600">Choose a preferred date and time. Our team will confirm your booking.</p>
          <div className="mt-6">
            <BookingForm
              leadId={lead.leadId}
              leadToken={lead.leadToken}
              address={lead.address}
              onBooked={(b) => {
                setBooking(b);
                setStage('booked');
              }}
              onCancel={notNow}
            />
          </div>
        </div>
      )}
      {stage === 'booked' && (
        <div className="text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><PartyPopper className="size-8" aria-hidden /></div>
          <h2 className="mt-5 text-2xl font-semibold">{booking ? 'Booking request received!' : 'We already have your booking'}</h2>
          {booking ? (
            <>
              <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-left">
                <p className="text-sm text-slate-500">Booking confirmation number</p>
                <p className="font-mono text-2xl font-semibold text-ink">{booking.bookingId}</p>
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-700"><CalendarCheck className="size-4 text-brand" aria-hidden />{formatSlot(booking.preferredDate, booking.preferredTime)}</p>
              </div>
              <p className="mx-auto mt-5 max-w-md text-slate-600">
                <strong>Please note:</strong> this is a booking <strong>request</strong>. It is only final once our team confirms it with you by phone, WhatsApp or email.
              </p>
            </>
          ) : (
            <p className="mt-3 text-slate-600">You already have a free WiFi test booking request with us. Our team will be in touch to confirm it.</p>
          )}
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink to="/" variant="ghost" className="border-2 border-ink bg-white/70 hover:bg-ink hover:text-white">Log in</ButtonLink>
            <ButtonLink to="/register">Create an account & refer friends</ButtonLink>
          </div>
        </div>
      )}

      <Modal open={stage === 'prompt'} onClose={notNow} label="Book your free WiFi test">
        <div className="text-center">
          <div className="relative mx-auto grid size-20 place-items-center">
            <span className="animate-ring absolute inset-0 rounded-full bg-brand/30" />
            <span className="relative grid size-16 place-items-center rounded-full bg-gradient-to-br from-brand to-deep text-white"><Wifi className="size-8" aria-hidden /></span>
          </div>
          <h2 className="mt-5 text-2xl font-semibold">You're One Step Closer to Better Internet!</h2>
          <p className="mt-3 text-slate-600">
            Thank you for your interest in {s.businessName}. We would love to test the signal strength and internet availability at your property completely <strong>FREE</strong>.
          </p>
          <p className="mt-5 text-lg font-semibold">Would you like to book your FREE WiFi test?</p>
          <div className="mt-6 grid gap-3">
            <Button size="lg" onClick={() => setStage('booking')}>YES, BOOK MY FREE TEST</Button>
            <Button size="lg" variant="ghost" className="border-2 border-ink bg-white/70 hover:bg-ink hover:text-white" onClick={notNow}>NOT RIGHT NOW</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
