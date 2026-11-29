import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { TextArea, TextField } from '../ui/Field';
import { Button } from '../ui/Button';

type Field<T> = { key: keyof T & string; label: string; multiline?: boolean };

/** Edit an ordered list of small objects (FAQs, testimonials, feature cards...). */
export function ListEditor<T extends Record<string, string>>({ items, onChange, fields, addLabel, blank }: { items: T[]; onChange: (v: T[]) => void; fields: Field<T>[]; addLabel: string; blank: T }) {
  const update = (i: number, patch: Partial<T>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, d: number) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 p-4">
          <div className="grid gap-3">
            {fields.map((f) =>
              f.multiline ? (
                <TextArea key={f.key} label={f.label} rows={2} value={it[f.key]} onChange={(e) => update(i, { [f.key]: e.target.value } as Partial<T>)} />
              ) : (
                <TextField key={f.key} label={f.label} value={it[f.key]} onChange={(e) => update(i, { [f.key]: e.target.value } as Partial<T>)} />
              ),
            )}
          </div>
          <div className="mt-3 flex gap-1">
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="size-4" /></button>
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="size-4" /></button>
            <button type="button" className="ml-auto rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="size-4" /></button>
          </div>
        </div>
      ))}
      <Button type="button" size="sm" variant="ghost" className="border border-dashed border-slate-300" onClick={() => onChange([...items, { ...blank }])}><Plus className="size-4" /> {addLabel}</Button>
    </div>
  );
}
