import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageTitle } from '../../components/layout/AppShell';
import { CheckboxField, TextArea, TextField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Notice } from '../../components/ui/Notice';
import { useAuth } from '../../hooks/useAuth';
import { call, friendlyError } from '../../lib/api';
import { requireSupabase } from '../../lib/supabase';

type Msg = { tone: 'success' | 'error'; text: string } | null;

export default function Account() {
  const { user, profile, refresh } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<Msg>(null);
  const [mkBusy, setMkBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState<Msg>(null);

  if (!profile || !user) return null;

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/[0-9]/.test(pw.next))
      return setPwMsg({ tone: 'error', text: 'Use at least 8 characters with letters and numbers.' });
    if (pw.next !== pw.confirm) return setPwMsg({ tone: 'error', text: 'New passwords do not match.' });
    setPwBusy(true);
    setPwMsg(null);
    try {
      const db = requireSupabase();
      const check = await db.auth.signInWithPassword({ email: user!.email!, password: pw.current });
      if (check.error) throw check.error;
      const { error } = await db.auth.updateUser({ password: pw.next });
      if (error) throw error;
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ tone: 'success', text: 'Your password has been changed.' });
    } catch (err) {
      setPwMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setPwBusy(false);
    }
  }

  async function setMarketing(value: boolean) {
    setMkBusy(true);
    try {
      await call('updateProfile', { firstName: profile!.firstName, surname: profile!.surname, phone: profile!.phone, ...profile!.address, marketingConsent: value });
      await refresh();
    } finally {
      setMkBusy(false);
    }
  }

  async function requestDeletion(e: FormEvent) {
    e.preventDefault();
    if (!confirmDelete) return setDelMsg({ tone: 'error', text: 'Please tick the box to confirm.' });
    setDelBusy(true);
    setDelMsg(null);
    try {
      await call('requestAccountDeletion', { reason });
      await refresh();
      setDelMsg({ tone: 'success', text: 'Your deletion request has been received. Our team will process it and confirm by email.' });
    } catch (err) {
      setDelMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setDelBusy(false);
    }
  }

  async function cancelDeletion() {
    setDelBusy(true);
    try {
      await call('cancelAccountDeletion', {});
      await refresh();
      setDelMsg({ tone: 'success', text: 'Your deletion request has been cancelled.' });
    } catch (err) {
      setDelMsg({ tone: 'error', text: friendlyError(err) });
    } finally {
      setDelBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="Account & privacy" />
      <form onSubmit={changePassword} className="card space-y-4" noValidate>
        <h2 className="text-lg font-semibold">Change password</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        </div>
        {pwMsg && <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>}
        <Button type="submit" variant="secondary" loading={pwBusy} disabled={!pw.current || !pw.next}>Update password</Button>
      </form>

      <section className="card mt-6 space-y-3">
        <h2 className="text-lg font-semibold">Marketing preferences</h2>
        <CheckboxField
          checked={Boolean(profile.marketingConsent)}
          disabled={mkBusy}
          onChange={(e) => setMarketing(e.target.checked)}
          label="Send me news and special offers from Freedom Wave. You can change this at any time."
        />
      </section>

      <section className="card mt-6 space-y-4">
        <h2 className="text-lg font-semibold">Log out</h2>
        <Button variant="ghost" className="border border-slate-200" onClick={() => { nav('/', { replace: true }); void requireSupabase().auth.signOut(); }}>Log out of this device</Button>
      </section>

      <section className="card mt-6 border-red-200">
        <h2 className="text-lg font-semibold text-red-700">Delete my account</h2>
        {profile.accountStatus === 'deletion_requested' ? (
          <div className="mt-3 space-y-4">
            <p className="text-slate-600">You have already asked for your account to be deleted. Changed your mind?</p>
            <Button variant="secondary" onClick={cancelDeletion} loading={delBusy}>Cancel deletion request</Button>
          </div>
        ) : (
          <form onSubmit={requestDeletion} className="mt-3 space-y-4" noValidate>
            <p className="text-slate-600">
              Under POPIA you can ask us to delete your account and personal information. Your referral link will stop working. Some records may be kept where
              the law requires it (for example, billing records).
            </p>
            <TextArea label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} />
            <CheckboxField checked={confirmDelete} onChange={(e) => setConfirmDelete(e.target.checked)} label="I understand that my account and referral link will be permanently deleted." />
            <Button type="submit" variant="danger" loading={delBusy}>Request account deletion</Button>
          </form>
        )}
        {delMsg && <Notice tone={delMsg.tone} className="mt-4">{delMsg.text}</Notice>}
      </section>
    </>
  );
}
