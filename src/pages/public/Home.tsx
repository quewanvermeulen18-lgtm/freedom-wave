import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { ButtonLink } from '../../components/ui/Button';
import { HeroIllustration } from '../../components/illustrations/HeroIllustration';
import { ContactBlock, CtaBanner, FreeTestBlock, HowItWorks, ReferralTeaser, Services, Testimonials, WhyChoose } from '../../components/sections/Blocks';
import { FaqList } from '../../components/sections/Faq';
import { Section, SectionHeading } from '../../components/ui/Section';
import { useServiceAreas, useSettings } from '../../hooks/useSiteData';
import { localBusinessSchema } from '../../lib/schema';

export default function Home() {
  const s = useSettings();
  const { areas } = useServiceAreas();
  return (
    <>
      <Seo pageKey="home" title={s.seo.defaultTitle} description={s.seo.defaultDescription} jsonLd={localBusinessSchema(s, areas)} />
      <section className="bg-hero relative overflow-hidden pb-16 pt-28 text-white sm:pb-24 sm:pt-36">
        <div className="container-fw grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div className="animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-200">
              <span className="relative flex size-2">
                <span className="animate-ring absolute inline-flex size-full rounded-full bg-brand" />
                <span className="relative inline-flex size-2 rounded-full bg-brand" />
              </span>
              {s.slogan}
            </p>
            <h1 className="text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-6xl">
              {s.content.heroHeadline.split('. ').length > 1 ? (
                <>
                  {s.content.heroHeadline.split('. ')[0]}.{' '}
                  <span className="text-gradient">{s.content.heroHeadline.split('. ').slice(1).join('. ')}</span>
                </>
              ) : (
                s.content.heroHeadline
              )}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">{s.content.heroText}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/check-availability" size="lg">
                Check Availability <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink to="/check-availability?book=1" variant="outline-light" size="lg">
                Book Your Free WiFi Test
              </ButtonLink>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              {['Free on-site WiFi test', 'Local support', 'No obligation'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-brand" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          <HeroIllustration className="mx-auto w-full max-w-lg" />
        </div>
      </section>
      <WhyChoose />
      <Services />
      <HowItWorks />
      <FreeTestBlock />
      <ReferralTeaser />
      <Testimonials />
      <Section id="faq">
        <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
        <FaqList faqs={s.content.faqs} />
      </Section>
      <ContactBlock />
      <CtaBanner />
    </>
  );
}
