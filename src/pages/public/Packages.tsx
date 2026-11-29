import { Check, Loader2 } from 'lucide-react';
import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { ButtonLink } from '../../components/ui/Button';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { CtaBanner, FreeTestBlock } from '../../components/sections/Blocks';
import { usePackages, useSettings } from '../../hooks/useSiteData';
import { formatRand } from '../../lib/format';
import { serviceSchema } from '../../lib/schema';

export default function Packages() {
  const { packages, loading } = usePackages();
  const s = useSettings();
  const offers = packages
    .filter((p) => p.monthlyPrice !== null && p.monthlyPrice !== undefined)
    .map((p) => ({ '@type': 'Offer', name: p.packageName, price: p.monthlyPrice, priceCurrency: 'ZAR', description: p.description }));
  return (
    <>
      <Seo
        pageKey="packages"
        title="Internet Packages"
        description={`Compare ${s.businessName} internet packages and monthly prices, then check availability at your address.`}
        jsonLd={offers.length ? { ...serviceSchema(s, 'Internet service'), offers } : serviceSchema(s, 'Internet service')}
      />
      <PageHero eyebrow="Packages" title="Internet packages" intro="Choose the connection that fits your home or business. Availability depends on your address, so check availability or book a free WiFi test first.">
        <div className="mt-6"><Breadcrumbs items={[{ label: 'Internet packages' }]} /></div>
      </PageHero>
      <Section muted>
        {loading ? (
          <div className="flex justify-center py-12 text-slate-500"><Loader2 className="size-6 animate-spin" aria-label="Loading packages" /></div>
        ) : packages.length === 0 ? (
          <div className="card mx-auto max-w-2xl text-center">
            <h2 className="text-xl font-semibold">Packages coming soon</h2>
            <p className="mt-3 text-slate-600">
              Our current packages and prices will be listed here shortly. In the meantime, check availability at your address and our team will share the options that are available to you.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/check-availability">Check Availability</ButtonLink>
              <ButtonLink to="/contact" variant="ghost">Contact us</ButtonLink>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {packages.map((p, i) => (
              <article key={p.id} className={`card flex flex-col ${i === 1 ? 'ring-2 ring-brand' : ''}`}>
                <h2 className="text-xl font-semibold">{p.packageName}</h2>
                {p.speed && <p className="mt-1 font-medium text-brand">{p.speed}</p>}
                <p className="mt-5">
                  {p.monthlyPrice !== null && p.monthlyPrice !== undefined ? (
                    <>
                      <span className="font-display text-4xl font-semibold text-ink">{formatRand(p.monthlyPrice)}</span>
                      <span className="text-slate-500"> /month</span>
                    </>
                  ) : (
                    <span className="text-lg font-semibold text-ink">Contact us for pricing</span>
                  )}
                </p>
                {p.description && <p className="mt-4 text-slate-600">{p.description}</p>}
                {p.features?.length > 0 && (
                  <ul className="mt-5 space-y-2 text-sm">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-brand" aria-hidden />{f}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto pt-7">
                  <ButtonLink to={`/check-availability?package=${encodeURIComponent(p.packageName)}`} className="w-full">Check availability</ButtonLink>
                </div>
              </article>
            ))}
          </div>
        )}
      </Section>
      <FreeTestBlock />
      <CtaBanner />
    </>
  );
}
