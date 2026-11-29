import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Gift, Loader2 } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { LeadFlow } from '../../components/lead/LeadFlow';
import { Notice } from '../../components/ui/Notice';
import { HeroIllustration } from '../../components/illustrations/HeroIllustration';
import { call } from '../../lib/api';
import { saveReferralCode } from '../../lib/attribution';
import { isFirebaseConfigured } from '../../lib/firebase';
import { REFERRAL_CODE_PATTERN } from '../../../shared/domain';
import { useSettings } from '../../hooks/useSiteData';

export default function ReferralLanding() {
  const s = useSettings();
  const { code: raw = '' } = useParams();
  const code = raw.trim().toUpperCase();
  const [state, setState] = useState<'checking' | 'valid' | 'invalid'>(REFERRAL_CODE_PATTERN.test(code) && isFirebaseConfigured ? 'checking' : 'invalid');

  useEffect(() => {
    if (state !== 'checking') return;
    let alive = true;
    call<{ code: string }, { valid: boolean }>('resolveReferralCode', { code })
      .then((r) => {
        if (!alive) return;
        if (r.valid) saveReferralCode(code);
        setState(r.valid ? 'valid' : 'invalid');
      })
      .catch(() => alive && setState('invalid'));
    return () => {
      alive = false;
    };
  }, [code, state]);

  return (
    <>
      <Seo title="Discover Better Internet With Freedom Wave" description={`You've been referred to ${s.businessName}. Check internet availability at your address and book a free WiFi test.`} noindex path="/referral-programme" />
      <section className="bg-hero pb-16 pt-28 text-white sm:pt-36">
        <div className="container-fw grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0 lg:sticky lg:top-28">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-200">
              <Gift className="size-4 text-brand" aria-hidden /> Personal invitation
            </p>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Discover Better Internet With {s.businessName}.</h1>
            <p className="mt-5 text-lg text-slate-300">
              You've been referred to {s.businessName}. Complete the form below to check whether our internet services are available at your address.
            </p>
            <ul className="mt-7 space-y-3 text-slate-200">
              {['Quick availability check', 'Free, no-obligation WiFi signal test', 'Friendly local team'].map((t) => (
                <li key={t} className="flex items-center gap-3"><CheckCircle2 className="size-5 text-brand" aria-hidden />{t}</li>
              ))}
            </ul>
            <HeroIllustration className="mt-8 hidden w-full max-w-md lg:block" />
          </div>
          <div className="min-w-0 rounded-3xl bg-white p-6 text-ink shadow-2xl sm:p-8" id="enquiry">
            {state === 'checking' ? (
              <div className="flex items-center justify-center gap-2 py-16 text-slate-500"><Loader2 className="size-5 animate-spin" /> Checking your invitation…</div>
            ) : (
              <>
                {state === 'invalid' && (
                  <Notice tone="warning" className="mb-5">This referral link is not valid or has expired, but you can still check availability below.</Notice>
                )}
                {state === 'valid' && <p className="mb-5 text-sm text-slate-500">Referral code <span className="font-mono font-semibold text-ink">{code}</span> applied.</p>}
                <h2 className="mb-5 text-xl font-semibold">Check availability at your address</h2>
                <LeadFlow referralCode={state === 'valid' ? code : null} source="referral" />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
