import type { Timestamp } from 'firebase-admin/firestore';

export type CurrencyCode = 'INR' | 'USD';

export type WalletType = 'personal' | 'shared';
export type WalletGroupKind = 'personal' | 'couple' | 'family' | 'group';
export type WalletStatus = 'active' | 'frozen' | 'closed';

export type MemberRole = 'owner' | 'co_owner' | 'guardian' | 'dependent';
export type MemberStatus = 'invited' | 'active' | 'removed';

export type PaymentRail = 'upi' | 'bank' | 'card' | 'internal';

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'transfer_in'
  | 'transfer_out'
  | 'fee'
  | 'reversal';

export type SensitiveActionType =
  | 'withdrawal'
  | 'limit_change'
  | 'remove_member'
  | 'update_bank_account';

export type ApprovalStatus =
  | 'pending_approval'
  | 'otp_pending'
  | 'approved'
  | 'executed'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export interface ApprovalPolicy {
  mode: 'unanimous' | 'quorum';
  requiredApprovals: number;
  requireOtpForAllApprovers: boolean;
}

export interface SavingsGoal {
  title: string;
  targetMinor: number;
  deadline?: string;
}

export interface WalletDoc {
  id: string;
  name: string;
  description?: string;
  type: WalletType;
  groupKind: WalletGroupKind;
  currency: CurrencyCode;
  balanceMinor: number;
  pendingHoldMinor: number;
  withdrawalLimitMinor: number;
  approvalPolicy: ApprovalPolicy;
  savingsGoal: SavingsGoal | null;
  memberIds: string[];
  approverIds: string[];
  avatarPath?: string;
  createdBy: string;
  status: WalletStatus;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface WalletMemberDoc {
  id: string; // `${walletId}_${userId}`
  walletId: string;
  userId: string;
  displayName: string;
  email: string;
  role: MemberRole;
  canDeposit: boolean;
  canRequestWithdrawal: boolean;
  canApprove: boolean;
  canManageMembers: boolean;
  status: MemberStatus;
  invitedBy: string;
  joinedAt: Timestamp | string;
}

export interface LedgerEntry {
  accountId: string;
  accountType: 'asset' | 'liability' | 'clearing' | 'fee';
  direction: 'debit' | 'credit';
  amountMinor: number;
}

export interface ApproverSignoff {
  userId: string;
  role: string;
  approvedAt: string;
  otpVerifiedAt: string;
}

export interface TransactionDoc {
  id: string;
  walletId: string;
  memberIds: string[];
  type: TransactionType;
  status: 'posted' | 'reversed';
  amountMinor: number;
  currency: CurrencyCode;
  paymentRail: PaymentRail;
  railReference: string;
  description: string;
  initiatedBy: string;
  approvalRequestId?: string;
  approvedBy: ApproverSignoff[];
  ledgerEntries: LedgerEntry[];
  receiptPath?: string;
  idempotencyKey: string;
  createdAt: Timestamp | string;
}

export interface ApprovalVote {
  decision: 'approved' | 'rejected';
  decidedAt: string;
  otpChallengeId?: string;
  otpVerifiedAt?: string;
}

export interface ApprovalRequestDoc {
  id: string;
  walletId: string;
  memberIds: string[];
  actionType: SensitiveActionType;
  status: ApprovalStatus;
  requestedBy: string;
  requestedByName: string;
  requestedByRole: MemberRole;
  reason: string;
  payload: Record<string, unknown>;
  requiredApproverIds: string[];
  requiredApprovals: number;
  approvals: Record<string, ApprovalVote>;
  executionTxId?: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  executedAt?: string;
}

export interface OtpChallengeDoc {
  id: string;
  approvalRequestId: string;
  walletId: string;
  userId: string;
  channel: 'totp_mock' | 'sms_mock';
  codeHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  status: 'active' | 'verified' | 'expired' | 'locked';
  expiresAt: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface PaymentMethodDoc {
  id: string;
  userId: string;
  walletId?: string;
  memberIds: string[];
  rail: Exclude<PaymentRail, 'internal'>;
  label: string;
  maskedIdentifier: string;
  providerToken: string;
  metadata: Record<string, string>;
  isDefault: boolean;
  status: 'active' | 'pending_verification' | 'removed';
  createdAt: string;
  updatedAt: string;
}

export interface MccControls {
  groceries: boolean;
  dining: boolean;
  education: boolean;
  travel: boolean;
  fuel: boolean;
  gaming: boolean;
  online: boolean;
  international: boolean;
}

export interface VirtualCardDoc {
  id: string;
  walletId: string;
  memberIds: string[];
  formFactor: 'virtual' | 'physical';
  cardholderLabel: string;
  maskedLast4: string;
  expiryMonth: number;
  expiryYear: number;
  network: 'VISA' | 'MASTERCARD' | 'RUPAY';
  status: 'active' | 'frozen' | 'cancelled';
  limits: {
    perTxMinor: number;
    dailyMinor: number;
    monthlyMinor: number;
    spentTodayMinor: number;
    spentMonthMinor: number;
  };
  mccControls: MccControls;
  isStub: true;
  createdAt: string;
  updatedAt: string;
}
