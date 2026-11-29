import { useEffect, useState, type ReactNode } from 'react';
import { Save } from 'lucide-react';
import { PageTitle } from '../../components/layout/AppShell';
import { ListEditor } from '../../components/admin/ListEditor';
import { CheckboxField, TextArea, TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { useSiteData } from '../../hooks/useSiteData';
import { requireSupabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/api';
import type { BookingSettings, SiteSettings } from '../../../shared/settings';
import { DATE_RE, TIME_RE } from '../../../shared/slots';

const TABS = ['Business', 'Website content', 'SEO & analytics', 'Referral rewards', 'Booking hours', 'Privacy'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Card({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="card space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {intro && <p className="text-sm text-slate-500">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

export default function Settings() {
  const { settings, booking, reload } = useSiteData();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Business');
  const [s, setS] = useState<SiteSettings>(settings);
  const [b, setB] = useState<BookingSettings>(booking);
  const [slotsText, setSlotsText] = useState(booking.timeSlots.join(', '));
  const [blockedText, setBlockedText] = useState(booking.blockedDates.join(', '));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) {
      setS(settings);
      setB(booking);
      setSlotsText(booking.timeSlots.join(', '));
      setBlockedText(booking.blockedDates.join(', '));
    }
  }, [settings, booking, dirty]);

  const up = <K extends keyof SiteSettings>(k: K, v: Partial<SiteSettings[K]>) => {
    setDirty(true);
    setS((x) => ({ ...x, [k]: typeof x[k] === 'object' ? { ...(x[k] as object), ...v } : v }));
  };
  const upB = (v: Partial<BookingSettings>) => {
    setDirty(true);
    setB((x) => ({ ...x, ...v }));
  };

  async function save() {
    setMsg(null);
    const timeSlots = slotsText.split(/[,\s]+/).filter(Boolean);
    const blockedDates = blockedText.split(/[,\s]+/).filter(Boolean);
    if (timeSlots.some((t) => !TIME_RE.test(t))) return setMsg({ tone: 'error', text: 'Time slots must look like 08:00, 10:30 (24-hour time).' });
    if (blockedDates.some((d) => !DATE_RE.test(d))) return setMsg({ tone: 'error', text: 'Blocked dates must look like 2026-12-25.' });
    if (s.contact.whatsapp && !/^\+?[0-9 ]{9,15}$/.test(s.contact.whatsapp)) return setMsg({ tone: 'error', text: 'WhatsApp number should be digits only, e.g. 27821234567.' });
    if (s.seo.gaMeasurementId && !/^G-[A-Z0-9]+$/.test(s.seo.gaMeasurementId)) return setMsg({ tone: 'error', text: 'Google Analytics ID must look like G-XXXXXXX.' });
    setBusy(true);
    try {
      const db = requireSupabase();
      const bookingData = { ...b, timeSlots: [...new Set(timeSlots)].sort(), blockedDates, capacityPerSlot: Math.max(1, Number(b.capacityPerSlot) || 1), minDaysAhead: Math.max(0, Number(b.minDaysAhead) || 0), maxDaysAhead: Math.max(1, Number(b.maxDaysAhead) || 14) };
      const { error } = await db.from('settings').upsert([{ id: 'public', data: s }, { id: 'booking', data: bookingData }]);
      if (error) throw error;
      await reload();
      setDirty(false);
      setMsg({ tone: 'success', text: 'Settings saved. The website updates immediately.' });
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  const saveBar = (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex items-center gap-3 border-t border-slate-200 bg-mist/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
      <Button onClick={save} loading={busy}><Save className="size-4" /> Save settings</Button>
      {dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
    </div>
  );

  return (
    <>
      <PageTitle title="Settings" intro="Business details and website content. Nothing here is hard-coded." />
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${tab === t ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{t}</button>
        ))}
      </div>
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}

      <div className="space-y-6">
        {tab === 'Business' && (
          <>
            <Card title="Business">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Business name" value={s.businessName} onChange={(e) => up('businessName', e.target.value as never)} />
                <TextField label="Slogan" value={s.slogan} onChange={(e) => up('slogan', e.target.value as never)} />
              </div>
            </Card>
            <Card title="Contact information" intro="Shown in the footer, contact page and structured data. Leave blank to hide.">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Business contact number" value={s.contact.phone} onChange={(e) => up('contact', { phone: e.target.value })} />
                <TextField label="WhatsApp number (with country code)" placeholder="27821234567" value={s.contact.whatsapp} onChange={(e) => up('contact', { whatsapp: e.target.value })} />
                <TextField label="Business email" type="email" value={s.contact.email} onChange={(e) => up('contact', { email: e.target.value })} />
                <TextArea label="Business address" rows={2} value={s.contact.address} onChange={(e) => up('contact', { address: e.target.value })} />
                <TextArea label="Business hours" rows={2} value={s.contact.hours} onChange={(e) => up('contact', { hours: e.target.value })} placeholder={'Mon–Fri 08:00–17:00\nSat 08:00–13:00'} />
              </div>
            </Card>
            <Card title="Social media links" intro="Full URLs, e.g. https://facebook.com/yourpage">
              <div className="grid gap-4 sm:grid-cols-2">
                {(Object.keys(s.social) as (keyof SiteSettings['social'])[]).map((k) => (
                  <TextField key={k} label={k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)} type="url" value={s.social[k]} onChange={(e) => up('social', { [k]: e.target.value })} />
                ))}
              </div>
            </Card>
          </>
        )}

        {tab === 'Website content' && (
          <>
            <Card title="Homepage hero">
              <TextField label="Headline" value={s.content.heroHeadline} onChange={(e) => up('content', { heroHeadline: e.target.value })} />
              <TextArea label="Supporting text" value={s.content.heroText} onChange={(e) => up('content', { heroText: e.target.value })} />
            </Card>
            <Card title="About us">
              <TextField label="Headline" value={s.content.aboutHeadline} onChange={(e) => up('content', { aboutHeadline: e.target.value })} />
              <TextArea label="Text (leave a blank line between paragraphs)" rows={6} value={s.content.aboutText} onChange={(e) => up('content', { aboutText: e.target.value })} />
            </Card>
            <Card title="Free WiFi testing text">
              <TextArea label="Text" value={s.content.freeTestText} onChange={(e) => up('content', { freeTestText: e.target.value })} />
            </Card>
            <Card title="Why choose us"><ListEditor items={s.content.whyChoose} onChange={(v) => up('content', { whyChoose: v })} fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', multiline: true }]} addLabel="Add reason" blank={{ title: '', text: '' }} /></Card>
            <Card title="Our internet services"><ListEditor items={s.content.services} onChange={(v) => up('content', { services: v })} fields={[{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', multiline: true }]} addLabel="Add service" blank={{ title: '', text: '' }} /></Card>
            <Card title="Customer testimonials" intro="Only publish real testimonials with the customer's permission."><ListEditor items={s.content.testimonials} onChange={(v) => up('content', { testimonials: v })} fields={[{ key: 'name', label: 'Customer name (e.g. Thandi M.)' }, { key: 'area', label: 'Area' }, { key: 'quote', label: 'Quote', multiline: true }]} addLabel="Add testimonial" blank={{ name: '', area: '', quote: '' }} /></Card>
            <Card title="Frequently asked questions"><ListEditor items={s.content.faqs} onChange={(v) => up('content', { faqs: v })} fields={[{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', multiline: true }]} addLabel="Add question" blank={{ q: '', a: '' }} /></Card>
          </>
        )}

        {tab === 'SEO & analytics' && (
          <>
            <Card title="Default SEO">
              <TextField label="Default page title" value={s.seo.defaultTitle} onChange={(e) => up('seo', { defaultTitle: e.target.value })} hint={`${s.seo.defaultTitle.length}/60 characters recommended`} />
              <TextArea label="Default meta description" value={s.seo.defaultDescription} onChange={(e) => up('seo', { defaultDescription: e.target.value })} hint={`${s.seo.defaultDescription.length}/160 characters recommended`} />
              <TextField label="Social sharing image URL (1200×630)" type="url" value={s.seo.ogImageUrl} onChange={(e) => up('seo', { ogImageUrl: e.target.value })} />
            </Card>
            <Card title="Page titles & descriptions" intro="Optional overrides for individual pages.">
              {['home', 'about', 'packages', 'coverage', 'free-wifi-test', 'referral-programme', 'contact', 'check-availability'].map((k) => (
                <div key={k} className="grid gap-3 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                  <TextField label={`/${k === 'home' ? '' : k} title`} value={s.seo.pages[k]?.title ?? ''} onChange={(e) => up('seo', { pages: { ...s.seo.pages, [k]: { ...s.seo.pages[k], title: e.target.value } } })} />
                  <TextField label="Description" value={s.seo.pages[k]?.description ?? ''} onChange={(e) => up('seo', { pages: { ...s.seo.pages, [k]: { ...s.seo.pages[k], description: e.target.value } } })} />
                </div>
              ))}
            </Card>
            <Card title="Google" intro="Search Console: we recommend verifying with a DNS record or by setting VITE_GOOGLE_SITE_VERIFICATION at build time (see docs). The field below adds the meta tag for browsers that run JavaScript.">
              <TextField label="Google Search Console verification code" value={s.seo.googleSiteVerification} onChange={(e) => up('seo', { googleSiteVerification: e.target.value })} />
              <TextField label="Google Analytics 4 measurement ID" placeholder="G-XXXXXXXXXX" value={s.seo.gaMeasurementId} onChange={(e) => up('seo', { gaMeasurementId: e.target.value })} />
            </Card>
          </>
        )}

        {tab === 'Referral rewards' && (
          <Card title="Referral rewards" intro="Rewards only become eligible when you mark a referred lead as Installed.">
            <CheckboxField checked={s.referral.rewardsEnabled} onChange={(e) => up('referral', { rewardsEnabled: e.target.checked })} label="Enable referral rewards" />
            <TextField label="Reward type" placeholder="e.g. Account credit" value={s.referral.rewardType} onChange={(e) => up('referral', { rewardType: e.target.value })} />
            <TextArea label="What the referrer receives (shown publicly)" placeholder="e.g. Get R___ credit for every friend who gets connected." value={s.referral.rewardDescription} onChange={(e) => up('referral', { rewardDescription: e.target.value })} />
          </Card>
        )}

        {tab === 'Booking hours' && (
          <Card title="Free WiFi test availability" intro="Customers can only choose from these days and times. Each slot closes when it reaches capacity.">
            <CheckboxField checked={b.enabled} onChange={(e) => upB({ enabled: e.target.checked })} label="Allow online booking" />
            <fieldset className="min-w-0">
              <legend className="label">Working days</legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((d, i) => (
                  <label key={d} className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium ring-1 ${b.workingDays.includes(i) ? 'bg-brand text-white ring-brand' : 'bg-white text-slate-600 ring-slate-200'}`}>
                    <input type="checkbox" className="sr-only" checked={b.workingDays.includes(i)} onChange={(e) => upB({ workingDays: e.target.checked ? [...b.workingDays, i].sort() : b.workingDays.filter((x) => x !== i) })} />
                    {d}
                  </label>
                ))}
              </div>
            </fieldset>
            <TextField label="Time slots (24-hour, comma separated)" value={slotsText} onChange={(e) => { setDirty(true); setSlotsText(e.target.value); }} placeholder="08:00, 10:00, 12:00" />
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="Tests per slot" type="number" min={1} value={b.capacityPerSlot} onChange={(e) => upB({ capacityPerSlot: Number(e.target.value) })} />
              <TextField label="Earliest booking (days ahead)" type="number" min={0} value={b.minDaysAhead} onChange={(e) => upB({ minDaysAhead: Number(e.target.value) })} />
              <TextField label="Latest booking (days ahead)" type="number" min={1} value={b.maxDaysAhead} onChange={(e) => upB({ maxDaysAhead: Number(e.target.value) })} />
            </div>
            <TextArea label="Blocked dates (YYYY-MM-DD, comma separated)" rows={2} value={blockedText} onChange={(e) => { setDirty(true); setBlockedText(e.target.value); }} placeholder="2026-12-25, 2026-12-26" hint="Public holidays, leave days, etc." />
          </Card>
        )}

        {tab === 'Privacy' && (
          <Card title="Privacy (POPIA)" intro="Used in the Privacy Policy and Terms.">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Registered company name" value={s.legal.registeredName} onChange={(e) => up('legal', { registeredName: e.target.value })} />
              <TextField label="Company registration number" value={s.legal.registrationNumber} onChange={(e) => up('legal', { registrationNumber: e.target.value })} />
              <TextField label="Information Officer name" value={s.legal.informationOfficerName} onChange={(e) => up('legal', { informationOfficerName: e.target.value })} />
              <TextField label="Information Officer email" type="email" value={s.legal.informationOfficerEmail} onChange={(e) => up('legal', { informationOfficerEmail: e.target.value })} />
              <TextField label="Delete unconverted leads after (months)" type="number" min={1} value={s.legal.leadRetentionMonths} onChange={(e) => up('legal', { leadRetentionMonths: Number(e.target.value) })} hint="Runs automatically every night." />
            </div>
          </Card>
        )}
      </div>
      {saveBar}
    </>
  );
}
