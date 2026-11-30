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
export function AuthShell({
  title,
  intro,
  children,
  wide,
  extraWide,
  eyebrow,
  topAction,
  showDatabaseNotice = true,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  /** Roomier panel for longer forms (the referral page's availability form). */
  extraWide?: boolean;
  /** Small label shown above the title, e.g. "Personal invitation". */
  eyebrow?: ReactNode;
  /** Replaces the Back button in the top-right corner of the panel; false shows nothing there. */
  topAction?: ReactNode | false;
  showDatabaseNotice?: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  // Go back to the previous page; if the visitor arrived here directly (e.g. from an email link), go to the login page.
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));
  return (
    <div className="relative min-h-dvh bg-white">
      {/* The animation fills the whole screen and moves behind the see-through sign-in panel */}
      <div className="pointer-events-none fixed inset-0">
        <DotWaves />
      </div>
      <main className={`relative z-10 min-h-dvh px-5 pb-12 pt-8 sm:px-10 lg:px-14 lg:pt-12 ${extraWide ? 'lg:w-[720px] xl:w-[780px]' : 'lg:w-[560px] xl:w-[620px]'}`}>
        <div
          className={`mx-auto rounded-3xl border border-white/60 p-6 shadow-[0_20px_60px_-30px_rgba(11,15,25,0.35)] sm:p-8 ${extraWide ? 'bg-white/80 backdrop-blur-md' : 'bg-white/25 backdrop-blur-[3px]'} ${extraWide ? 'max-w-2xl' : wide ? 'max-w-xl' : 'max-w-md'}`}
        >
          <div className="mb-10 flex items-center justify-between gap-4">
            <Link to="/" className="inline-block">
              <Logo dark={false} />
            </Link>
            {topAction === false ? null : topAction ?? (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/70 px-4 py-2 text-sm font-medium text-ink hover:bg-white"
              >
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </button>
            )}
          </div>
          {eyebrow && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-sm font-medium text-ink">{eyebrow}</p>
          )}
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
          {intro && <p className="mt-2 text-slate-600">{intro}</p>}
          {showDatabaseNotice && !isSupabaseConfigured && (
            <Notice tone="warning" className="mt-5">
              Accounts are not available yet because the website has not been connected to its database yet.
            </Notice>
          )}
          <div className="mt-8">{children}</div>
          <p className="mt-10 text-center text-sm text-slate-600">
            <Link to="/privacy-policy" className="hover:text-ink">Privacy</Link>
            <span aria-hidden> · </span>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
