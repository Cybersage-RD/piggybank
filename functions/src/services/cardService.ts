import crypto from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { db } from '../config/firebase';
import { logger } from '../config/logger';
import type { MccControls, VirtualCardDoc, WalletDoc, WalletMemberDoc } from '../domain/types';

/**
 * Future-ready stub service for Shared Virtual/Physical Debit Cards linked to shared wallets.
 * Supports issuance stub, Freeze/Unfreeze toggle, spending limits, and MCC controls.
 */
export async function updateVirtualCardControls(
  actorUid: string,
  params: {
    cardId: string;
    status?: 'active' | 'frozen';
    limits?: { perTxMinor: number; dailyMinor: number; monthlyMinor: number };
    mccControls?: Partial<MccControls>;
  },
): Promise<VirtualCardDoc> {
  const cardRef = db.collection('virtual_cards').doc(params.cardId);

  const updated = await db.runTransaction(async (tx) => {
    const cardSnap = await tx.get(cardRef);
    if (!cardSnap.exists) {
      throw new HttpsError('not-found', 'Virtual card not found.');
    }
    const card = cardSnap.data() as VirtualCardDoc;

    const memberSnap = await tx.get(
      db.collection('wallet_members').doc(`${card.walletId}_${actorUid}`),
    );
    if (!memberSnap.exists || (memberSnap.data() as WalletMemberDoc).status !== 'active') {
      throw new HttpsError('permission-denied', 'Caller is not an active member of this wallet.');
    }
    const member = memberSnap.data() as WalletMemberDoc;
    // Allow any approver to change limits/MCC or unfreeze; allow active members to emergency-freeze.
    const isEmergencyFreeze = params.status === 'frozen' && !params.limits && !params.mccControls;
    if (!member.canApprove && !isEmergencyFreeze) {
      throw new HttpsError(
        'permission-denied',
        'Only Co-Owners or Guardians can modify card limits, MCC controls, or unfreeze a card.',
      );
    }

    const next: VirtualCardDoc = {
      ...card,
      status: params.status ?? card.status,
      limits: params.limits
        ? {
            ...card.limits,
            perTxMinor: params.limits.perTxMinor,
            dailyMinor: params.limits.dailyMinor,
            monthlyMinor: params.limits.monthlyMinor,
          }
        : card.limits,
      mccControls: params.mccControls
        ? { ...card.mccControls, ...params.mccControls }
        : card.mccControls,
      updatedAt: new Date().toISOString(),
    };

    tx.set(cardRef, next);
    return next;
  });

  logger.info('virtual_card.updated', {
    cardId: updated.id,
    walletId: updated.walletId,
    status: updated.status,
    actorUid,
  });

  return updated;
}

export async function issueVirtualCardStub(
  actorUid: string,
  params: {
    walletId: string;
    cardholderLabel: string;
    formFactor: 'virtual' | 'physical';
    network: 'VISA' | 'MASTERCARD' | 'RUPAY';
  },
): Promise<VirtualCardDoc> {
  const walletSnap = await db.collection('wallets').doc(params.walletId).get();
  if (!walletSnap.exists) {
    throw new HttpsError('not-found', 'Wallet not found.');
  }
  const wallet = walletSnap.data() as WalletDoc;

  const memberSnap = await db
    .collection('wallet_members')
    .doc(`${params.walletId}_${actorUid}`)
    .get();
  if (!memberSnap.exists || !(memberSnap.data() as WalletMemberDoc).canApprove) {
    throw new HttpsError('permission-denied', 'Only Co-Owners or Guardians can issue cards.');
  }

  const cardRef = db.collection('virtual_cards').doc();
  const now = new Date();
  const card: VirtualCardDoc = {
    id: cardRef.id,
    walletId: wallet.id,
    memberIds: wallet.memberIds,
    formFactor: params.formFactor,
    cardholderLabel: params.cardholderLabel.trim(),
    maskedLast4: crypto.randomInt(1000, 9999).toString(),
    expiryMonth: now.getMonth() + 1,
    expiryYear: now.getFullYear() + 4,
    network: params.network,
    status: 'active',
    limits: {
      perTxMinor: 500_000,
      dailyMinor: 1_500_000,
      monthlyMinor: 5_000_000,
      spentTodayMinor: 0,
      spentMonthMinor: 0,
    },
    mccControls: {
      groceries: true,
      dining: true,
      education: true,
      travel: false,
      fuel: true,
      gaming: false,
      online: true,
      international: false,
    },
    isStub: true,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  await cardRef.set(card);
  logger.info('virtual_card.stub_issued', {
    cardId: card.id,
    walletId: wallet.id,
    formFactor: card.formFactor,
    actorUid,
  });

  return card;
}
