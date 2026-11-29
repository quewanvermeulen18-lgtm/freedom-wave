import { useState } from 'react';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable } from '../../components/admin/AdminUi';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { useCollection, type Staff } from '../../hooks/useAdminData';
import { requireDb } from '../../lib/firebase';
import { call, friendlyError } from '../../lib/api';

export default function Team() {
  const { items: staff } = useCollection<Staff>('staff');
  const { items: admins } = useCollection<{ email: string; admin: boolean }>('admins');
  const [s, setS] = useState({ name: '', role: '', phone: '', email: '' });
  const [adminEmail, setAdminEmail] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState('');

  async function addStaff() {
    if (s.name.trim().length < 2) return setMsg({ tone: 'error', text: 'Enter a name.' });
    setBusy('staff');
    try {
      await addDoc(collection(requireDb(), 'staff'), { ...s, name: s.name.trim(), active: true });
      setS({ name: '', role: '', phone: '', email: '' });
      setMsg({ tone: 'success', text: 'Staff member added.' });
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }
  async function setAdmin(email: string, admin: boolean) {
    setBusy('admin');
    setMsg(null);
    try {
      await call('adminSetAdmin', { email, admin });
      setMsg({ tone: 'success', text: admin ? `${email} is now an administrator. They need to log out and in again.` : `Admin access removed for ${email}.` });
      setAdminEmail('');
    } catch (err) {
      setMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <PageTitle title="Team & admins" />
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <section className="card mb-6 space-y-4">
        <h2 className="text-lg font-semibold">Staff (for assigning leads)</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <TextField label="Name" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
          <TextField label="Role" placeholder="Technician, Sales…" value={s.role} onChange={(e) => setS({ ...s, role: e.target.value })} />
          <TextField label="Phone" value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} />
          <TextField label="Email" value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} />
        </div>
        <Button size="sm" onClick={addStaff} loading={busy === 'staff'}>Add staff member</Button>
        <DataTable minWidth={600} empty={staff.length === 0} head={['Name', 'Role', 'Phone', 'Email', 'Active']}>
          {staff.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3 font-medium">{m.name}</td>
              <td className="px-4 py-3">{m.role}</td>
              <td className="px-4 py-3">{m.phone}</td>
              <td className="px-4 py-3">{m.email}</td>
              <td className="px-4 py-3">
                <input type="checkbox" className="size-4 accent-brand" checked={m.active} onChange={(e) => updateDoc(doc(requireDb(), 'staff', m.id), { active: e.target.checked })} aria-label={`${m.name} active`} />
              </td>
            </tr>
          ))}
        </DataTable>
      </section>
      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Administrators</h2>
        <p className="text-sm text-slate-600">Give admin access to someone who already has an account on the website. Admins can see all leads and customer information.</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <TextField className="sm:w-80" label="Their account email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
          <Button size="sm" onClick={() => setAdmin(adminEmail, true)} loading={busy === 'admin'} disabled={!adminEmail}>Make admin</Button>
        </div>
        {admins.filter((a) => a.admin).length > 0 && (
          <ul className="divide-y divide-slate-100 text-sm">
            {admins.filter((a) => a.admin).map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2">
                {a.email}
                <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setAdmin(a.email, false)}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
