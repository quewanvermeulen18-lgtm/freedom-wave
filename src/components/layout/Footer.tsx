import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { FacebookIcon, InstagramIcon, LinkedinIcon, TiktokIcon, WhatsappIcon, XIcon, YoutubeIcon } from '../ui/BrandIcons';
import { Logo } from '../ui/Logo';
import { useServiceAreas, useSettings } from '../../hooks/useSiteData';
import { telLink, whatsappLink } from '../../lib/contact';

export function Footer() {
  const s = useSettings();
  const { areas } = useServiceAreas();
  const wa = whatsappLink(s.contact.whatsapp);
  const socials = [
    { href: s.social.facebook, label: 'Facebook', Icon: FacebookIcon },
    { href: s.social.instagram, label: 'Instagram', Icon: InstagramIcon },
    { href: s.social.tiktok, label: 'TikTok', Icon: TiktokIcon },
    { href: s.social.x, label: 'X', Icon: XIcon },
    { href: s.social.linkedin, label: 'LinkedIn', Icon: LinkedinIcon },
    { href: s.social.youtube, label: 'YouTube', Icon: YoutubeIcon },
  ].filter((x) => x.href);

  return (
    <footer className="bg-ink text-slate-300">
      <div className="container-fw grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo name={s.businessName} />
          <p className="mt-4 max-w-xs text-sm">{s.slogan}</p>
          {socials.length > 0 && (
            <ul className="mt-5 flex gap-2">
              {socials.map(({ href, label, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="grid size-9 place-items-center rounded-full bg-white/5 text-slate-300 transition hover:bg-brand hover:text-white"
                  >
                    <Icon className="size-4" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Internet</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-white" to="/packages">Internet packages</Link></li>
            <li><Link className="hover:text-white" to="/coverage">Coverage areas</Link></li>
            <li><Link className="hover:text-white" to="/check-availability">Check availability</Link></li>
            <li><Link className="hover:text-white" to="/free-wifi-test">Free WiFi test</Link></li>
            {areas.slice(0, 6).map((a) => (
              <li key={a.slug}><Link className="hover:text-white" to={`/${a.slug}`}>Internet in {a.suburb}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Company</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-white" to="/about">About us</Link></li>
            <li><Link className="hover:text-white" to="/referral-programme">Referral programme</Link></li>
            <li><Link className="hover:text-white" to="/contact">Contact us</Link></li>
            <li><Link className="hover:text-white" to="/login">Customer login</Link></li>
            <li><Link className="hover:text-white" to="/privacy-policy">Privacy policy</Link></li>
            <li><Link className="hover:text-white" to="/terms">Terms &amp; conditions</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">Get in touch</h2>
          <ul className="space-y-3 text-sm">
            {s.contact.phone && (
              <li><a className="flex gap-2.5 hover:text-white" href={telLink(s.contact.phone)}><Phone className="size-4 shrink-0 text-brand" aria-hidden />{s.contact.phone}</a></li>
            )}
            {wa && (
              <li><a className="flex gap-2.5 hover:text-white" href={wa} target="_blank" rel="noopener noreferrer"><WhatsappIcon className="size-4 shrink-0 text-brand" />WhatsApp us</a></li>
            )}
            {s.contact.email && (
              <li><a className="flex gap-2.5 break-all hover:text-white" href={`mailto:${s.contact.email}`}><Mail className="size-4 shrink-0 text-brand" aria-hidden />{s.contact.email}</a></li>
            )}
            {s.contact.address && (
              <li className="flex gap-2.5"><MapPin className="size-4 shrink-0 text-brand" aria-hidden /><span className="whitespace-pre-line">{s.contact.address}</span></li>
            )}
            {s.contact.hours && (
              <li className="flex gap-2.5"><Clock className="size-4 shrink-0 text-brand" aria-hidden /><span className="whitespace-pre-line">{s.contact.hours}</span></li>
            )}
            {!s.contact.phone && !s.contact.email && !wa && (
              <li><Link className="hover:text-white" to="/contact">Send us a message</Link></li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-fw flex flex-col gap-2 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {s.businessName}. All rights reserved.</p>
          <p>We process personal information in line with POPIA.</p>
        </div>
      </div>
    </footer>
  );
}
