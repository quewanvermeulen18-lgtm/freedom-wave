const TONES: Record<string, string> = {
  // positive
  Installed: 'bg-emerald-50 text-emerald-700',
  Completed: 'bg-emerald-50 text-emerald-700',
  'Test Completed': 'bg-emerald-50 text-emerald-700',
  Confirmed: 'bg-sky-50 text-sky-700',
  'Test Confirmed': 'bg-sky-50 text-sky-700',
  Eligible: 'bg-emerald-50 text-emerald-700',
  Approved: 'bg-sky-50 text-sky-700',
  Paid: 'bg-emerald-100 text-emerald-800',
  active: 'bg-emerald-50 text-emerald-700',
  available: 'bg-emerald-50 text-emerald-700',
  // in progress
  Requested: 'bg-amber-50 text-amber-800',
  'Test Requested': 'bg-amber-50 text-amber-800',
  Rescheduled: 'bg-amber-50 text-amber-800',
  Pending: 'bg-amber-50 text-amber-800',
  'Installation Pending': 'bg-amber-50 text-amber-800',
  'Test Booked': 'bg-amber-50 text-amber-800',
  Contacted: 'bg-indigo-50 text-indigo-700',
  Interested: 'bg-indigo-50 text-indigo-700',
  'Interested - No Booking Yet': 'bg-indigo-50 text-indigo-700',
  'New Lead': 'bg-brand-50 text-deep',
  'Enquiry Received': 'bg-brand-50 text-deep',
  queued: 'bg-amber-50 text-amber-800',
  sent: 'bg-emerald-50 text-emerald-700',
  // negative
  Cancelled: 'bg-slate-100 text-slate-600',
  'Not Interested': 'bg-slate-100 text-slate-600',
  Unreachable: 'bg-slate-100 text-slate-600',
  'Not Converted': 'bg-slate-100 text-slate-600',
  Rejected: 'bg-red-50 text-red-700',
  suspended: 'bg-red-50 text-red-700',
  deletion_requested: 'bg-red-50 text-red-700',
  skipped: 'bg-slate-100 text-slate-600',
  failed: 'bg-red-50 text-red-700',
};

const LABELS: Record<string, string> = { deletion_requested: 'Deletion requested', active: 'Active', suspended: 'Suspended', None: 'Not booked' };

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) return <span className="text-slate-400">—</span>;
  return <span className={`badge whitespace-nowrap ${TONES[status] ?? 'bg-slate-100 text-slate-600'}`}>{LABELS[status] ?? status}</span>;
}
