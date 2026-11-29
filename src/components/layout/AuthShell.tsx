import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import { DotWaves } from '../visual/DotWaves';
import { isSupabaseConfigured } from '../../lib/supabase';

/**
 * Layout for login, create account and the other account pages:
 * the form sits on the left, and an animated field of blue and black dots flows to the right on a white background.
 */
export function AuthShell({ title, intro, children, wide }: { title: string; intro?: ReactNode; children: ReactNode; wide?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  // Go back to the previous page; if the visitor arrived here directly (e.g. from an email link), go to the website.
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/home'));
  return (
    <div className="relative min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,560px)_1fr] xl:grid-cols-[minmax(0,620px)_1fr]">
      {/* Animation: a band on top on phones, the whole right side on larger screens */}
      <div className="pointer-events-none h-40 sm:h-52 lg:sticky lg:top-0 lg:order-2 lg:h-dvh">
        <DotWaves />
      </div>
      <main className="relative z-10 -mt-10 rounded-t-3xl bg-white px-5 pb-12 pt-8 shadow-[0_-12px_40px_-24px_rgba(11,15,25,0.35)] sm:px-10 lg:order-1 lg:mt-0 lg:min-h-dvh lg:rounded-none lg:border-r lg:border-slate-100 lg:px-14 lg:pt-12 lg:shadow-none">
        <div className={`mx-auto ${wide ? 'max-w-xl' : 'max-w-md'}`}>
          <div className="mb-10 flex items-center justify-between gap-4">
            <Link to="/" className="inline-block">
              <Logo dark={false} />
            </Link>
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </button>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
          {intro && <p className="mt-2 text-slate-600">{intro}</p>}
          {!isSupabaseConfigured && (
            <Notice tone="warning" className="mt-5">
              Accounts are not available yet because the website has not been connected to its database yet.
            </Notice>
          )}
          <div className="mt-8">{children}</div>
          <p className="mt-10 text-center text-sm text-slate-500">
            <Link to="/home" className="hover:text-ink">Visit our website</Link>
            <span aria-hidden> · </span>
            <Link to="/privacy-policy" className="hover:text-ink">Privacy</Link>
            <span aria-hidden> · </span>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
