import type { DocumentData, Transaction } from 'firebase-admin/firestore';
import { db, FieldValue } from './util';
import { getSiteSettings } from './settings';
import type { BookingStatus, InstallationStatus, LeadStatus, ReferralStatus } from './shared/domain';

export interface Actor {
  uid: string;
  email: string;
}

export function referralStatusFor(lead: { leadStatus: LeadStatus; bookingStatus: BookingStatus; installationStatus: InstallationStatus }): ReferralStatus {
  if (lead.installationStatus === 'Installed') return 'Installed';
  if (lead.leadStatus === 'Not Interested' || lead.leadStatus === 'Unreachable' || lead.installationStatus === 'Cancelled') return 'Not Converted';
  if (lead.bookingStatus === 'Completed') return 'Test Completed';
  if (['Requested', 'Confirmed', 'Rescheduled'].includes(lead.bookingStatus)) return 'Test Booked';
  return 'Enquiry Received';
}

/** Installation status implied by a lead status change (undefined = leave unchanged). */
function installationFor(status: LeadStatus): InstallationStatus | undefined {
  if (status === 'Installation Pending') return 'Pending';
  if (status === 'Installed') return 'Installed';
  return undefined;
}

export interface LeadChange {
  leadStatus?: LeadStatus;
  bookingStatus?: BookingStatus;
  installationStatus?: InstallationStatus;
  currentBookingId?: string | null;
  assignedTo?: string | null;
  note?: string | null;
  historyType?: string;
}

/**
 * The single place where a lead's workflow state changes. Inside the caller's transaction it:
 * updates the lead, writes a timestamped history entry naming who made the change, keeps the customer-facing
 * referral record in sync, maintains the installations record, and makes a referral reward eligible only once
 * an administrator marks the installation as completed.
 * Returns the notification events the caller should queue after the transaction commits.
 */
export async function applyLeadChange(tx: Transaction, leadId: string, change: LeadChange, actor: Actor | 'website'): Promise<{ lead: DocumentData; events: string[] }> {
  const leadRef = db.collection('leads').doc(leadId);
  const snap = await tx.get(leadRef);
  if (!snap.exists) throw new Error(`Lead ${leadId} not found`);
  const before = snap.data()!;
  const rewardRef = db.collection('rewards').doc(leadId);
  const rewardSnap = before.referredByUid ? await tx.get(rewardRef) : null;
  const settings = await getSiteSettings();

  const next = {
    leadStatus: (change.leadStatus ?? before.leadStatus) as LeadStatus,
    bookingStatus: (change.bookingStatus ?? before.bookingStatus) as BookingStatus,
    installationStatus: (change.installationStatus ?? before.installationStatus) as InstallationStatus,
  };
  if (change.leadStatus && !change.installationStatus) {
    const inst = installationFor(change.leadStatus);
    if (inst) next.installationStatus = inst;
  }
  const events: string[] = [];
  const by = actor === 'website' ? 'website' : actor.email;

  const update: DocumentData = { ...next, updatedAt: FieldValue.serverTimestamp() };
  if (change.currentBookingId !== undefined) update.currentBookingId = change.currentBookingId;
  if (change.assignedTo !== undefined) update.assignedTo = change.assignedTo;
  tx.update(leadRef, update);

  const statusChanged = next.leadStatus !== before.leadStatus;
  if (statusChanged || change.note || change.assignedTo !== undefined || next.bookingStatus !== before.bookingStatus || next.installationStatus !== before.installationStatus) {
    tx.set(leadRef.collection('history').doc(), {
      type: change.historyType ?? (statusChanged ? 'status' : change.note ? 'note' : 'update'),
      fromStatus: before.leadStatus,
      toStatus: next.leadStatus,
      bookingStatus: next.bookingStatus,
      installationStatus: next.installationStatus,
      assignedTo: change.assignedTo ?? null,
      note: change.note ?? null,
      by,
      byUid: actor === 'website' ? null : actor.uid,
      at: FieldValue.serverTimestamp(),
    });
  }

  // Installation record
  if (next.installationStatus !== before.installationStatus && next.installationStatus !== 'Not Started') {
    tx.set(
      db.collection('installations').doc(leadId),
      {
        installationId: leadId,
        leadId,
        installationStatus: next.installationStatus,
        updatedBy: by,
        updatedAt: FieldValue.serverTimestamp(),
        ...(next.installationStatus === 'Installed' ? { completedAt: FieldValue.serverTimestamp() } : {}),
      },
      { merge: true },
    );
    if (next.installationStatus === 'Installed') events.push('installation.completed');
  }

  // Customer-facing referral record (no personal contact data)
  if (before.referredByUid) {
    tx.update(db.collection('referrals').doc(leadId), { ...next, referralStatus: referralStatusFor(next), updatedAt: FieldValue.serverTimestamp() });
    // Rewards only become eligible when an admin confirms the installation.
    if (next.installationStatus === 'Installed' && before.installationStatus !== 'Installed' && settings.referral.rewardsEnabled && !rewardSnap?.exists) {
      tx.create(rewardRef, {
        rewardId: leadId,
        customerUid: before.referredByUid,
        customerId: before.referredByCustomerId,
        referralId: leadId,
        rewardType: settings.referral.rewardType || 'Referral reward',
        description: settings.referral.rewardDescription || '',
        rewardStatus: 'Eligible',
        confirmedBy: by,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
  }
  return { lead: { ...before, ...next }, events };
}
