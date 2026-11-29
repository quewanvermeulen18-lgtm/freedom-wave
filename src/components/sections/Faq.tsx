import { ChevronDown } from 'lucide-react';

export function FaqList({ faqs, withSchema = true }: { faqs: { q: string; a: string }[]; withSchema?: boolean }) {
  if (!faqs.length) return null;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  return (
    <div className="mx-auto max-w-3xl divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
      {faqs.map((f, i) => (
        <details key={i} className="group p-5 sm:p-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-left font-medium text-ink">
            {f.q}
            <ChevronDown className="mt-0.5 size-5 shrink-0 text-brand transition group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">{f.a}</p>
        </details>
      ))}
      {withSchema && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </div>
  );
}
