export type CurrencyCode = 'INR' | 'USD';
export type WalletType = 'personal' | 'shared';
export type WalletGroupKind = 'personal' | 'couple' | 'family' | 'group';
export type MemberRole = 'owner' | 'co_owner' | 'guardian' | 'dependent';
export type PaymentRail = 'upi' | 'bank' | 'card' | 'internal';
export type ExternalRail = Exclude<PaymentRail, 'internal'>;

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

export interface WalletMember {
  userId: string;
  displayName: string;
  email: string;
  role: MemberRole;
  canApprove: boolean;
  canDeposit: boolean;
  canRequestWithdrawal: boolean;
}

export interface Wallet {
  id: string;
  name: string;
  description: string;
  type: WalletType;
  groupKind: WalletGroupKind;
  currency: CurrencyCode;
  balanceMinor: number;
  pendingHoldMinor: number;
  withdrawalLimitMinor: number;
  approvalPolicy: {
    mode: 'unanimous' | 'quorum';
    requiredApprovals: number;
    requireOtpForAllApprovers: boolean;
  };
  savingsGoal: {
    title: string;
    targetMinor: number;
    deadline?: string;
  } | null;
  members: WalletMember[];
  status: 'active' | 'frozen';
  updatedAt: string;
}

export interface LedgerEntry {
  accountId: string;
  accountType: 'asset' | 'liability' | 'clearing' | 'fee';
  direction: 'debit' | 'credit';
  amountMinor: number;
}

export interface Transaction {
  id: string;
  walletId: string;
  walletName: string;
  type: 'deposit' | 'withdrawal' | 'transfer_in' | 'transfer_out' | 'fee' | 'reversal';
  status: 'posted' | 'reversed';
  amountMinor: number;
  currency: CurrencyCode;
  paymentRail: PaymentRail;
  railReference: string;
  description: string;
  initiatedBy: string;
  initiatedByName: string;
  approvalRequestId?: string;
  approvedBy: Array<{
    userId: string;
    displayName: string;
    role: string;
    approvedAt: string;
    otpVerifiedAt: string;
  }>;
  ledgerEntries: LedgerEntry[];
  createdAt: string;
}

export interface ApprovalVote {
  decision: 'approved' | 'rejected';
  decidedAt: string;
  otpVerifiedAt?: string;
}

export interface ApprovalRequest {
  id: string;
  walletId: string;
  walletName: string;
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
  expiresAt: string;
  createdAt: string;
  executedAt?: string;
}

export interface PaymentMethod {
  id: string;
  rail: ExternalRail;
  label: string;
  maskedIdentifier: string;
  providerToken: string;
  metadata: Record<string, string>;
  isDefault: boolean;
  status: 'active' | 'pending_verification';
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

export interface VirtualCard {
  id: string;
  walletId: string;
  walletName: string;
  formFactor: 'virtual' | 'physical';
  cardholderLabel: string;
  maskedLast4: string;
  expiryMonth: number;
  expiryYear: number;
  network: 'VISA' | 'MASTERCARD' | 'RUPAY';
  status: 'active' | 'frozen';
  limits: {
    perTxMinor: number;
    dailyMinor: number;
    monthlyMinor: number;
    spentTodayMinor: number;
    spentMonthMinor: number;
  };
  mccControls: MccControls;
  isStub: true;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  kycStatus: 'unverified' | 'pending' | 'verified';
}

export function formatMoney(amountMinor: number, currency: CurrencyCode = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function roleLabel(role: MemberRole): string {
  switch (role) {
    case 'owner':
      return 'Owner';
    case 'co_owner':
      return 'Co-Owner';
    case 'guardian':
      return 'Guardian';
    case 'dependent':
      return 'Dependent';
  }
}

export function actionTypeLabel(actionType: SensitiveActionType): string {
  switch (actionType) {
    case 'withdrawal':
      return 'Withdrawal';
    case 'limit_change':
      return 'Limit Change';
    case 'remove_member':
      return 'Remove Member';
    case 'update_bank_account':
      return 'Bank Account Update';
  }
}
