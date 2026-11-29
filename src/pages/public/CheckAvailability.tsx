import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { LeadFlow } from '../../components/lead/LeadFlow';
import { getReferralCode } from '../../lib/attribution';
import { useSettings } from '../../hooks/useSiteData';

export default function CheckAvailability() {
  const s = useSettings();
  const [params] = useSearchParams();
  const autoBook = params.get('book') === '1';
  const packageInterest = params.get('package') ?? undefined;
  const source = params.get('from') ?? (autoBook ? 'free-wifi-test' : packageInterest ? 'packages' : 'website');
  // Referral attribution is preserved from an earlier /ref/CODE visit (see lib/attribution.ts).
  const referralCode = useMemo(() => getReferralCode(), []);

  return (
    <>
      <Seo pageKey="check-availability" title={autoBook ? 'Book a Free WiFi Test' : 'Check Availability'} description={`Check whether ${s.businessName} internet is available at your address and book a free WiFi signal test.`} />
      <PageHero eyebrow={autoBook ? 'Free WiFi test' : 'Check availability'} title={autoBook ? 'Book your free WiFi test' : `Is ${s.businessName} available at your address?`} intro="Tell us where you are. It takes about a minute.">
        <div className="mt-6"><Breadcrumbs items={[{ label: autoBook ? 'Book a free WiFi test' : 'Check availability' }]} /></div>
      </PageHero>
      <Section muted>
        <div className="card mx-auto max-w-2xl sm:p-8">
          {packageInterest && <p className="mb-5 rounded-xl bg-brand-50 px-4 py-3 text-sm text-deep">Package of interest: <strong>{packageInterest}</strong></p>}
          <LeadFlow referralCode={referralCode} source={source} packageInterest={packageInterest} autoBook={autoBook} />
        </div>
      </Section>
    </>
  );
}
