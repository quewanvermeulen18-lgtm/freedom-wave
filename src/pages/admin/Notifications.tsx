import { PageTitle } from '../../components/layout/AppShell';
import { DataTable } from '../../components/admin/AdminUi';
import { Notice } from '../../components/ui/Notice';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCollection, recentFirst } from '../../hooks/useAdminData';
import { formatDate } from '../../lib/format';

interface N { event: string; audience: string; summary: string; status: string; reason?: string; deliveries?: Record<string, string>; createdAt?: { toDate: () => Date } }

export default function Notifications() {
  const { items } = useCollection<N>('notifications', recentFirst(300));
  return (
    <>
      <PageTitle title="Notifications" intro="Every business event the system has recorded." />
      <Notice className="mb-4">
        No WhatsApp, SMS or email provider is connected yet, so events are recorded here and marked <strong>skipped</strong>. Nothing is sent to customers until a
        provider is configured (see docs/NOTIFICATIONS.md).
      </Notice>
      <DataTable minWidth={800} empty={items.length === 0} head={['When', 'Event', 'For', 'Summary', 'Status']}>
        {items.map((n) => (
          <tr key={n.id}>
            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(n.createdAt, true)}</td>
            <td className="px-4 py-3 font-mono text-xs">{n.event}</td>
            <td className="px-4 py-3">{n.audience}</td>
            <td className="px-4 py-3">{n.summary}</td>
            <td className="px-4 py-3"><StatusBadge status={n.status} />{n.reason && <p className="mt-1 text-xs text-slate-500">{n.reason}</p>}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
