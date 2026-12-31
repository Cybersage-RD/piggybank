import crypto from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import { db } from '../config/firebase';
import { logger } from '../config/logger';
import { getPaymentAdapter, type ExternalRail } from '../adapters';
import { dispatchNotification, dispatchOtpChannel } from '../adapters/notificationAdapter';
import {
  ApprovalStateError,
  markExecuted,
  recordApproverDecision,
  recordApproverOtpVerification,
} from '../domain/approvalMachine';
import { buildDoubleEntry, computeWalletBalanceDelta } from '../domain/ledger';
import { assertPositiveMinor } from '../domain/money';
import { createOtpChallenge, verifyOtpAttempt } from '../domain/otp';
import type {
  ApprovalRequestDoc,
  ApproverSignoff,
  OtpChallengeDoc,
  SensitiveActionType,
  TransactionDoc,
  WalletDoc,
  WalletMemberDoc,
} from '../domain/types';

const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface CreateApprovalInput {
  walletId: string;
  actionType: SensitiveActionType;
  reason: string;
  payload: Record<string, unknown>;
}

/**
 * Creates a `pending_approval` request for any sensitive wallet action:
 * withdrawal, limit_change, remove_member, or update_bank_account.
 * Automatically reserves `pendingHoldMinor` on withdrawals to prevent double-spend.
 */
export async function createApprovalRequest(
  actorUid: string,
  input: CreateApprovalInput,
): Promise<ApprovalRequestDoc> {
  const walletRef = db.collection('wallets').doc(input.walletId);
  const actorMemberRef = db.collection('wallet_members').doc(`${input.walletId}_${actorUid}`);

  const requestDoc = await db.runTransaction(async (tx) => {
    const [walletSnap, actorSnap] = await Promise.all([tx.get(walletRef), tx.get(actorMemberRef)]);
    if (!walletSnap.exists) {
      throw new HttpsError('not-found', 'Wallet not found.');
    }
    if (!actorSnap.exists || (actorSnap.data() as WalletMemberDoc).status !== 'active') {
      throw new HttpsError('permission-denied', 'Caller is not an active member of this wallet.');
    }

    const wallet = walletSnap.data() as WalletDoc;
    const actor = actorSnap.data() as WalletMemberDoc;

    if (wallet.status !== 'active') {
      throw new HttpsError('failed-precondition', 'Wallet is not active.');
    }

    // Dependents can request withdrawals, but cannot initiate governance/member/limit changes.
    if (actor.role === 'dependent' && input.actionType !== 'withdrawal') {
      throw new HttpsError(
        'permission-denied',
        'Dependents may only request withdrawals; contact a Guardian for account changes.',
      );
    }
    if (input.actionType === 'withdrawal' && !actor.canRequestWithdrawal) {
      throw new HttpsError('permission-denied', 'Caller cannot request withdrawals.');
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (input.actionType === 'withdrawal') {
      const amountMinor = Number(input.payload.amountMinor);
      assertPositiveMinor(amountMinor, 'payload.amountMinor');

      const availableMinor = wallet.balanceMinor - wallet.pendingHoldMinor;
      if (amountMinor > availableMinor) {
        throw new HttpsError(
          'failed-precondition',
          'Insufficient available balance (accounting for pending approval holds).',
        );
      }
      if (amountMinor > wallet.withdrawalLimitMinor) {
        throw new HttpsError(
          'failed-precondition',
          'Requested amount exceeds the wallet withdrawal limit.',
        );
      }
      tx.update(walletRef, {
        pendingHoldMinor: wallet.pendingHoldMinor + amountMinor,
        updatedAt: nowIso,
      });
    }

    const requiredApproverIds = wallet.approverIds;
    const requiredApprovals =
      wallet.approvalPolicy.mode === 'unanimous'
        ? requiredApproverIds.length
        : Math.min(wallet.approvalPolicy.requiredApprovals, requiredApproverIds.length);

    if (requiredApproverIds.length === 0) {
      throw new HttpsError('failed-precondition', 'Wallet has no configured approvers.');
    }

    const reqRef = db.collection('approval_requests').doc();
    const doc: ApprovalRequestDoc = {
      id: reqRef.id,
      walletId: wallet.id,
      memberIds: wallet.memberIds,
      actionType: input.actionType,
      status: 'pending_approval',
      requestedBy: actorUid,
      requestedByName: actor.displayName,
      requestedByRole: actor.role,
      reason: input.reason.trim(),
      payload: input.payload,
      requiredApproverIds,
      requiredApprovals: Math.max(1, requiredApprovals),
      approvals: {},
      expiresAt: new Date(nowMs + APPROVAL_TTL_MS).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    tx.set(reqRef, doc);
    return doc;
  });

  // Notify every required approver
  await Promise.all(
    requestDoc.requiredApproverIds.map((approverId) =>
      dispatchNotification({
        userId: approverId,
        walletId: requestDoc.walletId,
        approvalRequestId: requestDoc.id,
        type: 'approval_requested',
        title: `Approval required: ${requestDoc.actionType.replace(/_/g, ' ')}`,
        body: `${requestDoc.requestedByName} submitted a request requiring your approval and 6-digit OTP.`,
      }),
    ),
  );

  logger.info('approval.created', {
    requestId: requestDoc.id,
    walletId: requestDoc.walletId,
    actionType: requestDoc.actionType,
    requiredApprovals: requestDoc.requiredApprovals,
    requestedBy: actorUid,
  });

  return requestDoc;
}

/**
 * Records an approver's approve/reject decision.
 * When approved, issues a fresh 6-digit OTP challenge (hashed + salted, never stored in plaintext).
 */
export async function submitApprovalDecision(
  actorUid: string,
  params: {
    approvalRequestId: string;
    decision: 'approved' | 'rejected';
    otpChannel?: 'totp_mock' | 'sms_mock';
  },
): Promise<{
  request: ApprovalRequestDoc;
  otpChallengeId?: string;
  otpExpiresAt?: string;
  sandboxPreviewOtp?: string;
}> {
  const reqRef = db.collection('approval_requests').doc(params.approvalRequestId);

  const txResult = await db.runTransaction<{
    request: ApprovalRequestDoc;
    otpChallengeId?: string;
    otpExpiresAt?: string;
    sandboxPreviewOtp?: string;
    channel?: 'totp_mock' | 'sms_mock';
  }>(async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) {
      throw new HttpsError('not-found', 'Approval request not found.');
    }
    const req = reqSnap.data() as ApprovalRequestDoc;
    const memberSnap = await tx.get(db.collection('wallet_members').doc(`${req.walletId}_${actorUid}`));
    if (!memberSnap.exists || (memberSnap.data() as WalletMemberDoc).status !== 'active') {
      throw new HttpsError('permission-denied', 'Caller is not an active member of this wallet.');
    }
    const member = memberSnap.data() as WalletMemberDoc;
    const nowIso = new Date().toISOString();

    let transition;
    try {
      transition = recordApproverDecision(
        {
          status: req.status,
          requiredApproverIds: req.requiredApproverIds,
          requiredApprovals: req.requiredApprovals,
          approvals: req.approvals,
          expiresAtIso: req.expiresAt,
        },
        actorUid,
        member.role,
        params.decision,
        nowIso,
      );
    } catch (err) {
      if (err instanceof ApprovalStateError) {
        throw new HttpsError('failed-precondition', err.message);
      }
      throw err;
    }

    const updatedReq: ApprovalRequestDoc = {
      ...req,
      status: transition.nextStatus,
      approvals: transition.approvals,
      updatedAt: nowIso,
    };
    tx.set(reqRef, updatedReq);

    // Release pending hold if rejected
    if (transition.nextStatus === 'rejected' && req.actionType === 'withdrawal') {
      const walletRef = db.collection('wallets').doc(req.walletId);
      const walletSnap = await tx.get(walletRef);
      if (walletSnap.exists) {
        const wallet = walletSnap.data() as WalletDoc;
        const holdAmount = Number(req.payload.amountMinor) || 0;
        tx.update(walletRef, {
          pendingHoldMinor: Math.max(0, wallet.pendingHoldMinor - holdAmount),
          updatedAt: nowIso,
        });
      }
    }

    if (params.decision === 'approved') {
      const challenge = createOtpChallenge(Date.now());
      const challengeRef = db.collection('otp_challenges').doc();
      const challengeDoc: OtpChallengeDoc = {
        id: challengeRef.id,
        approvalRequestId: req.id,
        walletId: req.walletId,
        userId: actorUid,
        channel: params.otpChannel ?? 'sms_mock',
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts: 0,
        maxAttempts: challenge.maxAttempts,
        status: 'active',
        expiresAt: challenge.expiresAtIso,
        createdAt: nowIso,
      };
      tx.set(challengeRef, challengeDoc);
      return {
        request: updatedReq,
        otpChallengeId: challengeRef.id,
        otpExpiresAt: challenge.expiresAtIso,
        // Exposed ONLY when running inside the local emulator for manual QA testing.
        sandboxPreviewOtp: process.env.FUNCTIONS_EMULATOR === 'true' ? challenge.code : undefined,
        channel: challengeDoc.channel,
      };
    }

    return { request: updatedReq };
  });

  if (txResult.otpChallengeId && txResult.otpExpiresAt && txResult.channel) {
    await dispatchOtpChannel({
      userId: actorUid,
      walletId: txResult.request.walletId,
      approvalRequestId: txResult.request.id,
      channel: txResult.channel,
      challengeId: txResult.otpChallengeId,
      expiresAtIso: txResult.otpExpiresAt,
    });
  } else {
    await dispatchNotification({
      userId: txResult.request.requestedBy,
      walletId: txResult.request.walletId,
      approvalRequestId: txResult.request.id,
      type: 'approval_rejected',
      title: 'Request rejected',
      body: `Your ${txResult.request.actionType.replace(/_/g, ' ')} request was rejected and any hold was released.`,
    });
  }

  logger.info('approval.decision_recorded', {
    requestId: txResult.request.id,
    walletId: txResult.request.walletId,
    actorUid,
    decision: params.decision,
    nextStatus: txResult.request.status,
  });

  return {
    request: txResult.request,
    otpChallengeId: txResult.otpChallengeId,
    otpExpiresAt: txResult.otpExpiresAt,
    sandboxPreviewOtp: txResult.sandboxPreviewOtp,
  };
}

/**
 * Verifies an approver's 6-digit OTP challenge.
 * If this verification completes the required approvals + OTP quorum,
 * the underlying sensitive action is executed atomically inside a Firestore transaction.
 */
export async function verifyApprovalOtpAndExecute(
  actorUid: string,
  params: { approvalRequestId: string; otpChallengeId: string; code: string },
): Promise<{
  request: ApprovalRequestDoc;
  executed: boolean;
  transaction?: TransactionDoc;
}> {
  const reqRef = db.collection('approval_requests').doc(params.approvalRequestId);
  const challengeRef = db.collection('otp_challenges').doc(params.otpChallengeId);

  const outcome = await db.runTransaction<{
    request: ApprovalRequestDoc;
    executed: boolean;
    transaction?: TransactionDoc;
    invalidReason?: string;
  }>(async (tx) => {
    const [reqSnap, challengeSnap] = await Promise.all([tx.get(reqRef), tx.get(challengeRef)]);
    if (!reqSnap.exists) {
      throw new HttpsError('not-found', 'Approval request not found.');
    }
    if (!challengeSnap.exists) {
      throw new HttpsError('not-found', 'OTP challenge not found.');
    }

    const req = reqSnap.data() as ApprovalRequestDoc;
    const challenge = challengeSnap.data() as OtpChallengeDoc;

    if (challenge.userId !== actorUid || challenge.approvalRequestId !== req.id) {
      throw new HttpsError('permission-denied', 'OTP challenge does not belong to this caller.');
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const otpCheck = verifyOtpAttempt(
      {
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts: challenge.attempts,
        maxAttempts: challenge.maxAttempts,
        status: challenge.status,
        expiresAtIso: challenge.expiresAt,
      },
      params.code,
      nowMs,
    );

    tx.update(challengeRef, {
      attempts: otpCheck.nextAttempts,
      status: otpCheck.nextStatus,
      ...(otpCheck.valid ? { verifiedAt: nowIso } : {}),
    });

    if (!otpCheck.valid) {
      // Persist incremented attempt count before surfacing the error to caller.
      return { invalidReason: otpCheck.reason, request: req, executed: false };
    }

    let transition;
    try {
      transition = recordApproverOtpVerification(
        {
          status: req.status,
          requiredApproverIds: req.requiredApproverIds,
          requiredApprovals: req.requiredApprovals,
          approvals: req.approvals,
          expiresAtIso: req.expiresAt,
        },
        actorUid,
        challenge.id,
        nowIso,
      );
    } catch (err) {
      if (err instanceof ApprovalStateError) {
        throw new HttpsError('failed-precondition', err.message);
      }
      throw err;
    }

    if (!transition.canExecute) {
      const updatedReq: ApprovalRequestDoc = {
        ...req,
        status: transition.nextStatus,
        approvals: transition.approvals,
        updatedAt: nowIso,
      };
      tx.set(reqRef, updatedReq);
      return { request: updatedReq, executed: false };
    }

    // All required approvals + OTPs are verified — execute atomically!
    const walletRef = db.collection('wallets').doc(req.walletId);
    const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists) {
      throw new HttpsError('not-found', 'Wallet not found.');
    }
    const wallet = walletSnap.data() as WalletDoc;

    let executionTx: TransactionDoc | undefined;
    const executedTransition = markExecuted(
      {
        status: transition.nextStatus,
        requiredApproverIds: req.requiredApproverIds,
        requiredApprovals: req.requiredApprovals,
        approvals: transition.approvals,
        expiresAtIso: req.expiresAt,
      },
      nowMs,
    );

    if (req.actionType === 'withdrawal') {
      const amountMinor = Number(req.payload.amountMinor);
      const rail = (req.payload.paymentRail as ExternalRail) ?? 'upi';
      const destinationMask = String(req.payload.destinationMask ?? 'Linked account');
      assertPositiveMinor(amountMinor, 'amountMinor');

      if (amountMinor > wallet.balanceMinor) {
        throw new HttpsError('failed-precondition', 'Insufficient balance at execution time.');
      }

      const ledgerEntries = buildDoubleEntry({
        walletId: wallet.id,
        type: 'withdrawal',
        amountMinor,
        paymentRail: rail,
      });
      const delta = computeWalletBalanceDelta(ledgerEntries, wallet.id);

      const signoffs: ApproverSignoff[] = [];
      for (const [uid, vote] of Object.entries(transition.approvals)) {
        if (vote.decision === 'approved' && vote.otpVerifiedAt) {
          signoffs.push({
            userId: uid,
            role: wallet.approverIds.includes(uid) ? 'approver' : 'member',
            approvedAt: vote.decidedAt,
            otpVerifiedAt: vote.otpVerifiedAt,
          });
        }
      }

      const txRef = db.collection('transactions').doc();
      executionTx = {
        id: txRef.id,
        walletId: wallet.id,
        memberIds: wallet.memberIds,
        type: 'withdrawal',
        status: 'posted',
        amountMinor,
        currency: wallet.currency,
        paymentRail: rail,
        railReference: `${rail.toUpperCase()}-OUT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
        description: req.reason || `Approved withdrawal to ${destinationMask}`,
        initiatedBy: req.requestedBy,
        approvalRequestId: req.id,
        approvedBy: signoffs,
        ledgerEntries,
        idempotencyKey: `approval:${req.id}`,
        createdAt: nowIso,
      };

      tx.set(txRef, executionTx);
      tx.update(walletRef, {
        balanceMinor: wallet.balanceMinor + delta,
        pendingHoldMinor: Math.max(0, wallet.pendingHoldMinor - amountMinor),
        updatedAt: nowIso,
      });
    } else if (req.actionType === 'limit_change') {
      const newLimitMinor = Number(req.payload.newWithdrawalLimitMinor);
      assertPositiveMinor(newLimitMinor, 'newWithdrawalLimitMinor');
      tx.update(walletRef, {
        withdrawalLimitMinor: newLimitMinor,
        updatedAt: nowIso,
      });
    } else if (req.actionType === 'remove_member') {
      const targetUserId = String(req.payload.targetUserId ?? '');
      if (!targetUserId) {
        throw new HttpsError('invalid-argument', 'Missing targetUserId.');
      }
      const nextMemberIds = wallet.memberIds.filter((id) => id !== targetUserId);
      const nextApproverIds = wallet.approverIds.filter((id) => id !== targetUserId);
      const nextRequired =
        wallet.approvalPolicy.mode === 'unanimous'
          ? Math.max(1, nextApproverIds.length)
          : Math.min(wallet.approvalPolicy.requiredApprovals, Math.max(1, nextApproverIds.length));

      tx.update(db.collection('wallet_members').doc(`${wallet.id}_${targetUserId}`), {
        status: 'removed',
        canApprove: false,
        canDeposit: false,
        canRequestWithdrawal: false,
        canManageMembers: false,
      });
      tx.update(walletRef, {
        memberIds: nextMemberIds,
        approverIds: nextApproverIds,
        'approvalPolicy.requiredApprovals': nextRequired,
        updatedAt: nowIso,
      });
    } else if (req.actionType === 'update_bank_account') {
      const methodId = String(req.payload.paymentMethodId ?? '');
      if (methodId) {
        tx.update(db.collection('payment_methods').doc(methodId), {
          status: 'active',
          isDefault: Boolean(req.payload.setAsDefault ?? true),
          updatedAt: nowIso,
        });
      }
    }

    const updatedReq: ApprovalRequestDoc = {
      ...req,
      status: executedTransition.nextStatus,
      approvals: transition.approvals,
      executionTxId: executionTx?.id,
      executedAt: nowIso,
      updatedAt: nowIso,
    };
    tx.set(reqRef, updatedReq);

    return { request: updatedReq, executed: true, transaction: executionTx };
  });

  if (outcome.invalidReason) {
    throw new HttpsError('invalid-argument', `OTP verification failed: ${outcome.invalidReason}`);
  }

  // Trigger external payout rail adapter after atomic debit for withdrawal requests
  if (outcome.executed && outcome.transaction && outcome.request.actionType === 'withdrawal') {
    const rail = outcome.transaction.paymentRail;
    if (rail !== 'internal') {
      const adapter = getPaymentAdapter(rail);
      await adapter.initiateWithdrawal({
        walletId: outcome.request.walletId,
        amountMinor: outcome.transaction.amountMinor,
        currency: outcome.transaction.currency,
        idempotencyKey: outcome.transaction.idempotencyKey,
        destinationMask: String(outcome.request.payload.destinationMask ?? 'Linked account'),
      });
    }
  }

  if (outcome.executed) {
    await dispatchNotification({
      userId: outcome.request.requestedBy,
      walletId: outcome.request.walletId,
      approvalRequestId: outcome.request.id,
      type: 'action_executed',
      title: `Action executed: ${outcome.request.actionType.replace(/_/g, ' ')}`,
      body: 'All required approvals and 6-digit OTPs were verified. Ledger updated atomically.',
    });
  }

  logger.info('approval.otp_verified', {
    requestId: outcome.request.id,
    walletId: outcome.request.walletId,
    actorUid,
    executed: outcome.executed,
    executionTxId: outcome.transaction?.id,
  });

  return {
    request: outcome.request,
    executed: outcome.executed,
    transaction: outcome.transaction,
  };
}
