export function formatRand(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '';
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
}

type TsLike = { toDate: () => Date } | Date | string | number | null | undefined;
export function toDate(v: TsLike): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object' && 'toDate' in v) return v.toDate();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
export function formatDate(v: TsLike, withTime = false): string {
  const d = toDate(v);
  if (!d) return '—';
  return d.toLocaleString('en-ZA', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
}
