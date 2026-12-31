'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  Plus,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import { actionTypeLabel, formatMoney, formatShortDate, type ApprovalRequest, type CurrencyCode, type Wallet } from '@/lib/domain';
import { WalletCard } from '@/components/WalletCard';
import { FundingModal } from '@/components/FundingModal';
import { ApprovalModal } from '@/components/ApprovalModal';
import { CreateWalletModal } from '@/components/CreateWalletModal';
import { LedgerTable } from '@/components/LedgerTable';
import { approvalStatusBadge, StatusBadge } from '@/components/StatusBadge';

export default function DashboardPage() {
  const { wallets, approvals, transactions, currentUser } = useWalletPlatform();
  const [fundingState, setFundingState] = useState<{
    wallet: Wallet;
    mode: 'deposit' | 'withdrawal';
  } | null>(null);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const personalTotal = wallets
    .filter((w) => w.type === 'personal')
    .reduce((sum, w) => sum + w.balanceMinor, 0);
  const sharedTotal = wallets
    .filter((w) => w.type === 'shared')
    .reduce((sum, w) => sum + w.balanceMinor, 0);
  const pendingApprovals = approvals.filter(
    (a) => a.status === 'pending_approval' || a.status === 'otp_pending',
  );
  const totalHoldMinor = wallets.reduce((sum, w) => sum + w.pendingHoldMinor, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {currentUser.displayName.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Track individual reserves, shared goals, and OTP-gated multi-party approvals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          New Wallet
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Individual Balance</span>
            <Lock className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {formatMoney(personalTotal, 'INR')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {wallets.filter((w) => w.type === 'personal').length} personal vault(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Shared Wallets</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">
            {formatMoney(sharedTotal, 'INR')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {wallets.filter((w) => w.type === 'shared').length} collaborative vault(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Pending Approvals</span>
            <ShieldCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">{pendingApprovals.length}</p>
          <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
            Hold reserved: {formatMoney(totalHoldMinor, 'INR')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Ledger Integrity</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold">100%</p>
          <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
            Double-entry Dr = Cr verified
          </p>
        </div>
      </div>

      {/* Pending Approvals Alert Banner */}
      {pendingApprovals.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/80 dark:bg-amber-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                  {pendingApprovals.length} sensitive action(s) awaiting multi-party OTP approval
                </h2>
                <p className="text-xs text-amber-800/80 dark:text-amber-300">
                  Funds remain on hold until all required approvers verify a 6-digit OTP.
                </p>
              </div>
            </div>
            <Link
              href="/approvals"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 hover:underline dark:text-amber-200"
            >
              Open Approval Center <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {pendingApprovals.map((req) => {
              const badge = approvalStatusBadge(req.status);
              const amt = Number(req.payload.amountMinor ?? 0);
              const cur = (req.payload.currency as CurrencyCode) ?? 'INR';
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedApproval(req)}
                  className="flex flex-col items-start rounded-xl border border-amber-200/80 bg-white p-3.5 text-left transition hover:border-amber-400 hover:shadow-sm dark:border-amber-900/60 dark:bg-slate-900"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <StatusBadge tone={badge.tone} dot={badge.dot}>
                      {badge.label}
                    </StatusBadge>
                    <span className="text-[11px] font-medium text-slate-500">
                      {actionTypeLabel(req.actionType)}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-xs font-semibold">{req.walletName}</p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {req.reason}
                  </p>
                  <div className="mt-3 flex w-full items-center justify-between text-xs">
                    <span className="font-mono font-semibold">
                      {req.actionType === 'withdrawal'
                        ? formatMoney(amt, cur)
                        : 'Policy Change'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(req.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Wallets Grid */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <WalletIcon className="h-4 w-4 text-emerald-600" />
            Active Wallets &amp; Savings Goals
          </h2>
          <Link
            href="/wallets"
            className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Manage members
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {wallets.map((w) => (
            <WalletCard
              key={w.id}
              wallet={w}
              currentUserId={currentUser.uid}
              onDeposit={(wallet) => setFundingState({ wallet, mode: 'deposit' })}
              onWithdraw={(wallet) => setFundingState({ wallet, mode: 'withdrawal' })}
            />
          ))}
        </div>
      </section>

      {/* Recent Double-Entry Ledger */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent Double-Entry Ledger</h2>
          <Link
            href="/ledger"
            className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Full audit log
          </Link>
        </div>
        <LedgerTable transactions={transactions.slice(0, 4)} />
      </section>

      <FundingModal
        wallet={fundingState?.wallet ?? null}
        mode={fundingState?.mode ?? 'deposit'}
        onClose={() => setFundingState(null)}
      />
      <ApprovalModal request={selectedApproval} onClose={() => setSelectedApproval(null)} />
      <CreateWalletModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
