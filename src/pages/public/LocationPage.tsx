import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { CheckCircle2, Loader2, MapPin } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section, SectionHeading } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { ButtonLink } from '../../components/ui/Button';
import { FaqList } from '../../components/sections/Faq';
import { CtaBanner, FreeTestBlock } from '../../components/sections/Blocks';
import { useServiceAreas, useSettings } from '../../hooks/useSiteData';
import { db } from '../../lib/firebase';
import { localBusinessSchema, serviceSchema } from '../../lib/schema';
import { COVERAGE_LABELS } from '../../../shared/domain';
import type { ServiceArea } from '../../../shared/settings';
import NotFound from './NotFound';

/** Matches the only URL shapes used for local SEO pages, e.g. /internet-in-florida or /wifi-in-witpoortjie. */
export const LOCATION_SLUG = /^(internet|wifi)-in-[a-z0-9]+(-[a-z0-9]+)*$/;

export default function LocationPage() {
  const { slug = '' } = useParams();
  const s = useSettings();
  const { areas } = useServiceAreas();
  const [area, setArea] = useState<ServiceArea | null | undefined>(undefined);

  useEffect(() => {
    if (!LOCATION_SLUG.test(slug) || !db) {
      setArea(null);
      return;
    }
    setArea(undefined);
    getDocs(query(collection(db, 'serviceAreas'), where('slug', '==', slug), where('published', '==', true), limit(1)))
      .then((snap) => setArea(snap.empty ? null : (snap.docs[0].data() as ServiceArea)))
      .catch(() => setArea(null));
  }, [slug]);

  if (area === undefined) return <div className="flex min-h-[70vh] items-center justify-center pt-20 text-slate-400"><Loader2 className="size-7 animate-spin" aria-label="Loading" /></div>;
  if (area === null) return <NotFound />;

  const kind = slug.startsWith('wifi') ? 'WiFi' : 'Internet';
  const title = area.seoTitle || `${kind} in ${area.suburb}, ${area.city}`;
  const description =
    area.seoDescription ||
    `${s.businessName} ${kind.toLowerCase()} in ${area.suburb}, ${area.city}. Check availability at your address and book a free WiFi signal test.`;
  const nearby = areas.filter((a) => a.slug !== area.slug && a.city === area.city).slice(0, 6);
  const faqs = area.faqs?.length
    ? area.faqs
    : [
        { q: `Is ${s.businessName} available in ${area.suburb}?`, a: `Coverage in ${area.suburb} is currently listed as: ${COVERAGE_LABELS[area.coverageStatus]}. Availability can differ between streets, so check your exact address or book a free WiFi test.` },
        { q: `How do I get connected in ${area.suburb}?`, a: 'Submit the availability form with your address. Our team will confirm availability and can arrange a free on-site WiFi signal test.' },
      ];

  return (
    <>
      <Seo title={title} description={description} path={`/${area.slug}`} jsonLd={[localBusinessSchema(s, [area]), serviceSchema(s, `${kind} service`, area)]} />
      <PageHero eyebrow={`${area.city}`} title={`${kind} in ${area.suburb}`} intro={description}>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <span className="badge bg-white/10 text-white"><MapPin className="size-3.5" /> {COVERAGE_LABELS[area.coverageStatus]}</span>
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink to={`/check-availability?from=location-page`} size="lg">Check availability in {area.suburb}</ButtonLink>
          <ButtonLink to="/check-availability?book=1&from=location-page" size="lg" variant="outline-light">Book a free WiFi test</ButtonLink>
        </div>
        <div className="mt-8"><Breadcrumbs items={[{ label: 'Coverage areas', to: '/coverage' }, { label: `${area.suburb}` }]} /></div>
      </PageHero>
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div className="prose-fw">
            <h2>{s.businessName} in {area.suburb}</h2>
            {(area.localInfo || '').split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <aside className="card h-fit">
            <h2 className="text-lg font-semibold">Available services in {area.suburb}</h2>
            {area.availableServices?.length ? (
              <ul className="mt-4 space-y-2">
                {area.availableServices.map((svc) => <li key={svc} className="flex gap-2"><CheckCircle2 className="size-5 shrink-0 text-brand" aria-hidden />{svc}</li>)}
              </ul>
            ) : (
              <p className="mt-3 text-slate-600">Contact us to find out which services are available at your address.</p>
            )}
            <div className="mt-6 grid gap-2">
              <ButtonLink to="/packages" variant="secondary">View packages</ButtonLink>
              <ButtonLink to="/check-availability?from=location-page" variant="ghost" className="border border-slate-200">Check my address</ButtonLink>
            </div>
          </aside>
        </div>
      </Section>
      <Section muted>
        <SectionHeading title={`${kind} in ${area.suburb}: FAQs`} />
        <FaqList faqs={faqs} />
      </Section>
      <FreeTestBlock />
      {nearby.length > 0 && (
        <Section>
          <SectionHeading title={`Other areas we serve in ${area.city}`} />
          <ul className="flex flex-wrap justify-center gap-3">
            {nearby.map((a) => <li key={a.slug}><Link to={`/${a.slug}`} className="badge bg-brand-50 px-4 py-2 text-sm text-deep hover:bg-brand hover:text-white">Internet in {a.suburb}</Link></li>)}
            <li><Link to="/coverage" className="badge bg-slate-100 px-4 py-2 text-sm text-slate-700">All coverage areas</Link></li>
          </ul>
        </Section>
      )}
      <CtaBanner title={`Ready for better internet in ${area.suburb}?`} />
    </>
  );
}
