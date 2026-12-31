import { HttpsError } from 'firebase-functions/v2/https';
import { db } from '../config/firebase';
import { logger } from '../config/logger';
import { dispatchNotification } from '../adapters/notificationAdapter';
import type {
  CurrencyCode,
  MemberRole,
  WalletDoc,
  WalletGroupKind,
  WalletMemberDoc,
} from '../domain/types';

function rolePermissions(role: MemberRole) {
  switch (role) {
    case 'owner':
      return {
        canDeposit: true,
        canRequestWithdrawal: true,
        canApprove: true,
        canManageMembers: true,
      };
    case 'co_owner':
      return {
        canDeposit: true,
        canRequestWithdrawal: true,
        canApprove: true,
        canManageMembers: true,
      };
    case 'guardian':
      return {
        canDeposit: true,
        canRequestWithdrawal: true,
        canApprove: true,
        canManageMembers: true,
      };
    case 'dependent':
      return {
        canDeposit: true,
        canRequestWithdrawal: true,
        canApprove: false,
        canManageMembers: false,
      };
  }
}

export interface CreateWalletInput {
  name: string;
  description?: string;
  groupKind: WalletGroupKind;
  currency: CurrencyCode;
  withdrawalLimitMinor: number;
  savingsGoal?: { title: string; targetMinor: number; deadline?: string } | null;
  approvalMode?: 'unanimous' | 'quorum';
  requiredApprovals?: number;
}

export async function createWallet(
  actorUid: string,
  actorDisplayName: string,
  actorEmail: string,
  input: CreateWalletInput,
): Promise<WalletDoc> {
  const walletRef = db.collection('wallets').doc();
  const nowIso = new Date().toISOString();
  const isPersonal = input.groupKind === 'personal';

  const creatorRole: MemberRole = isPersonal
    ? 'owner'
    : input.groupKind === 'family'
      ? 'guardian'
      : 'co_owner';

  const walletDoc: WalletDoc = {
    id: walletRef.id,
    name: input.name.trim(),
    description: input.description?.trim(),
    type: isPersonal ? 'personal' : 'shared',
    groupKind: input.groupKind,
    currency: input.currency,
    balanceMinor: 0,
    pendingHoldMinor: 0,
    withdrawalLimitMinor: input.withdrawalLimitMinor,
    approvalPolicy: {
      mode: input.approvalMode ?? 'unanimous',
      requiredApprovals: isPersonal ? 1 : Math.max(1, input.requiredApprovals ?? 1),
      requireOtpForAllApprovers: true,
    },
    savingsGoal: input.savingsGoal ?? null,
    memberIds: [actorUid],
    approverIds: [actorUid],
    createdBy: actorUid,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const memberDocId = `${walletRef.id}_${actorUid}`;
  const memberRef = db.collection('wallet_members').doc(memberDocId);
  const memberDoc: WalletMemberDoc = {
    id: memberDocId,
    walletId: walletRef.id,
    userId: actorUid,
    displayName: actorDisplayName,
    email: actorEmail,
    role: creatorRole,
    ...rolePermissions(creatorRole),
    status: 'active',
    invitedBy: actorUid,
    joinedAt: nowIso,
  };

  const batch = db.batch();
  batch.set(walletRef, walletDoc);
  batch.set(memberRef, memberDoc);
  await batch.commit();

  logger.info('wallet.created', {
    walletId: walletRef.id,
    groupKind: walletDoc.groupKind,
    type: walletDoc.type,
    actorUid,
  });

  return walletDoc;
}

export async function inviteMember(
  actorUid: string,
  params: {
    walletId: string;
    inviteeUserId: string;
    inviteeDisplayName: string;
    inviteeEmail: string;
    role: Exclude<MemberRole, 'owner'>;
  },
): Promise<WalletMemberDoc> {
  const actorMemberRef = db.collection('wallet_members').doc(`${params.walletId}_${actorUid}`);
  const walletRef = db.collection('wallets').doc(params.walletId);
  const inviteeMemberId = `${params.walletId}_${params.inviteeUserId}`;
  const inviteeMemberRef = db.collection('wallet_members').doc(inviteeMemberId);

  const memberDoc = await db.runTransaction(async (tx) => {
    const [actorSnap, walletSnap, existingInviteeSnap] = await Promise.all([
      tx.get(actorMemberRef),
      tx.get(walletRef),
      tx.get(inviteeMemberRef),
    ]);

    if (!walletSnap.exists) {
      throw new HttpsError('not-found', 'Wallet not found.');
    }
    const wallet = walletSnap.data() as WalletDoc;
    if (wallet.type !== 'shared') {
      throw new HttpsError('failed-precondition', 'Cannot invite members to a personal wallet.');
    }

    if (!actorSnap.exists || (actorSnap.data() as WalletMemberDoc).status !== 'active') {
      throw new HttpsError('permission-denied', 'Caller is not an active member of this wallet.');
    }
    if (!(actorSnap.data() as WalletMemberDoc).canManageMembers) {
      throw new HttpsError('permission-denied', 'Caller lacks permission to invite members.');
    }
    if (
      existingInviteeSnap.exists &&
      (existingInviteeSnap.data() as WalletMemberDoc).status === 'active'
    ) {
      throw new HttpsError('already-exists', 'User is already an active member of this wallet.');
    }

    if (params.role === 'dependent' && wallet.groupKind !== 'family') {
      throw new HttpsError(
        'invalid-argument',
        'Dependent role is only permitted in family (Guardian/Dependent) wallets.',
      );
    }

    const nowIso = new Date().toISOString();
    const newMember: WalletMemberDoc = {
      id: inviteeMemberId,
      walletId: params.walletId,
      userId: params.inviteeUserId,
      displayName: params.inviteeDisplayName,
      email: params.inviteeEmail,
      role: params.role,
      ...rolePermissions(params.role),
      status: 'active',
      invitedBy: actorUid,
      joinedAt: nowIso,
    };

    const nextMemberIds = Array.from(new Set([...wallet.memberIds, params.inviteeUserId]));
    const nextApproverIds = newMember.canApprove
      ? Array.from(new Set([...wallet.approverIds, params.inviteeUserId]))
      : wallet.approverIds;

    const nextRequiredApprovals =
      wallet.approvalPolicy.mode === 'unanimous'
        ? nextApproverIds.length
        : Math.min(wallet.approvalPolicy.requiredApprovals, nextApproverIds.length);

    tx.set(inviteeMemberRef, newMember);
    tx.update(walletRef, {
      memberIds: nextMemberIds,
      approverIds: nextApproverIds,
      'approvalPolicy.requiredApprovals': Math.max(1, nextRequiredApprovals),
      updatedAt: nowIso,
    });

    return newMember;
  });

  await dispatchNotification({
    userId: params.inviteeUserId,
    walletId: params.walletId,
    type: 'member_invited',
    title: 'Added to a shared wallet',
    body: `You were added as a ${params.role.replace('_', ' ')} on a shared wallet.`,
  });

  logger.info('wallet.member_invited', {
    walletId: params.walletId,
    inviteeUserId: params.inviteeUserId,
    role: params.role,
    actorUid,
  });

  return memberDoc;
}
