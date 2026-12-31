'use client';

import { ArrowDownLeft, ArrowUpRight, Lock, Shield, Users } from 'lucide-react';
import { formatMoney, roleLabel, type Wallet } from '@/lib/domain';
import { StatusBadge } from './StatusBadge';

export function WalletCard({
  wallet,
  currentUserId,
  onDeposit,
  onWithdraw,
}: {
  wallet: Wallet;
  currentUserId: string;
  onDeposit: (wallet: Wallet) => void;
  onWithdraw: (wallet: Wallet) => void;
}) {
  const myMember = wallet.members.find((m) => m.userId === currentUserId);
  const availableMinor = Math.max(0, wallet.balanceMinor - wallet.pendingHoldMinor);
  const goalPct = wallet.savingsGoal
    ? Math.min(100, Math.round((wallet.balanceMinor / wallet.savingsGoal.targetMinor) * 100))
    : null;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={wallet.type === 'shared' ? 'indigo' : 'emerald'}>
              {wallet.groupKind === 'couple' && 'Couple • 2-of-2'}
              {wallet.groupKind === 'family' && 'Family • Guardian'}
              {wallet.groupKind === 'group' && 'Shared Group'}
              {wallet.groupKind === 'personal' && 'Personal'}
            </StatusBadge>
            {myMember && <StatusBadge tone="slate">{roleLabel(myMember.role)}</StatusBadge>}
          </div>
          <h3 className="mt-2.5 truncate text-base font-semibold tracking-tight">
            {wallet.name}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
            {wallet.description}
          </p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {wallet.type === 'shared' ? (
            <Users className="h-4 w-4" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Total Ledger Balance
        </p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-tight">
          {formatMoney(wallet.balanceMinor, wallet.currency)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Available: {formatMoney(availableMinor, wallet.currency)}</span>
          {wallet.pendingHoldMinor > 0 && (
            <span className="font-medium text-amber-600 dark:text-amber-400">
              Hold: {formatMoney(wallet.pendingHoldMinor, wallet.currency)}
            </span>
          )}
        </div>
      </div>

      {wallet.savingsGoal && goalPct !== null && (
        <div className="mt-5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <div className="flex items-center justify-between text-xs">
            <span className="truncate font-medium">{wallet.savingsGoal.title}</span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {goalPct}%
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Target: {formatMoney(wallet.savingsGoal.targetMinor, wallet.currency)}</span>
            {wallet.savingsGoal.deadline && <span>Due {wallet.savingsGoal.deadline}</span>}
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-emerald-600" />
          {wallet.approvalPolicy.requiredApprovals} approver(s) + OTP
        </span>
        <span>Limit: {formatMoney(wallet.withdrawalLimitMinor, wallet.currency)}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onDeposit(wallet)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          <ArrowDownLeft className="h-3.5 w-3.5" />
          Deposit
        </button>
        <button
          type="button"
          onClick={() => onWithdraw(wallet)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          {myMember?.role === 'dependent' ? 'Request' : 'Withdraw'}
        </button>
      </div>
    </div>
  );
}
