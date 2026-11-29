import { CalendarCheck, CheckCircle2, ClipboardList, Gift, Home as HomeIcon, Mail, MapPin, Phone, Share2, Signal, Wrench, Clock, Building2, Gauge, Headset, LayoutGrid, ShieldCheck, Quote, Router } from 'lucide-react';
import { ButtonLink } from '../ui/Button';
import { Section, SectionHeading } from '../ui/Section';
import { useSettings } from '../../hooks/useSiteData';
import { telLink, whatsappLink } from '../../lib/contact';
import { WhatsappIcon } from '../ui/BrandIcons';
import { Link } from 'react-router-dom';

const WHY_ICONS = [ShieldCheck, Signal, Headset, LayoutGrid, Gauge, CheckCircle2];
const SERVICE_ICONS = [HomeIcon, Building2, Router, Wrench, Signal, Headset];

export function WhyChoose() {
  const s = useSettings();
  return (
    <Section id="why">
      <SectionHeading eyebrow="Why Freedom Wave" title={`Why choose ${s.businessName}?`} intro="Internet that keeps up with your home, your work and your family." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {s.content.whyChoose.map((w, i) => {
          const Icon = WHY_ICONS[i % WHY_ICONS.length];
          return (
            <div key={i} className="card transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-brand-50 text-brand">
                <Icon className="size-5" aria-hidden />
              </div>
              <h3 className="text-lg font-semibold">{w.title}</h3>
              <p className="mt-2 text-slate-600">{w.text}</p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

export function Services() {
  const s = useSettings();
  return (
    <Section id="services" dark>
      <SectionHeading dark eyebrow="What we do" title="Our internet services" intro="Connectivity options for homes and businesses, backed by local support." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {s.content.services.map((svc, i) => {
          const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
          return (
            <div key={i} className="card-dark">
              <Icon className="mb-4 size-7 text-brand" aria-hidden />
              <h3 className="text-lg font-semibold text-white">{svc.title}</h3>
              <p className="mt-2 text-slate-300">{svc.text}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/packages">View internet packages</ButtonLink>
        <ButtonLink to="/coverage" variant="outline-light">See coverage areas</ButtonLink>
      </div>
    </Section>
  );
}

const STEPS = [
  { Icon: ClipboardList, title: 'Check availability', text: 'Tell us your address using our quick online form.' },
  { Icon: CalendarCheck, title: 'Book a free WiFi test', text: 'Pick a date and time that suits you for an on-site signal test.' },
  { Icon: Signal, title: 'We test your signal', text: 'A technician confirms the signal strength and best option for your property.' },
  { Icon: Wrench, title: 'Get connected', text: 'Choose a package and we install and set everything up.' },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" muted>
      <SectionHeading eyebrow="How it works" title="Connected in four simple steps" />
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ Icon, title, text }, i) => (
          <li key={title} className="card relative">
            <span className="absolute right-5 top-5 font-display text-4xl font-semibold text-slate-100">{i + 1}</span>
            <div className="mb-4 grid size-11 place-items-center rounded-xl bg-brand text-white">
              <Icon className="size-5" aria-hidden />
            </div>
            <h3 className="text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-slate-600">{text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 text-center">
        <ButtonLink to="/check-availability" size="lg">Check Availability</ButtonLink>
      </div>
    </Section>
  );
}

export function FreeTestBlock() {
  const s = useSettings();
  return (
    <Section id="free-test">
      <div className="grid items-center gap-10 overflow-hidden rounded-3xl bg-gradient-to-br from-deep to-brand p-8 text-white sm:p-12 lg:grid-cols-2">
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-brand-50/80">Free WiFi testing</p>
          <h2 className="text-3xl font-semibold sm:text-4xl">Know your signal before you sign up</h2>
          <p className="mt-4 text-lg text-white/85">{s.content.freeTestText}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/check-availability?book=1" variant="light" size="lg">Book Your Free WiFi Test</ButtonLink>
            <ButtonLink to="/free-wifi-test" variant="outline-light" size="lg">How it works</ButtonLink>
          </div>
        </div>
        <ul className="grid gap-3">
          {['No cost and no obligation', 'Choose a date and time that suits you', 'A technician tests signal strength at your property', 'Get honest advice on the best option for you'].map((t) => (
            <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur">
              <CheckCircle2 className="size-5 shrink-0 text-white" aria-hidden />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

export function ReferralTeaser() {
  const s = useSettings();
  return (
    <Section id="referrals" dark>
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <SectionHeading center={false} dark eyebrow="Referral programme" title="Share Freedom Wave with friends and family" intro="Create a free account to get your own referral link. Share it on WhatsApp or Facebook and track every referral in your dashboard." />
          {s.referral.rewardsEnabled && s.referral.rewardDescription && (
            <p className="-mt-6 mb-8 flex items-start gap-2 rounded-xl bg-white/5 p-4 text-slate-200">
              <Gift className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden /> {s.referral.rewardDescription}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/register" size="lg">Get my referral link</ButtonLink>
            <ButtonLink to="/referral-programme" variant="outline-light" size="lg">How referrals work</ButtonLink>
          </div>
        </div>
        <ol className="grid gap-4">
          {[
            { Icon: Share2, t: 'Share your link', d: 'Send your personal link to people who need better internet.' },
            { Icon: ClipboardList, t: 'They check availability', d: 'Their enquiry is automatically linked to you.' },
            { Icon: CheckCircle2, t: 'Track their progress', d: 'See bookings and installations in your dashboard.' },
          ].map(({ Icon, t, d }) => (
            <li key={t} className="card-dark flex gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand">
                <Icon className="size-5" aria-hidden />
              </div>
              <div>
                <h3 className="font-semibold text-white">{t}</h3>
                <p className="mt-1 text-slate-300">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

export function Testimonials() {
  const s = useSettings();
  const items = s.content.testimonials;
  return (
    <Section id="testimonials" muted>
      <SectionHeading eyebrow="Customer stories" title="What our customers say" />
      {items.length ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t, i) => (
            <figure key={i} className="card flex flex-col">
              <Quote className="size-7 text-brand" aria-hidden />
              <blockquote className="mt-3 flex-1 text-slate-700">{t.quote}</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-semibold text-ink">{t.name}</span>
                {t.area && <span className="text-slate-500"> · {t.area}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="card mx-auto max-w-xl text-center">
          <p className="text-slate-600">We are collecting reviews from our customers. Already connected with us? We would love to hear from you.</p>
          <Link to="/contact" className="mt-3 inline-block font-semibold text-brand">Share your experience</Link>
        </div>
      )}
    </Section>
  );
}

export function ContactBlock() {
  const s = useSettings();
  const wa = whatsappLink(s.contact.whatsapp, `Hi ${s.businessName}, I'd like to find out more about your internet services.`);
  const items = [
    s.contact.phone && { Icon: Phone, label: 'Call us', value: s.contact.phone, href: telLink(s.contact.phone) },
    wa && { Icon: WhatsappIcon, label: 'WhatsApp', value: 'Chat with us', href: wa },
    s.contact.email && { Icon: Mail, label: 'Email', value: s.contact.email, href: `mailto:${s.contact.email}` },
    s.contact.address && { Icon: MapPin, label: 'Visit us', value: s.contact.address },
    s.contact.hours && { Icon: Clock, label: 'Hours', value: s.contact.hours },
  ].filter(Boolean) as { Icon: typeof Phone; label: string; value: string; href?: string }[];

  return (
    <Section id="contact">
      <SectionHeading eyebrow="Contact" title="Talk to our team" intro="Questions about coverage, packages or your free WiFi test? We are here to help." />
      {items.length > 0 && (
        <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ Icon, label, value, href }) => {
            const inner = (
              <>
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="whitespace-pre-line break-words font-medium text-ink">{value}</p>
                </div>
              </>
            );
            return href ? (
              <a key={label} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="card flex gap-4 transition hover:border-brand/40">
                {inner}
              </a>
            ) : (
              <div key={label} className="card flex gap-4">{inner}</div>
            );
          })}
        </div>
      )}
      <div className="mt-8 text-center">
        <ButtonLink to="/contact" variant="secondary">Send us a message</ButtonLink>
      </div>
    </Section>
  );
}

export function CtaBanner({ title = 'Ready for better internet?', text = 'Check whether Freedom Wave is available at your address. It only takes a minute.' }: { title?: string; text?: string }) {
  return (
    <section className="bg-hero py-16 text-white sm:py-20">
      <div className="container-fw text-center">
        <h2 className="text-3xl font-semibold sm:text-4xl">{title}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-slate-300">{text}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/check-availability" size="lg">Check Availability</ButtonLink>
          <ButtonLink to="/check-availability?book=1" variant="outline-light" size="lg">Book Your Free WiFi Test</ButtonLink>
        </div>
      </div>
    </section>
  );
}
