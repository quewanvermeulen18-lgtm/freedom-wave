import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Gift, Loader2, LogIn } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { LeadFlow } from '../../components/lead/LeadFlow';
import { Notice } from '../../components/ui/Notice';
import { AuthShell } from '../../components/layout/AuthShell';
import { call } from '../../lib/api';
import { saveReferralCode } from '../../lib/attribution';
import { isSupabaseConfigured } from '../../lib/supabase';
import { REFERRAL_CODE_PATTERN } from '../../../shared/domain';
import { useSettings } from '../../hooks/useSiteData';

export default function ReferralLanding() {
  const s = useSettings();
  const { code: raw = '' } = useParams();
  const code = raw.trim().toUpperCase();
  const [state, setState] = useState<'checking' | 'valid' | 'invalid'>(REFERRAL_CODE_PATTERN.test(code) && isSupabaseConfigured ? 'checking' : 'invalid');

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
    <AuthShell
      extraWide
      showDatabaseNotice={false}
      eyebrow={<><Gift className="size-4 text-brand" aria-hidden /> Personal invitation</>}
      title={`Discover Better Internet With ${s.businessName}.`}
      intro={`You've been referred to ${s.businessName}. Complete the form below to check whether our internet services are available at your address.`}
      topAction={
        <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-sm font-medium text-ink hover:bg-white">
          <LogIn className="size-4" aria-hidden />
          Log in
        </Link>
      }
    >
      <Seo title="Discover Better Internet With Freedom Wave" description={`You've been referred to ${s.businessName}. Check internet availability at your address and book a free WiFi test.`} noindex path="/referral-programme" />
      <ul className="-mt-2 mb-8 flex flex-wrap gap-2 text-sm text-slate-700">
        {['Quick availability check', 'Free, no-obligation WiFi signal test', 'Friendly local team'].map((t) => (
          <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/70 px-3 py-1">
            <CheckCircle2 className="size-4 text-brand" aria-hidden />
            {t}
          </li>
        ))}
      </ul>
      <div id="enquiry">
        {state === 'checking' ? (
          <div className="flex items-center justify-center gap-2 py-16 text-slate-500"><Loader2 className="size-5 animate-spin" /> Checking your invitation…</div>
        ) : (
          <>
            {state === 'invalid' && (
              <Notice tone="warning" className="mb-5">This referral link is not valid or has expired, but you can still check availability below.</Notice>
            )}
            {state === 'valid' && <p className="mb-5 text-sm text-slate-500">Your invitation has been applied.</p>}
            <LeadFlow
              referralCode={state === 'valid' ? code : null}
              source="referral"
              formHeading={<h2 className="mb-5 text-xl font-semibold text-ink">Check availability at your address</h2>}
            />
          </>
        )}
      </div>
    </AuthShell>
  );
}
