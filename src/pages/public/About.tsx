import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { CtaBanner, HowItWorks, WhyChoose } from '../../components/sections/Blocks';
import { useSettings } from '../../hooks/useSiteData';

export default function About() {
  const s = useSettings();
  return (
    <>
      <Seo pageKey="about" title="About Us" description={`Learn about ${s.businessName}, our approach to reliable internet and our free WiFi testing service.`} />
      <PageHero eyebrow="About us" title={s.content.aboutHeadline} intro={s.slogan}>
        <div className="mt-6"><Breadcrumbs items={[{ label: 'About us' }]} /></div>
      </PageHero>
      <Section>
        <div className="prose-fw mx-auto max-w-3xl text-lg">
          {s.content.aboutText.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </Section>
      <WhyChoose />
      <HowItWorks />
      <CtaBanner />
    </>
  );
}
