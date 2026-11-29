import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, MapPin } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { ButtonLink } from '../../components/ui/Button';
import { CtaBanner } from '../../components/sections/Blocks';
import { useServiceAreas, useSettings } from '../../hooks/useSiteData';
import { COVERAGE_LABELS, type CoverageStatus } from '../../../shared/domain';

const BADGE: Record<CoverageStatus, string> = {
  available: 'bg-emerald-50 text-emerald-700',
  limited: 'bg-amber-50 text-amber-800',
  coming_soon: 'bg-brand-50 text-deep',
  unavailable: 'bg-slate-100 text-slate-600',
};

export default function Coverage() {
  const { areas, loading } = useServiceAreas();
  const s = useSettings();
  const byCity = areas.reduce<Record<string, typeof areas>>((acc, a) => {
    (acc[a.city] ||= []).push(a);
    return acc;
  }, {});
  return (
    <>
      <Seo pageKey="coverage" title="Coverage Areas" description={`See where ${s.businessName} internet is available and check coverage at your address.`} />
      <PageHero eyebrow="Coverage" title="Where we connect" intro="These are the areas we currently serve. Coverage can vary from street to street, so the best way to know for sure is a free WiFi test at your property.">
        <div className="mt-6"><Breadcrumbs items={[{ label: 'Coverage areas' }]} /></div>
      </PageHero>
      <Section muted>
        {loading ? (
          <div className="flex justify-center py-12 text-slate-500"><Loader2 className="size-6 animate-spin" aria-label="Loading areas" /></div>
        ) : areas.length === 0 ? (
          <div className="card mx-auto max-w-2xl text-center">
            <MapPin className="mx-auto size-8 text-brand" aria-hidden />
            <h2 className="mt-3 text-xl font-semibold">Our coverage map is being updated</h2>
            <p className="mt-3 text-slate-600">Enter your address and our team will confirm whether Freedom Wave is available where you are.</p>
            <ButtonLink to="/check-availability" className="mt-6">Check Availability</ButtonLink>
          </div>
        ) : (
          <div className="space-y-10">
            {Object.entries(byCity).map(([city, list]) => (
              <div key={city}>
                <h2 className="mb-4 text-xl font-semibold">{city}</h2>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((a) => (
                    <li key={a.slug}>
                      <Link to={`/${a.slug}`} className="card flex items-center justify-between gap-3 p-5 transition hover:border-brand/40">
                        <span>
                          <span className="block font-medium text-ink">{a.suburb}</span>
                          <span className={`badge mt-1.5 ${BADGE[a.coverageStatus]}`}>{COVERAGE_LABELS[a.coverageStatus]}</span>
                        </span>
                        <ArrowRight className="size-4 text-brand" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="text-center text-slate-600">
              Don't see your suburb? <Link className="font-semibold text-brand" to="/check-availability">Check availability anyway</Link> and we'll let you know.
            </p>
          </div>
        )}
      </Section>
      <CtaBanner />
    </>
  );
}
