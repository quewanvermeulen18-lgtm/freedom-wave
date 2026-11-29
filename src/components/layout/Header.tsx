import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, UserRound, X } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { ButtonLink } from '../ui/Button';
import { useSettings } from '../../hooks/useSiteData';
import { useAuth } from '../../hooks/useAuth';

export const NAV_LINKS = [
  { to: '/packages', label: 'Packages' },
  { to: '/coverage', label: 'Coverage' },
  { to: '/free-wifi-test', label: 'Free WiFi Test' },
  { to: '/referral-programme', label: 'Refer & Earn' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const settings = useSettings();
  const { user, isAdmin } = useAuth();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  const accountTo = user ? (isAdmin ? '/admin' : '/dashboard') : '/login';
  const accountLabel = user ? 'My account' : 'Log in';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open ? 'border-b border-white/10 bg-ink/90 backdrop-blur-lg' : 'bg-transparent'
      }`}
    >
      <div className="container-fw flex h-16 items-center justify-between gap-4 sm:h-20">
        <Link to="/home" aria-label={`${settings.businessName} home`} className="shrink-0">
          <Logo name={settings.businessName} />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-2 text-sm font-medium transition ${isActive ? 'text-white bg-white/10' : 'text-slate-300 hover:text-white'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <Link to={accountTo} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-slate-300 hover:text-white">
            <UserRound className="size-4" aria-hidden /> {accountLabel}
          </Link>
          <ButtonLink to="/check-availability" size="sm" className="px-4 py-2">
            Check Availability
          </ButtonLink>
        </div>
        <button
          type="button"
          className="-mr-2 rounded-lg p-2 text-white lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/10 bg-ink lg:hidden">
          <nav aria-label="Mobile" className="container-fw flex flex-col gap-1 py-6">
            {[{ to: '/home', label: 'Home' }, ...NAV_LINKS].map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end
                className={({ isActive }) =>
                  `rounded-xl px-4 py-3 text-lg font-medium ${isActive ? 'bg-white/10 text-white' : 'text-slate-300'}`
                }
              >
                {l.label}
              </NavLink>
            ))}
            <div className="mt-6 grid gap-3">
              <ButtonLink to="/check-availability" size="lg">
                Check Availability
              </ButtonLink>
              <ButtonLink to="/free-wifi-test" variant="outline-light" size="lg">
                Book Your Free WiFi Test
              </ButtonLink>
              <ButtonLink to={accountTo} variant="ghost" size="lg" className="text-white hover:bg-white/5">
                <UserRound className="size-5" aria-hidden /> {accountLabel}
              </ButtonLink>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
