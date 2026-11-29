import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';

const styles = {
  info: ['bg-brand-50 text-deep border-brand/20', Info],
  success: ['bg-emerald-50 text-emerald-800 border-emerald-200', CheckCircle2],
  warning: ['bg-amber-50 text-amber-900 border-amber-200', AlertTriangle],
  error: ['bg-red-50 text-red-800 border-red-200', XCircle],
} as const;

export function Notice({ tone = 'info', children, className = '' }: { tone?: keyof typeof styles; children: ReactNode; className?: string }) {
  const [cls, Icon] = styles[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border p-4 text-sm ${cls} ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
