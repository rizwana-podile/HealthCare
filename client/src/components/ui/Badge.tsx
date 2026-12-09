const STATUS_COLORS: Record<string, string> = {
  Confirmed: 'bg-brand-50 text-brand-700 border-brand-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Dispensed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Admitted: 'bg-brand-50 text-brand-700 border-brand-200',
  'Checked In': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Consultation': 'bg-sky-50 text-sky-700 border-sky-200',
  'Sample Collected': 'bg-sky-50 text-sky-700 border-sky-200',
  Processing: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Ordered: 'bg-amber-50 text-amber-700 border-amber-200',
  Issued: 'bg-amber-50 text-amber-700 border-amber-200',
  'Partially Paid': 'bg-amber-50 text-amber-700 border-amber-200',
  'Low Stock': 'bg-amber-50 text-amber-700 border-amber-200',
  Occupied: 'bg-amber-50 text-amber-700 border-amber-200',
  Transferred: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Discharged: 'bg-slate-100 text-slate-700 border-slate-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  'No Show': 'bg-rose-50 text-rose-700 border-rose-200',
  Expired: 'bg-rose-50 text-rose-700 border-rose-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Refunded: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}
