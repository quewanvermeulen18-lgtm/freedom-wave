import { PageTitle } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useTable, recentFirst } from '../../hooks/useAdminData';
import { useAuth } from '../../hooks/useAuth';
import { requireSupabase } from '../../lib/supabase';
import { formatDate } from '../../lib/format';

interface Message { name: string; email: string; phone: string | null; message: string; status: 'new' | 'handled'; createdAt?: string }

export default function Messages() {
  const { items, reload } = useTable<Message>('messages', recentFirst(500));
  const { user } = useAuth();
  const mark = async (id: string, status: 'new' | 'handled') => {
    await requireSupabase().from('messages').update({ status, handled_by: user?.email ?? null, handled_at: new Date().toISOString() }).eq('id', id);
    await reload();
  };
  return (
    <>
      <PageTitle title="Messages" intro="Contact form submissions." />
      {items.length === 0 && <p className="card text-center text-slate-500">No messages yet.</p>}
      <ul className="space-y-3">
        {items.map((m) => (
          <li key={m.id} className={`card ${m.status === 'new' ? 'border-brand/40' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{m.name}</p>
                <p className="text-sm text-slate-600">
                  <a className="text-brand" href={`mailto:${m.email}`}>{m.email}</a>
                  {m.phone && <> · <a className="text-brand" href={`tel:${m.phone}`}>{m.phone}</a></>} · {formatDate(m.createdAt, true)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={m.status === 'new' ? 'New Lead' : 'Completed'} />
                <Button size="sm" variant="ghost" className="border border-slate-200" onClick={() => mark(m.id, m.status === 'new' ? 'handled' : 'new')}>
                  {m.status === 'new' ? 'Mark handled' : 'Mark as new'}
                </Button>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line text-slate-700">{m.message}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
