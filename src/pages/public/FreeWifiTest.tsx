import { CalendarCheck, ClipboardCheck, MapPin, Signal } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section, SectionHeading } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { ButtonLink } from '../../components/ui/Button';
import { CtaBanner } from '../../components/sections/Blocks';
import { FaqList } from '../../components/sections/Faq';
import { useSettings } from '../../hooks/useSiteData';
import { serviceSchema } from '../../lib/schema';

export default function FreeWifiTest() {
  const s = useSettings();
  const steps = [
    { Icon: MapPin, t: 'Tell us where you are', d: 'Complete the quick availability form with your address.' },
    { Icon: CalendarCheck, t: 'Choose a date and time', d: 'Pick an available slot. Your booking is a request until our team confirms it.' },
    { Icon: Signal, t: 'On-site signal test', d: 'A technician tests the signal strength and internet availability at your property.' },
    { Icon: ClipboardCheck, t: 'Get your results', d: 'We explain the results and the options available to you. No obligation.' },
  ];
  const faqs = [
    { q: 'How much does the WiFi test cost?', a: 'Nothing. The test is completely free and there is no obligation to sign up.' },
    { q: 'Do I need to be home?', a: 'Yes, someone over 18 should be at the property so the technician can access the best testing positions.' },
    { q: 'Is my booking confirmed immediately?', a: 'Your booking is a request. Our team will contact you to confirm the date and time, or suggest an alternative if needed.' },
  ];
  return (
    <>
      <Seo pageKey="free-wifi-test" title="Free WiFi Signal Test" description={`Book a free, no-obligation WiFi signal test at your property with ${s.businessName}.`} jsonLd={serviceSchema(s, 'Free WiFi signal test')} />
      <PageHero eyebrow="Free WiFi testing" title="Book your free WiFi test" intro={s.content.freeTestText}>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/check-availability?book=1" size="lg">Book My Free Test</ButtonLink>
        </div>
        <div className="mt-8"><Breadcrumbs items={[{ label: 'Free WiFi test' }]} /></div>
      </PageHero>
      <Section>
        <SectionHeading eyebrow="The process" title="How the free test works" />
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ Icon, t, d }, i) => (
            <li key={t} className="card">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid size-11 place-items-center rounded-xl bg-brand text-white"><Icon className="size-5" aria-hidden /></div>
                <span className="text-sm font-semibold text-slate-400">Step {i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold">{t}</h3>
              <p className="mt-2 text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section muted>
        <SectionHeading title="Free test questions" />
        <FaqList faqs={faqs} />
      </Section>
      <CtaBanner title="Find out what signal you'll get" />
    </>
  );
}
