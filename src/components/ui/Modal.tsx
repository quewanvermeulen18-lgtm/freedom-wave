import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Accessible modal built on the native <dialog> element (focus handling and Escape key come for free). */
export function Modal({ open, onClose, children, label, dismissable = true }: { open: boolean; onClose: () => void; children: ReactNode; label: string; dismissable?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissable) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-white/60 bg-white/90 p-0 text-ink shadow-[0_20px_60px_-30px_rgba(11,15,25,0.45)] backdrop-blur-md backdrop:bg-white/40 backdrop:backdrop-blur-[3px] open:animate-fade-up"
    >
      <div className="relative max-h-[90dvh] overflow-y-auto p-6 sm:p-8">
        {dismissable && (
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
            <X className="size-5" />
          </button>
        )}
        {children}
      </div>
    </dialog>
  );
}
