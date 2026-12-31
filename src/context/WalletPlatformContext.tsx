'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  DEMO_USERS,
  INITIAL_APPROVALS,
  INITIAL_PAYMENT_METHODS,
  INITIAL_TRANSACTIONS,
  INITIAL_VIRTUAL_CARDS,
  INITIAL_WALLETS,
} from '@/lib/demoData';
import type {
  ApprovalRequest,
  CurrencyCode,
  ExternalRail,
  MccControls,
  PaymentMethod,
  SensitiveActionType,
  Transaction,
  UserProfile,
  VirtualCard,
  Wallet,
  WalletGroupKind,
} from '@/lib/domain';
import { hasLiveFirebaseConfig, shouldUseEmulators } from '@/lib/firebase';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

interface WalletPlatformContextValue {
  isSandbox: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  currentUser: UserProfile;
  availableUsers: UserProfile[];
  switchDemoUser: (uid: string) => void;
  wallets: Wallet[];
  approvals: ApprovalRequest[];
  transactions: Transaction[];
  paymentMethods: PaymentMethod[];
  virtualCards: VirtualCard[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (toast: Omit<ToastMessage, 'id'>) => void;
  createWallet: (input: {
    name: string;
    description: string;
    groupKind: WalletGroupKind;
    currency: CurrencyCode;
    withdrawalLimitMinor: number;
    goalTitle?: string;
    goalTargetMinor?: number;
  }) => void;
  depositFunds: (input: {
    walletId: string;
    amountMinor: number;
    paymentRail: ExternalRail;
    destinationMask: string;
    description: string;
  }) => void;
  requestSensitiveAction: (input: {
    walletId: string;
    actionType: SensitiveActionType;
    reason: string;
    payload: Record<string, unknown>;
  }) => ApprovalRequest;
  approveAndVerifyOtp: (input: {
    approvalRequestId: string;
    decision: 'approved' | 'rejected';
    otpVerified?: boolean;
  }) => { executed: boolean; status: ApprovalRequest['status'] };
  toggleCardFreeze: (cardId: string) => void;
  updateCardLimits: (
    cardId: string,
    limits: { perTxMinor: number; dailyMinor: number; monthlyMinor: number },
  ) => void;
  toggleCardMcc: (cardId: string, key: keyof MccControls) => void;
  addPaymentMethod: (method: Omit<PaymentMethod, 'id' | 'status'>) => void;
}

const WalletPlatformContext = createContext<WalletPlatformContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function WalletPlatformProvider({ children }: { children: React.ReactNode }) {
  const isSandbox = !(hasLiveFirebaseConfig() || shouldUseEmulators);
  const [darkMode, setDarkMode] = useState(false);
  const [currentUid, setCurrentUid] = useState<string>(DEMO_USERS[0].uid);
  const [wallets, setWallets] = useState<Wallet[]>(INITIAL_WALLETS);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>(INITIAL_APPROVALS);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(INITIAL_PAYMENT_METHODS);
  const [virtualCards, setVirtualCards] = useState<VirtualCard[]>(INITIAL_VIRTUAL_CARDS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = useMemo(
    () => DEMO_USERS.find((u) => u.uid === currentUid) ?? DEMO_USERS[0],
    [currentUid],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      return next;
    });
  }, []);

  const switchDemoUser = useCallback(
    (uid: string) => {
      const target = DEMO_USERS.find((u) => u.uid === uid);
      if (!target) return;
      setCurrentUid(uid);
      notify({
        tone: 'info',
        title: `Switched persona to ${target.displayName}`,
        description:
          uid === 'user_kabir'
            ? 'Dependent view: can deposit & request withdrawals only.'
            : 'Approver view: can vote and verify 6-digit OTPs.',
      });
    },
    [notify],
  );

  const createWallet = useCallback(
    (input: {
      name: string;
      description: string;
      groupKind: WalletGroupKind;
      currency: CurrencyCode;
      withdrawalLimitMinor: number;
      goalTitle?: string;
      goalTargetMinor?: number;
    }) => {
      const isPersonal = input.groupKind === 'personal';
      const newWallet: Wallet = {
        id: makeId('wal'),
        name: input.name,
        description: input.description,
        type: isPersonal ? 'personal' : 'shared',
        groupKind: input.groupKind,
        currency: input.currency,
        balanceMinor: 0,
        pendingHoldMinor: 0,
        withdrawalLimitMinor: input.withdrawalLimitMinor,
        approvalPolicy: {
          mode: input.groupKind === 'family' ? 'quorum' : 'unanimous',
          requiredApprovals: input.groupKind === 'couple' ? 2 : 1,
          requireOtpForAllApprovers: true,
        },
        savingsGoal:
          input.goalTitle && input.goalTargetMinor
            ? { title: input.goalTitle, targetMinor: input.goalTargetMinor }
            : null,
        members: isPersonal
          ? [
              {
                userId: currentUser.uid,
                displayName: currentUser.displayName,
                email: currentUser.email,
                role: 'owner',
                canApprove: true,
                canDeposit: true,
                canRequestWithdrawal: true,
              },
            ]
          : input.groupKind === 'couple'
            ? [
                {
                  userId: currentUser.uid,
                  displayName: currentUser.displayName,
                  email: currentUser.email,
                  role: 'co_owner',
                  canApprove: true,
                  canDeposit: true,
                  canRequestWithdrawal: true,
                },
                {
                  userId: 'user_meera',
                  displayName: 'Meera Sharma',
                  email: 'meera@piggybank.demo',
                  role: 'co_owner',
                  canApprove: true,
                  canDeposit: true,
                  canRequestWithdrawal: true,
                },
              ]
            : [
                {
                  userId: 'user_aarav',
                  displayName: 'Aarav Sharma',
                  email: 'aarav@piggybank.demo',
                  role: 'guardian',
                  canApprove: true,
                  canDeposit: true,
                  canRequestWithdrawal: true,
                },
                {
                  userId: 'user_kabir',
                  displayName: 'Kabir Sharma',
                  email: 'kabir@piggybank.demo',
                  role: 'dependent',
                  canApprove: false,
                  canDeposit: true,
                  canRequestWithdrawal: true,
                },
              ],
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
      setWallets((prev) => [newWallet, ...prev]);
      notify({
        tone: 'success',
        title: 'Wallet created',
        description: `${newWallet.name} is ready with OTP-protected rules.`,
      });
    },
    [currentUser, notify],
  );

  const depositFunds = useCallback(
    (input: {
      walletId: string;
      amountMinor: number;
      paymentRail: ExternalRail;
      destinationMask: string;
      description: string;
    }) => {
      const wallet = wallets.find((w) => w.id === input.walletId);
      if (!wallet) return;

      const nowIso = new Date().toISOString();
      const railRef = `${input.paymentRail.toUpperCase()}-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;

      const tx: Transaction = {
        id: makeId('tx'),
        walletId: wallet.id,
        walletName: wallet.name,
        type: 'deposit',
        status: 'posted',
        amountMinor: input.amountMinor,
        currency: wallet.currency,
        paymentRail: input.paymentRail,
        railReference: railRef,
        description: input.description || `Deposit via ${input.paymentRail.toUpperCase()}`,
        initiatedBy: currentUser.uid,
        initiatedByName: currentUser.displayName,
        approvedBy: [],
        ledgerEntries: [
          {
            accountId: `clearing:${input.paymentRail}`,
            accountType: 'clearing',
            direction: 'debit',
            amountMinor: input.amountMinor,
          },
          {
            accountId: `wallet:${wallet.id}`,
            accountType: 'liability',
            direction: 'credit',
            amountMinor: input.amountMinor,
          },
        ],
        createdAt: nowIso,
      };

      setWallets((prev) =>
        prev.map((w) =>
          w.id === wallet.id
            ? { ...w, balanceMinor: w.balanceMinor + input.amountMinor, updatedAt: nowIso }
            : w,
        ),
      );
      setTransactions((prev) => [tx, ...prev]);
      notify({
        tone: 'success',
        title: 'Deposit posted to double-entry ledger',
        description: `Ref ${railRef} via ${input.paymentRail.toUpperCase()} (${input.destinationMask})`,
      });
    },
    [currentUser, notify, wallets],
  );

  const requestSensitiveAction = useCallback(
    (input: {
      walletId: string;
      actionType: SensitiveActionType;
      reason: string;
      payload: Record<string, unknown>;
    }): ApprovalRequest => {
      const wallet = wallets.find((w) => w.id === input.walletId)!;
      const member = wallet.members.find((m) => m.userId === currentUser.uid);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const approverIds = wallet.members.filter((m) => m.canApprove).map((m) => m.userId);

      const req: ApprovalRequest = {
        id: makeId('apr'),
        walletId: wallet.id,
        walletName: wallet.name,
        actionType: input.actionType,
        status: 'pending_approval',
        requestedBy: currentUser.uid,
        requestedByName: currentUser.displayName,
        requestedByRole: member?.role ?? 'co_owner',
        reason: input.reason,
        payload: input.payload,
        requiredApproverIds: approverIds,
        requiredApprovals: wallet.approvalPolicy.requiredApprovals,
        approvals: {},
        expiresAt: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
        createdAt: nowIso,
      };

      if (input.actionType === 'withdrawal') {
        const amountMinor = Number(input.payload.amountMinor) || 0;
        setWallets((prev) =>
          prev.map((w) =>
            w.id === wallet.id
              ? { ...w, pendingHoldMinor: w.pendingHoldMinor + amountMinor, updatedAt: nowIso }
              : w,
          ),
        );
      }

      setApprovals((prev) => [req, ...prev]);
      notify({
        tone: 'warning',
        title: 'Pending approval created',
        description: `Requires ${req.requiredApprovals} approver(s) with 6-digit OTP verification.`,
      });
      return req;
    },
    [currentUser, notify, wallets],
  );

  const approveAndVerifyOtp = useCallback(
    (input: {
      approvalRequestId: string;
      decision: 'approved' | 'rejected';
      otpVerified?: boolean;
    }): { executed: boolean; status: ApprovalRequest['status'] } => {
      const target = approvals.find((a) => a.id === input.approvalRequestId);
      if (!target) return { executed: false, status: 'pending_approval' };

      const nowIso = new Date().toISOString();
      const nextApprovals = {
        ...target.approvals,
        [currentUser.uid]: {
          decision: input.decision,
          decidedAt: nowIso,
          otpVerifiedAt: input.decision === 'approved' && input.otpVerified ? nowIso : undefined,
        },
      };

      if (input.decision === 'rejected') {
        setApprovals((prev) =>
          prev.map((a) =>
            a.id === target.id ? { ...a, status: 'rejected', approvals: nextApprovals } : a,
          ),
        );
        if (target.actionType === 'withdrawal') {
          const hold = Number(target.payload.amountMinor) || 0;
          setWallets((prev) =>
            prev.map((w) =>
              w.id === target.walletId
                ? { ...w, pendingHoldMinor: Math.max(0, w.pendingHoldMinor - hold) }
                : w,
            ),
          );
        }
        notify({
          tone: 'info',
          title: 'Request rejected',
          description: 'Pending balance hold has been released.',
        });
        return { executed: false, status: 'rejected' };
      }

      const verifiedCount = Object.values(nextApprovals).filter(
        (v) => v.decision === 'approved' && Boolean(v.otpVerifiedAt),
      ).length;

      const canExecute = verifiedCount >= target.requiredApprovals;

      if (!canExecute) {
        setApprovals((prev) =>
          prev.map((a) =>
            a.id === target.id ? { ...a, status: 'otp_pending', approvals: nextApprovals } : a,
          ),
        );
        notify({
          tone: 'info',
          title: 'Your OTP approval was recorded',
          description: `Waiting for ${target.requiredApprovals - verifiedCount} more approver(s) to verify OTP.`,
        });
        return { executed: false, status: 'otp_pending' };
      }

      // Execute atomically in sandbox state
      if (target.actionType === 'withdrawal') {
        const amountMinor = Number(target.payload.amountMinor) || 0;
        const rail = (target.payload.paymentRail as ExternalRail) ?? 'upi';
        const wallet = wallets.find((w) => w.id === target.walletId);
        const railRef = `${rail.toUpperCase()}-OUT-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;

        setWallets((prev) =>
          prev.map((w) =>
            w.id === target.walletId
              ? {
                  ...w,
                  balanceMinor: Math.max(0, w.balanceMinor - amountMinor),
                  pendingHoldMinor: Math.max(0, w.pendingHoldMinor - amountMinor),
                  updatedAt: nowIso,
                }
              : w,
          ),
        );

        const approvedBy = Object.entries(nextApprovals)
          .filter(([, v]) => v.decision === 'approved' && v.otpVerifiedAt)
          .map(([uid, v]) => {
            const u = DEMO_USERS.find((du) => du.uid === uid);
            const role = wallet?.members.find((m) => m.userId === uid)?.role ?? 'approver';
            return {
              userId: uid,
              displayName: u?.displayName ?? uid,
              role,
              approvedAt: v.decidedAt,
              otpVerifiedAt: v.otpVerifiedAt!,
            };
          });

        const tx: Transaction = {
          id: makeId('tx'),
          walletId: target.walletId,
          walletName: target.walletName,
          type: 'withdrawal',
          status: 'posted',
          amountMinor,
          currency: (target.payload.currency as CurrencyCode) ?? 'INR',
          paymentRail: rail,
          railReference: railRef,
          description: target.reason,
          initiatedBy: target.requestedBy,
          initiatedByName: target.requestedByName,
          approvalRequestId: target.id,
          approvedBy,
          ledgerEntries: [
            {
              accountId: `wallet:${target.walletId}`,
              accountType: 'liability',
              direction: 'debit',
              amountMinor,
            },
            {
              accountId: `clearing:${rail}`,
              accountType: 'clearing',
              direction: 'credit',
              amountMinor,
            },
          ],
          createdAt: nowIso,
        };
        setTransactions((prev) => [tx, ...prev]);
      } else if (target.actionType === 'limit_change') {
        const newLimitMinor = Number(target.payload.newWithdrawalLimitMinor) || 0;
        setWallets((prev) =>
          prev.map((w) =>
            w.id === target.walletId
              ? { ...w, withdrawalLimitMinor: newLimitMinor, updatedAt: nowIso }
              : w,
          ),
        );
      }

      setApprovals((prev) =>
        prev.map((a) =>
          a.id === target.id
            ? { ...a, status: 'executed', approvals: nextApprovals, executedAt: nowIso }
            : a,
        ),
      );
      notify({
        tone: 'success',
        title: 'Multi-party approval executed',
        description: 'All required OTPs verified and ledger updated atomically.',
      });
      return { executed: true, status: 'executed' };
    },
    [approvals, currentUser, notify, wallets],
  );

  const toggleCardFreeze = useCallback(
    (cardId: string) => {
      setVirtualCards((prev) =>
        prev.map((c) => {
          if (c.id !== cardId) return c;
          const nextStatus = c.status === 'frozen' ? 'active' : 'frozen';
          notify({
            tone: nextStatus === 'frozen' ? 'warning' : 'success',
            title: nextStatus === 'frozen' ? 'Card frozen instantly' : 'Card unfrozen',
            description: `•••• ${c.maskedLast4} (${c.cardholderLabel})`,
          });
          return { ...c, status: nextStatus };
        }),
      );
    },
    [notify],
  );

  const updateCardLimits = useCallback(
    (
      cardId: string,
      limits: { perTxMinor: number; dailyMinor: number; monthlyMinor: number },
    ) => {
      setVirtualCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, limits: { ...c.limits, ...limits } } : c)),
      );
      notify({
        tone: 'success',
        title: 'Card spending limits updated',
        description: 'Per-transaction, daily, and monthly caps saved.',
      });
    },
    [notify],
  );

  const toggleCardMcc = useCallback((cardId: string, key: keyof MccControls) => {
    setVirtualCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? { ...c, mccControls: { ...c.mccControls, [key]: !c.mccControls[key] } }
          : c,
      ),
    );
  }, []);

  const addPaymentMethod = useCallback(
    (method: Omit<PaymentMethod, 'id' | 'status'>) => {
      const created: PaymentMethod = {
        ...method,
        id: makeId('pm'),
        status: 'active',
      };
      setPaymentMethods((prev) => [created, ...prev]);
      notify({
        tone: 'success',
        title: 'Payment rail linked',
        description: `${created.label} (${created.maskedIdentifier}) tokenized safely.`,
      });
    },
    [notify],
  );

  return (
    <WalletPlatformContext.Provider
      value={{
        isSandbox,
        darkMode,
        toggleDarkMode,
        currentUser,
        availableUsers: DEMO_USERS,
        switchDemoUser,
        wallets,
        approvals,
        transactions,
        paymentMethods,
        virtualCards,
        toasts,
        dismissToast,
        notify,
        createWallet,
        depositFunds,
        requestSensitiveAction,
        approveAndVerifyOtp,
        toggleCardFreeze,
        updateCardLimits,
        toggleCardMcc,
        addPaymentMethod,
      }}
    >
      {children}
    </WalletPlatformContext.Provider>
  );
}

export function useWalletPlatform() {
  const ctx = useContext(WalletPlatformContext);
  if (!ctx) {
    throw new Error('useWalletPlatform must be used within WalletPlatformProvider');
  }
  return ctx;
}
