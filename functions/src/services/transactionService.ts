import crypto from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { db } from '../config/firebase';
import { logger } from '../config/logger';
import { getPaymentAdapter, type ExternalRail } from '../adapters';
import { buildDoubleEntry, computeWalletBalanceDelta } from '../domain/ledger';
import { assertPositiveMinor } from '../domain/money';
import type { TransactionDoc, WalletDoc, WalletMemberDoc } from '../domain/types';

export interface DepositInput {
  walletId: string;
  amountMinor: number;
  paymentRail: ExternalRail;
  destinationMask: string;
  providerToken?: string;
  description?: string;
  idempotencyKey?: string;
  metadata?: Record<string, string>;
}

/**
 * Credits a wallet atomically via double-entry ledger inside a Firestore transaction.
 * Both Co-Owners, Guardians, and Dependents (Kids) are allowed to deposit.
 */
export async function executeDeposit(actorUid: string, input: DepositInput): Promise<TransactionDoc> {
  assertPositiveMinor(input.amountMinor, 'amountMinor');
  const idempotencyKey = input.idempotencyKey ?? crypto.randomUUID();

  // Check idempotency key before invoking payment adapter
  const existingTxSnap = await db
    .collection('transactions')
    .where('idempotencyKey', '==', idempotencyKey)
    .limit(1)
    .get();
  if (!existingTxSnap.empty) {
    return existingTxSnap.docs[0].data() as TransactionDoc;
  }

  const adapter = getPaymentAdapter(input.paymentRail);
  if (input.providerToken && !adapter.validateToken(input.providerToken, input.metadata)) {
    throw new HttpsError('invalid-argument', `Invalid ${input.paymentRail.toUpperCase()} token.`);
  }

  // Verify membership before calling external rail
  const memberRef = db.collection('wallet_members').doc(`${input.walletId}_${actorUid}`);
  const walletRef = db.collection('wallets').doc(input.walletId);
  const [memberSnap, walletPreSnap] = await Promise.all([memberRef.get(), walletRef.get()]);

  if (!walletPreSnap.exists) {
    throw new HttpsError('not-found', 'Wallet not found.');
  }
  const walletPre = walletPreSnap.data() as WalletDoc;
  if (walletPre.status !== 'active') {
    throw new HttpsError('failed-precondition', 'Wallet is not active.');
  }
  if (!memberSnap.exists || (memberSnap.data() as WalletMemberDoc).status !== 'active') {
    throw new HttpsError('permission-denied', 'Caller is not an active wallet member.');
  }
  if (!(memberSnap.data() as WalletMemberDoc).canDeposit) {
    throw new HttpsError('permission-denied', 'Caller does not have deposit permission.');
  }

  const railRes = await adapter.initiateDeposit({
    walletId: input.walletId,
    amountMinor: input.amountMinor,
    currency: walletPre.currency,
    idempotencyKey,
    providerToken: input.providerToken,
    destinationMask: input.destinationMask,
    metadata: input.metadata,
  });

  if (railRes.status === 'failed') {
    throw new HttpsError(
      'failed-precondition',
      railRes.failureReason ?? 'Payment rail rejected deposit.',
    );
  }

  const txDoc = await db.runTransaction(async (tx) => {
    const freshWalletSnap = await tx.get(walletRef);
    if (!freshWalletSnap.exists) {
      throw new HttpsError('not-found', 'Wallet not found.');
    }
    const wallet = freshWalletSnap.data() as WalletDoc;

    const ledgerEntries = buildDoubleEntry({
      walletId: wallet.id,
      type: 'deposit',
      amountMinor: input.amountMinor,
      paymentRail: input.paymentRail,
    });
    const balanceDelta = computeWalletBalanceDelta(ledgerEntries, wallet.id);

    const txRef = db.collection('transactions').doc();
    const nowIso = new Date().toISOString();
    const record: TransactionDoc = {
      id: txRef.id,
      walletId: wallet.id,
      memberIds: wallet.memberIds,
      type: 'deposit',
      status: 'posted',
      amountMinor: input.amountMinor,
      currency: wallet.currency,
      paymentRail: input.paymentRail,
      railReference: railRes.providerRef,
      description: input.description?.trim() || `Deposit via ${input.paymentRail.toUpperCase()}`,
      initiatedBy: actorUid,
      approvedBy: [],
      ledgerEntries,
      idempotencyKey,
      createdAt: nowIso,
    };

    tx.set(txRef, record);
    tx.update(walletRef, {
      balanceMinor: wallet.balanceMinor + balanceDelta,
      updatedAt: nowIso,
    });

    return record;
  });

  logger.info('transaction.deposit_posted', {
    txId: txDoc.id,
    walletId: txDoc.walletId,
    amountMinor: txDoc.amountMinor,
    currency: txDoc.currency,
    paymentRail: txDoc.paymentRail,
    railReference: txDoc.railReference,
    initiatedBy: actorUid,
  });

  return txDoc;
}
