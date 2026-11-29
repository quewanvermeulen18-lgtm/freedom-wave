import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { Button } from '../../components/ui/Button';
import { CheckboxField, Honeypot, TextArea, TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { ContactBlock } from '../../components/sections/Blocks';
import { useSettings } from '../../hooks/useSiteData';
import { call, friendlyError } from '../../lib/api';
import { isValidEmail, normalizeSaPhone, type FieldErrors } from '../../../shared/validation';

export default function Contact() {
  const s = useSettings();
  const startedAt = useRef(Date.now());
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', popiaConsent: false });
  const [hp, setHp] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  const set = (k: keyof typeof form) => (e: { target: { value: string; checked?: boolean; type?: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (form.name.trim().length < 2) errs.name = 'Please enter your name.';
    if (!isValidEmail(form.email)) errs.email = 'Please enter a valid email address.';
    if (form.phone && !normalizeSaPhone(form.phone)) errs.phone = 'Enter a valid South African number.';
    if (form.message.trim().length < 10) errs.message = 'Please tell us a little more (at least 10 characters).';
    if (!form.popiaConsent) errs.popiaConsent = 'Please consent so we can respond to your message.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setStatus('sending');
    setError('');
    try {
      await call('submitContactMessage', { ...form, hp, elapsedMs: Date.now() - startedAt.current });
      setStatus('sent');
    } catch (err) {
      setError(friendlyError(err));
      setStatus('idle');
    }
  }

  return (
    <>
      <Seo pageKey="contact" title="Contact Us" description={`Contact ${s.businessName} about internet availability, packages or your free WiFi test.`} />
      <PageHero eyebrow="Contact" title="Contact us" intro="Send us a message and our team will get back to you.">
        <div className="mt-6"><Breadcrumbs items={[{ label: 'Contact us' }]} /></div>
      </PageHero>
      <Section muted>
        <div className="mx-auto max-w-2xl">
          {status === 'sent' ? (
            <Notice tone="success">
              Thank you, your message has been received. Our team will be in touch soon. Want to check coverage at the same time?{' '}
              <Link to="/check-availability" className="font-semibold underline">Check availability</Link>.
            </Notice>
          ) : (
            <form onSubmit={onSubmit} noValidate className="card relative space-y-5 sm:p-8">
              <Honeypot value={hp} onChange={setHp} />
              <TextField label="Your name" required autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label="Email address" type="email" required autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
                <TextField label="Phone number" type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} hint="Optional" />
              </div>
              <TextArea label="How can we help?" required value={form.message} onChange={set('message')} error={errors.message} maxLength={2000} />
              <CheckboxField
                checked={form.popiaConsent}
                onChange={set('popiaConsent')}
                error={errors.popiaConsent}
                label={<>I consent to {s.businessName} using my details to respond to this message, as described in the <Link to="/privacy-policy" className="text-brand underline">Privacy Policy</Link>.</>}
              />
              {error && <Notice tone="error">{error}</Notice>}
              <Button type="submit" loading={status === 'sending'} className="w-full sm:w-auto">
                <Send className="size-4" aria-hidden /> Send message
              </Button>
            </form>
          )}
        </div>
      </Section>
      <ContactBlock />
    </>
  );
}
