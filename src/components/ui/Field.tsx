import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
}

export function TextField({ label, error, hint, className = '', ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const isPassword = input.type === 'password';
  const [visible, setVisible] = useState(false);
  const field = (
    <input
      id={id}
      className={`input ${error ? 'input-error' : ''} ${isPassword ? 'pr-12' : ''}`}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
      {...input}
      type={isPassword && visible ? 'text' : input.type}
    />
  );
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {input.required && <span className="text-red-500" aria-hidden> *</span>}
      </label>
      {isPassword ? (
        <div className="relative">
          {field}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            aria-controls={id}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-brand"
          >
            {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
      ) : (
        field
      )}
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextArea({ label, error, hint, className = '', ...input }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {input.required && <span className="text-red-500" aria-hidden> *</span>}
      </label>
      <textarea id={id} rows={4} className={`input ${error ? 'input-error' : ''}`} aria-invalid={Boolean(error)} {...input} />
      {error ? <p className="mt-1.5 text-sm text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function SelectField({ label, error, className = '', children, ...input }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} className={`input ${error ? 'input-error' : ''}`} aria-invalid={Boolean(error)} {...input}>
        {children}
      </select>
      {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

export function CheckboxField({
  label,
  error,
  className = '',
  ...input
}: { label: ReactNode; error?: string; className?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" className="mt-1 size-4.5 shrink-0 rounded border-slate-300 accent-brand" aria-invalid={Boolean(error)} {...input} />
        <label htmlFor={id} className="text-sm leading-relaxed text-slate-700">{label}</label>
      </div>
      {error && <p className="mt-1.5 pl-7 text-sm text-red-600">{error}</p>}
    </div>
  );
}

/** Invisible field that real people never fill in. Bots that auto-fill every input are rejected server-side. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Leave this field empty
        <input type="text" name="company_website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}
