import type { ApprovalStatus, ApprovalVote, MemberRole } from './types';

export interface ApprovalStateSnapshot {
  status: ApprovalStatus;
  requiredApproverIds: string[];
  requiredApprovals: number;
  approvals: Record<string, ApprovalVote>;
  expiresAtIso: string;
}

export interface TransitionResult {
  nextStatus: ApprovalStatus;
  approvals: Record<string, ApprovalVote>;
  approvedCount: number;
  otpVerifiedCount: number;
  canExecute: boolean;
}

export class ApprovalStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApprovalStateError';
  }
}

const TERMINAL_STATUSES = new Set<ApprovalStatus>(['executed', 'rejected', 'expired', 'cancelled']);

export function canRoleApprove(role: MemberRole): boolean {
  return role === 'owner' || role === 'co_owner' || role === 'guardian';
}

export function isExpired(expiresAtIso: string, nowMs = Date.now()): boolean {
  return nowMs >= Date.parse(expiresAtIso);
}

/**
 * Computes the next approval state machine status from the current approvals map.
 */
export function evaluateApprovalState(
  state: ApprovalStateSnapshot,
  nowMs = Date.now(),
): TransitionResult {
  const approvedEntries = Object.values(state.approvals).filter((v) => v.decision === 'approved');
  const rejectedEntries = Object.values(state.approvals).filter((v) => v.decision === 'rejected');
  const otpVerifiedEntries = approvedEntries.filter((v) => Boolean(v.otpVerifiedAt));

  if (state.status === 'executed' || state.status === 'cancelled') {
    return {
      nextStatus: state.status,
      approvals: state.approvals,
      approvedCount: approvedEntries.length,
      otpVerifiedCount: otpVerifiedEntries.length,
      canExecute: false,
    };
  }

  if (rejectedEntries.length > 0) {
    return {
      nextStatus: 'rejected',
      approvals: state.approvals,
      approvedCount: approvedEntries.length,
      otpVerifiedCount: otpVerifiedEntries.length,
      canExecute: false,
    };
  }

  if (isExpired(state.expiresAtIso, nowMs)) {
    return {
      nextStatus: 'expired',
      approvals: state.approvals,
      approvedCount: approvedEntries.length,
      otpVerifiedCount: otpVerifiedEntries.length,
      canExecute: false,
    };
  }

  const hasEnoughApprovals = approvedEntries.length >= state.requiredApprovals;
  const allRequiredOtpVerified = otpVerifiedEntries.length >= state.requiredApprovals;

  if (hasEnoughApprovals && allRequiredOtpVerified) {
    return {
      nextStatus: 'approved',
      approvals: state.approvals,
      approvedCount: approvedEntries.length,
      otpVerifiedCount: otpVerifiedEntries.length,
      canExecute: true,
    };
  }

  if (approvedEntries.length > 0) {
    return {
      nextStatus: 'otp_pending',
      approvals: state.approvals,
      approvedCount: approvedEntries.length,
      otpVerifiedCount: otpVerifiedEntries.length,
      canExecute: false,
    };
  }

  return {
    nextStatus: 'pending_approval',
    approvals: state.approvals,
    approvedCount: 0,
    otpVerifiedCount: 0,
    canExecute: false,
  };
}

/**
 * Records an approver's decision (before or without OTP yet).
 * Rejects immediately terminate the request; approvals move to `otp_pending`
 * until every required approver completes 6-digit OTP verification.
 */
export function recordApproverDecision(
  state: ApprovalStateSnapshot,
  actorUid: string,
  actorRole: MemberRole,
  decision: 'approved' | 'rejected',
  nowIso: string,
): TransitionResult {
  if (TERMINAL_STATUSES.has(state.status)) {
    throw new ApprovalStateError(`Cannot act on request in terminal status: ${state.status}`);
  }
  if (isExpired(state.expiresAtIso, Date.parse(nowIso))) {
    throw new ApprovalStateError('Approval request has expired.');
  }
  if (!canRoleApprove(actorRole)) {
    throw new ApprovalStateError(`Role "${actorRole}" is not authorized to approve actions.`);
  }
  if (!state.requiredApproverIds.includes(actorUid)) {
    throw new ApprovalStateError('User is not a required approver for this request.');
  }

  const existing = state.approvals[actorUid];
  if (existing && existing.decision === 'approved' && existing.otpVerifiedAt) {
    throw new ApprovalStateError('User has already approved and OTP-verified this request.');
  }

  const updatedApprovals: Record<string, ApprovalVote> = {
    ...state.approvals,
    [actorUid]: {
      decision,
      decidedAt: nowIso,
      otpChallengeId: decision === 'approved' ? existing?.otpChallengeId : undefined,
      otpVerifiedAt: decision === 'approved' ? existing?.otpVerifiedAt : undefined,
    },
  };

  return evaluateApprovalState({ ...state, approvals: updatedApprovals }, Date.parse(nowIso));
}

/**
 * Attaches a verified OTP challenge timestamp to an approver's vote.
 * Only when `canExecute === true` may the caller execute the sensitive action atomically.
 */
export function recordApproverOtpVerification(
  state: ApprovalStateSnapshot,
  actorUid: string,
  otpChallengeId: string,
  nowIso: string,
): TransitionResult {
  if (TERMINAL_STATUSES.has(state.status)) {
    throw new ApprovalStateError(`Cannot verify OTP for request in status: ${state.status}`);
  }
  if (isExpired(state.expiresAtIso, Date.parse(nowIso))) {
    throw new ApprovalStateError('Approval request has expired.');
  }
  if (!state.requiredApproverIds.includes(actorUid)) {
    throw new ApprovalStateError('User is not a required approver for this request.');
  }

  const existing = state.approvals[actorUid];
  if (!existing || existing.decision !== 'approved') {
    throw new ApprovalStateError('Approver must record approval before verifying OTP.');
  }
  if (existing.otpVerifiedAt) {
    throw new ApprovalStateError('OTP has already been verified for this approver.');
  }

  const updatedApprovals: Record<string, ApprovalVote> = {
    ...state.approvals,
    [actorUid]: {
      ...existing,
      otpChallengeId,
      otpVerifiedAt: nowIso,
    },
  };

  return evaluateApprovalState({ ...state, approvals: updatedApprovals }, Date.parse(nowIso));
}

export function markExecuted(state: ApprovalStateSnapshot, nowMs = Date.now()): TransitionResult {
  const evaluated = evaluateApprovalState(state, nowMs);
  if (!evaluated.canExecute) {
    throw new ApprovalStateError(
      `Cannot execute request: status=${evaluated.nextStatus}, approved=${evaluated.approvedCount}/${state.requiredApprovals}, otpVerified=${evaluated.otpVerifiedCount}/${state.requiredApprovals}`,
    );
  }
  return {
    ...evaluated,
    nextStatus: 'executed',
    canExecute: false,
  };
}
