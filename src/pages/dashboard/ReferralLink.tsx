import { PageTitle } from '../../components/layout/AppShell';
import { ShareButtons } from '../../components/ShareButtons';
import { Notice } from '../../components/ui/Notice';
import { useAuth } from '../../hooks/useAuth';
import { useSettings } from '../../hooks/useSiteData';
import { referralShareMessage, referralUrl } from '../../lib/referral';

export default function ReferralLink() {
  const { profile } = useAuth();
  const s = useSettings();
  if (!profile) return null;
  const link = referralUrl(profile.referralCode!);
  return (
    <>
      <PageTitle title="My referral link" intro="Share this link. Anyone who checks availability through it is linked to you automatically." />
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-deep to-brand p-6 text-white sm:p-8">
        <p className="text-sm text-white/80">Your personal link</p>
        <p className="mt-2 break-all font-mono text-lg font-semibold sm:text-2xl">{link}</p>
        <p className="mt-4 text-sm text-white/80">
          Referral code: <span className="font-mono font-semibold text-white">{profile.referralCode}</span> (permanent, cannot be changed)
        </p>
      </section>
      <section className="card mt-6">
        <h2 className="mb-4 text-lg font-semibold">Share it</h2>
        <ShareButtons link={link} />
        <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-700">Message that will be shared on WhatsApp</h3>
        <p className="rounded-xl bg-mist p-4 text-sm text-slate-700">{referralShareMessage(link, s.businessName)}</p>
      </section>
      <Notice className="mt-6">
        Your link only contains your referral code. People you refer never see your address or contact details.
        {s.referral.rewardsEnabled && s.referral.rewardDescription ? ` ${s.referral.rewardDescription} Rewards become eligible once the installation is confirmed.` : ''}
      </Notice>
    </>
  );
}
