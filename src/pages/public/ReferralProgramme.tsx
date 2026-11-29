import { CheckCircle2, Gift, Link2, Share2, UserPlus } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section, SectionHeading } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { ButtonLink } from '../../components/ui/Button';
import { FaqList } from '../../components/sections/Faq';
import { useSettings } from '../../hooks/useSiteData';
import { useAuth } from '../../hooks/useAuth';

export default function ReferralProgramme() {
  const s = useSettings();
  const { user } = useAuth();
  const steps = [
    { Icon: UserPlus, t: 'Create a free account', d: 'Sign up in a minute. You get a unique referral code and link instantly.' },
    { Icon: Share2, t: 'Share your link', d: 'Send it via WhatsApp, Facebook or anywhere else with one tap.' },
    { Icon: Link2, t: 'They enquire', d: 'When someone checks availability through your link, the enquiry is linked to you automatically.' },
    { Icon: CheckCircle2, t: 'Track progress', d: 'Follow each referral from enquiry to free test to installation in your dashboard.' },
  ];
  const faqs = [
    { q: 'Who can I refer?', a: 'Anyone who might benefit from Freedom Wave internet: friends, family, neighbours or colleagues. You cannot refer yourself.' },
    { q: 'When does a referral count?', a: 'A referral is recorded when someone submits an enquiry through your link. It is successful once our team confirms their installation.' },
    {
      q: 'Do I get a reward?',
      a: s.referral.rewardsEnabled && s.referral.rewardDescription
        ? `${s.referral.rewardDescription} Rewards only become eligible once our team confirms the referred person's installation.`
        : 'Details of any referral rewards will be published here. Where rewards apply, they only become eligible once our team confirms the referred person\'s installation.',
    },
    { q: 'Can people see my personal details?', a: 'No. Your referral link only contains your referral code. Your address and contact details are never shown to the people you refer.' },
  ];
  return (
    <>
      <Seo pageKey="referral-programme" title="Referral Programme" description={`Share ${s.businessName} with friends and family using your personal referral link and track every referral online.`} />
      <PageHero eyebrow="Referral programme" title="Share better internet with the people you know" intro="Get your own referral link, share it in seconds and follow every referral in your personal dashboard.">
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to={user ? '/dashboard/referral-link' : '/register'} size="lg">{user ? 'Get my referral link' : 'Join and get my link'}</ButtonLink>
          {!user && <ButtonLink to="/login" variant="outline-light" size="lg">I already have an account</ButtonLink>}
        </div>
        <div className="mt-8"><Breadcrumbs items={[{ label: 'Referral programme' }]} /></div>
      </PageHero>
      <Section>
        <SectionHeading eyebrow="How it works" title="Four simple steps" />
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ Icon, t, d }) => (
            <li key={t} className="card">
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-brand-50 text-brand"><Icon className="size-5" aria-hidden /></div>
              <h3 className="text-lg font-semibold">{t}</h3>
              <p className="mt-2 text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
        {s.referral.rewardsEnabled && s.referral.rewardDescription && (
          <div className="mx-auto mt-10 flex max-w-3xl gap-4 rounded-2xl bg-gradient-to-br from-deep to-brand p-6 text-white">
            <Gift className="size-8 shrink-0" aria-hidden />
            <div>
              <h3 className="text-lg font-semibold">{s.referral.rewardType || 'Referral reward'}</h3>
              <p className="mt-1 text-white/90">{s.referral.rewardDescription}</p>
              <p className="mt-2 text-sm text-white/75">Rewards become eligible once the installation is confirmed by our team.</p>
            </div>
          </div>
        )}
      </Section>
      <Section muted>
        <SectionHeading title="Referral questions" />
        <FaqList faqs={faqs} />
      </Section>
    </>
  );
}
