import { Loader2 } from 'lucide-react';

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center pt-20 text-slate-400">
      <Loader2 className="size-7 animate-spin" aria-label="Loading" />
    </div>
  );
}
