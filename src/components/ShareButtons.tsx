import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { Button } from './ui/Button';
import { FacebookIcon, WhatsappIcon } from './ui/BrandIcons';
import { facebookShareUrl, referralShareMessage, whatsappShareUrl } from '../lib/referral';
import { useSettings } from '../hooks/useSiteData';

export function CopyButton({ text, label = 'Copy link', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for older browsers / non-secure contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button type="button" onClick={copy} className={className} aria-live="polite">
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? 'Copied!' : label}
    </Button>
  );
}

export function ShareButtons({ link }: { link: string }) {
  const s = useSettings();
  const message = referralShareMessage(link, s.businessName);
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CopyButton text={link} />
      <a className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-[15px] font-semibold text-[#073b1d] transition hover:bg-[#1fbd5a]" href={whatsappShareUrl(message)} target="_blank" rel="noopener noreferrer">
        <WhatsappIcon className="size-4" /> WhatsApp
      </a>
      <a className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1877F2] px-5 py-2.5 text-[15px] font-semibold text-white transition hover:bg-[#0f63d1]" href={facebookShareUrl(link)} target="_blank" rel="noopener noreferrer">
        <FacebookIcon className="size-4" /> Facebook
      </a>
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          if (canShare) navigator.share({ title: s.businessName, text: message, url: link }).catch(() => undefined);
          else window.location.href = `mailto:?subject=${encodeURIComponent(`Check out ${s.businessName}`)}&body=${encodeURIComponent(message)}`;
        }}
      >
        <Share2 className="size-4" aria-hidden /> {canShare ? 'More options' : 'Email'}
      </Button>
    </div>
  );
}
