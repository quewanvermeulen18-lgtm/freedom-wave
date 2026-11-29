import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, orderBy, serverTimestamp, setDoc } from 'firebase/firestore';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageTitle } from '../../components/layout/AppShell';
import { DataTable, Drawer } from '../../components/admin/AdminUi';
import { ListEditor } from '../../components/admin/ListEditor';
import { Button } from '../../components/ui/Button';
import { CheckboxField, SelectField, TextArea, TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useCollection } from '../../hooks/useAdminData';
import { requireDb } from '../../lib/firebase';
import { friendlyError } from '../../lib/api';
import { COVERAGE_LABELS, COVERAGE_STATUSES, slugify, type CoverageStatus } from '../../../shared/domain';
import type { ServiceArea } from '../../../shared/settings';

export const AREA_SLUG_RE = /^(internet|wifi)-in-[a-z0-9]+(-[a-z0-9]+)*$/;
const BLANK: ServiceArea = { suburb: '', city: '', slug: '', coverageStatus: 'available', availableServices: [], published: false, seoTitle: '', seoDescription: '', localInfo: '', faqs: [] };

function AreaForm({ initial, id, all, onDone }: { initial: ServiceArea; id?: string; all: (ServiceArea & { id: string })[]; onDone: () => void }) {
  const [a, setA] = useState(initial);
  const [services, setServices] = useState(initial.availableServices.join('\n'));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (p: Partial<ServiceArea>) => setA((x) => ({ ...x, ...p, ...(p.suburb !== undefined && !slugTouched ? { slug: `internet-in-${slugify(p.suburb)}` } : {}) }));

  async function save() {
    setError('');
    if (!a.suburb.trim() || !a.city.trim()) return setError('Suburb and city are required.');
    if (!AREA_SLUG_RE.test(a.slug)) return setError('Page address must look like internet-in-florida or wifi-in-witpoortjie.');
    if (all.some((x) => x.slug === a.slug && x.id !== id)) return setError('Another area already uses this page address.');
    if (a.published && a.localInfo.trim().length < 80) return setError('Before publishing, add at least a short paragraph of real local information (80+ characters). Thin pages hurt SEO.');
    setBusy(true);
    try {
      const data = { ...a, suburb: a.suburb.trim(), city: a.city.trim(), availableServices: services.split('\n').map((s) => s.trim()).filter(Boolean), faqs: a.faqs.filter((f) => f.q && f.a), updatedAt: serverTimestamp() };
      if (id) await setDoc(doc(requireDb(), 'serviceAreas', id), data);
      else await addDoc(collection(requireDb(), 'serviceAreas'), data);
      onDone();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Suburb" required value={a.suburb} onChange={(e) => set({ suburb: e.target.value })} />
        <TextField label="City / town" required value={a.city} onChange={(e) => set({ city: e.target.value })} />
      </div>
      <TextField label="Page address" value={a.slug} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value.toLowerCase() }); }} hint={`yourdomain.co.za/${a.slug || 'internet-in-suburb'}`} />
      <SelectField label="Coverage status" value={a.coverageStatus} onChange={(e) => set({ coverageStatus: e.target.value as CoverageStatus })}>
        {COVERAGE_STATUSES.map((c) => <option key={c} value={c}>{COVERAGE_LABELS[c]}</option>)}
      </SelectField>
      <TextArea label="Available services (one per line)" rows={3} value={services} onChange={(e) => setServices(e.target.value)} />
      <TextArea label="Local information" rows={5} value={a.localInfo} onChange={(e) => set({ localInfo: e.target.value })} hint="Real, specific information about service in this area (leave a blank line between paragraphs). Shown on the area page." />
      <TextField label="SEO title" value={a.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder={`Internet in ${a.suburb || 'Suburb'}, ${a.city || 'City'}`} hint="Leave blank to use the default." />
      <TextArea label="SEO meta description" rows={2} value={a.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} hint={`${a.seoDescription.length}/160`} />
      <div>
        <p className="label">Area FAQs</p>
        <ListEditor items={a.faqs} onChange={(faqs) => set({ faqs })} fields={[{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', multiline: true }]} addLabel="Add FAQ" blank={{ q: '', a: '' }} />
      </div>
      <CheckboxField checked={a.published} onChange={(e) => set({ published: e.target.checked })} label="Published: show on the Coverage page, give it its own SEO page and include it in the sitemap. Only publish verified areas." />
      {error && <Notice tone="error">{error}</Notice>}
      <Button onClick={save} loading={busy}>Save area</Button>
    </div>
  );
}

export default function ServiceAreas() {
  const { items } = useCollection<ServiceArea>('serviceAreas', [orderBy('city'), orderBy('suburb')]);
  const [editing, setEditing] = useState<{ id?: string; data: ServiceArea } | null>(null);
  return (
    <>
      <PageTitle title="Service areas" intro="Coverage areas and their local SEO pages." actions={<Button size="sm" onClick={() => setEditing({ data: BLANK })}><Plus className="size-4" /> Add area</Button>} />
      <Notice className="mb-4">Only publish areas you have verified. Each published area gets one quality page (for example /internet-in-florida). Avoid creating many near-identical pages.</Notice>
      <DataTable minWidth={760} empty={items.length === 0} head={['Suburb', 'City', 'Coverage', 'Page', 'Published', '']}>
        {items.map((a) => (
          <tr key={a.id}>
            <td className="px-4 py-3 font-medium">{a.suburb}</td>
            <td className="px-4 py-3">{a.city}</td>
            <td className="px-4 py-3">{COVERAGE_LABELS[a.coverageStatus]}</td>
            <td className="px-4 py-3 font-mono text-xs">{a.published ? <Link className="inline-flex items-center gap-1 text-brand" to={`/${a.slug}`} target="_blank">/{a.slug} <ExternalLink className="size-3" /></Link> : `/${a.slug}`}</td>
            <td className="px-4 py-3"><StatusBadge status={a.published ? 'active' : 'Cancelled'} /></td>
            <td className="px-4 py-3">
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing({ id: a.id, data: a })} aria-label={`Edit ${a.suburb}`}><Pencil className="size-4" /></Button>
                <Button size="sm" variant="ghost" className="text-red-600" onClick={() => window.confirm(`Delete ${a.suburb}?`) && deleteDoc(doc(requireDb(), 'serviceAreas', a.id))} aria-label={`Delete ${a.suburb}`}><Trash2 className="size-4" /></Button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.data.suburb}` : 'New service area'}>
        {editing && <AreaForm initial={editing.data} id={editing.id} all={items} onDone={() => setEditing(null)} />}
      </Drawer>
    </>
  );
}
