'use client';

import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import {
  actionTypeLabel,
  formatMoney,
  formatShortDate,
  type ApprovalRequest,
  type CurrencyCode,
} from '@/lib/domain';
import { ApprovalModal } from '@/components/ApprovalModal';
import { approvalStatusBadge, StatusBadge } from '@/components/StatusBadge';

export default function ApprovalsPage() {
  const { approvals } = useWalletPlatform();
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [selected, setSelected] = useState<ApprovalRequest | null>(null);

  const visible = approvals.filter((a) =>
    filter === 'active'
      ? a.status === 'pending_approval' || a.status === 'otp_pending'
      : true,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            Multi-Party Approval Center
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Every sensitive action requires quorum approval AND per-approver 6-digit OTP
            verification before executing.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'active'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Pending
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            All History
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <ShieldCheck className="mx-auto h-10 w-10 text-emerald-500" />
          <h3 className="mt-3 text-sm font-semibold">All caught up</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            No pending multi-party approvals right now.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((req) => {
            const badge = approvalStatusBadge(req.status);
            const verifiedCount = Object.values(req.approvals).filter(
              (v) => v.decision === 'approved' && Boolean(v.otpVerifiedAt),
            ).length;
            const amountMinor = Number(req.payload.amountMinor ?? 0);
            const currency = (req.payload.currency as CurrencyCode) ?? 'INR';

            return (
              <div
                key={req.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={badge.tone} dot={badge.dot}>
                      {badge.label}
                    </StatusBadge>
                    <StatusBadge tone="slate">{actionTypeLabel(req.actionType)}</StatusBadge>
                    <span className="text-[11px] text-slate-400">
                      {formatShortDate(req.createdAt)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold">{req.walletName}</h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {req.reason}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Requested by <strong>{req.requestedByName}</strong> ({req.requestedByRole}) •
                    OTP Quorum: <strong>{verifiedCount}/{req.requiredApprovals}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-mono text-lg font-semibold">
                      {req.actionType === 'withdrawal'
                        ? formatMoney(amountMinor, currency)
                        : req.actionType === 'limit_change'
                          ? formatMoney(Number(req.payload.newWithdrawalLimitMinor ?? 0), currency)
                          : 'Governance'}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {req.actionType === 'limit_change' ? 'New cap' : 'Protected action'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(req)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {req.status === 'pending_approval' || req.status === 'otp_pending'
                      ? 'Review & OTP'
                      : 'View Audit'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ApprovalModal request={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
