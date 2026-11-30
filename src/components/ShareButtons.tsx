import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from './ui/Button';
import { WhatsappIcon } from './ui/BrandIcons';
import { referralShareMessage, whatsappShareUrl } from '../lib/referral';
import { useSettings } from '../hooks/useSiteData';
import { call } from '../lib/api';

/** Tells the server the customer shared their link, so the admin can see it. Never blocks the share itself. */
function trackShare(channel: 'whatsapp' | 'copy') {
  call('trackShare', { channel }).catch(() => undefined);
}

export function CopyButton({ text, label = 'Copy link', className = '', onCopied }: { text: string; label?: string; className?: string; onCopied?: () => void }) {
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
    onCopied?.();
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button type="button" onClick={copy} className={className} aria-live="polite">
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? 'Copied!' : label}
    </Button>
  );
}

/** The two ways to share a referral link: WhatsApp and Copy link. */
export function ShareButtons({ link }: { link: string }) {
  const s = useSettings();
  const message = referralShareMessage(link, s.businessName);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <a
        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-[15px] font-semibold text-[#073b1d] transition hover:bg-[#1fbd5a]"
        href={whatsappShareUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackShare('whatsapp')}
      >
        <WhatsappIcon className="size-4" /> Send on WhatsApp
      </a>
      <CopyButton text={link} onCopied={() => trackShare('copy')} />
    </div>
  );
}
