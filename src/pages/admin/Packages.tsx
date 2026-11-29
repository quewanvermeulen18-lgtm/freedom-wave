import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, orderBy, serverTimestamp, setDoc } from 'firebase/firestore';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageTitle } from '../../components/layout/AppShell';
import { Drawer } from '../../components/admin/AdminUi';
import { Button } from '../../components/ui/Button';
import { CheckboxField, TextArea, TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCollection } from '../../hooks/useAdminData';
import { requireDb } from '../../lib/firebase';
import { friendlyError } from '../../lib/api';
import { formatRand } from '../../lib/format';
import type { InternetPackage } from '../../../shared/settings';

const BLANK: InternetPackage = { packageName: '', speed: '', monthlyPrice: null, description: '', features: [], active: false, sortOrder: 10 };

function PackageForm({ initial, id, onDone }: { initial: InternetPackage; id?: string; onDone: () => void }) {
  const [p, setP] = useState(initial);
  const [price, setPrice] = useState(initial.monthlyPrice === null ? '' : String(initial.monthlyPrice));
  const [features, setFeatures] = useState(initial.features.join('\n'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    if (!p.packageName.trim()) return setError('Package name is required.');
    const monthlyPrice = price.trim() === '' ? null : Number(price.replace(',', '.'));
    if (monthlyPrice !== null && (Number.isNaN(monthlyPrice) || monthlyPrice < 0)) return setError('Enter a valid price, or leave it blank to show "Contact us for pricing".');
    setBusy(true);
    try {
      const data = { ...p, packageName: p.packageName.trim(), monthlyPrice, features: features.split('\n').map((f) => f.trim()).filter(Boolean), sortOrder: Number(p.sortOrder) || 0, updatedAt: serverTimestamp() };
      if (id) await setDoc(doc(requireDb(), 'packages', id), data);
      else await addDoc(collection(requireDb(), 'packages'), data);
      onDone();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <TextField label="Package name" required value={p.packageName} onChange={(e) => setP({ ...p, packageName: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Speed" placeholder="e.g. 20 Mbps" value={p.speed} onChange={(e) => setP({ ...p, speed: e.target.value })} />
        <TextField label="Monthly price (Rand)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} hint='Leave blank to show "Contact us for pricing".' />
      </div>
      <TextArea label="Description" value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} />
      <TextArea label="Features (one per line)" rows={4} value={features} onChange={(e) => setFeatures(e.target.value)} />
      <TextField label="Display order" type="number" value={p.sortOrder} onChange={(e) => setP({ ...p, sortOrder: Number(e.target.value) })} hint="Lower numbers show first." />
      <CheckboxField checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} label="Active (shown on the website)" />
      {error && <Notice tone="error">{error}</Notice>}
      <Button onClick={save} loading={busy}>Save package</Button>
    </div>
  );
}

export default function Packages() {
  const { items } = useCollection<InternetPackage>('packages', [orderBy('sortOrder')]);
  const [editing, setEditing] = useState<{ id?: string; data: InternetPackage } | null>(null);
  return (
    <>
      <PageTitle title="Internet packages" intro="Only active packages appear on the website." actions={<Button size="sm" onClick={() => setEditing({ data: BLANK })}><Plus className="size-4" /> Add package</Button>} />
      {items.length === 0 && <Notice>No packages yet. The Packages page tells visitors that packages are coming soon and invites them to check availability.</Notice>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((p) => (
          <article key={p.id} className="card">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{p.packageName}</h2>
                <p className="text-sm text-brand">{p.speed}</p>
              </div>
              <StatusBadge status={p.active ? 'active' : 'Cancelled'} />
            </div>
            <p className="mt-3 text-xl font-semibold">{p.monthlyPrice === null ? 'Contact us for pricing' : `${formatRand(p.monthlyPrice)} /month`}</p>
            <p className="mt-2 line-clamp-3 text-sm text-slate-600">{p.description}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="ghost" className="border border-slate-200" onClick={() => setEditing({ id: p.id, data: p })}><Pencil className="size-4" /> Edit</Button>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => window.confirm(`Delete ${p.packageName}?`) && deleteDoc(doc(requireDb(), 'packages', p.id))}><Trash2 className="size-4" /> Delete</Button>
            </div>
          </article>
        ))}
      </div>
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit package' : 'New package'}>
        {editing && <PackageForm initial={editing.data} id={editing.id} onDone={() => setEditing(null)} />}
      </Drawer>
    </>
  );
}
