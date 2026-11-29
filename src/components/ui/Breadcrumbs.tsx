import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_URL } from '../../lib/supabase';

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items, dark = true }: { items: Crumb[]; dark?: boolean }) {
  const all = [{ label: 'Home', to: '/home' }, ...items];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.to ? { item: `${SITE_URL}${c.to}` } : {}),
    })),
  };
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className={`flex flex-wrap items-center gap-1 text-sm ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
        {all.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
            {c.to && i < all.length - 1 ? (
              <Link to={c.to} className={dark ? 'hover:text-white' : 'hover:text-ink'}>
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className={dark ? 'text-slate-200' : 'text-ink'}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </nav>
  );
}
