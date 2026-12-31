import { httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from './firebase';
import type {
  CurrencyCode,
  ExternalRail,
  MccControls,
  SensitiveActionType,
  WalletGroupKind,
} from './domain';

/**
 * Typed wrappers for PiggyBank Cloud Functions.
 * All sensitive mutations (balance edits, approvals, OTP checks, card controls)
 * flow through callable server functions—never direct Firestore writes.
 */
function requireFunctions() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Live Firebase backend is not configured; running in local sandbox mode.');
  }
  return services.functions;
}

export async function callCreateWallet(payload: {
  name: string;
  description?: string;
  groupKind: WalletGroupKind;
  currency: CurrencyCode;
  withdrawalLimitMinor: number;
  approvalMode?: 'unanimous' | 'quorum';
  requiredApprovals?: number;
  savingsGoal?: { title: string; targetMinor: number; deadline?: string } | null;
}) {
  const fn = httpsCallable(requireFunctions(), 'createWalletFn');
  const res = await fn(payload);
  return res.data;
}

export async function callDepositFunds(payload: {
  walletId: string;
  amountMinor: number;
  paymentRail: ExternalRail;
  destinationMask: string;
  providerToken?: string;
  description?: string;
  metadata?: Record<string, string>;
}) {
  const fn = httpsCallable(requireFunctions(), 'depositFundsFn');
  const res = await fn(payload);
  return res.data;
}

export async function callRequestSensitiveAction(payload: {
  walletId: string;
  actionType: SensitiveActionType;
  reason: string;
  payload: Record<string, unknown>;
}) {
  const fn = httpsCallable(requireFunctions(), 'requestSensitiveActionFn');
  const res = await fn(payload);
  return res.data;
}

export async function callDecideApproval(payload: {
  approvalRequestId: string;
  decision: 'approved' | 'rejected';
  otpChannel?: 'totp_mock' | 'sms_mock';
}) {
  const fn = httpsCallable(requireFunctions(), 'decideApprovalFn');
  const res = await fn(payload);
  return res.data;
}

export async function callVerifyApprovalOtp(payload: {
  approvalRequestId: string;
  otpChallengeId: string;
  code: string;
}) {
  const fn = httpsCallable(requireFunctions(), 'verifyApprovalOtpFn');
  const res = await fn(payload);
  return res.data;
}

export async function callUpdateVirtualCard(payload: {
  cardId: string;
  status?: 'active' | 'frozen';
  limits?: { perTxMinor: number; dailyMinor: number; monthlyMinor: number };
  mccControls?: Partial<MccControls>;
}) {
  const fn = httpsCallable(requireFunctions(), 'updateVirtualCardFn');
  const res = await fn(payload);
  return res.data;
}
