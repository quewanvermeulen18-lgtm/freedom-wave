import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { ContactBlock } from '../../components/sections/Blocks';

// Phase 1 placeholder. Replaced by the full lead capture + booking flow in Phase 3.
export default function CheckAvailability() {
  return (
    <>
      <Seo pageKey="check-availability" title="Check Availability" />
      <PageHero eyebrow="Check availability" title="Is Freedom Wave available at your address?" />
      <Section muted>
        <p className="text-center text-slate-600">The availability form is being set up. Please contact us in the meantime.</p>
      </Section>
      <ContactBlock />
    </>
  );
}
