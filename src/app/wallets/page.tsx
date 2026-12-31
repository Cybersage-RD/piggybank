'use client';

import { useState } from 'react';
import { Plus, Shield, Users } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import { roleLabel, type Wallet } from '@/lib/domain';
import { WalletCard } from '@/components/WalletCard';
import { FundingModal } from '@/components/FundingModal';
import { CreateWalletModal } from '@/components/CreateWalletModal';
import { StatusBadge } from '@/components/StatusBadge';

export default function WalletsPage() {
  const { wallets, currentUser, requestSensitiveAction } = useWalletPlatform();
  const [fundingState, setFundingState] = useState<{
    wallet: Wallet;
    mode: 'deposit' | 'withdrawal';
  } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const handleRequestLimitChange = (wallet: Wallet) => {
    const newLimit = wallet.withdrawalLimitMinor + 5000000;
    requestSensitiveAction({
      walletId: wallet.id,
      actionType: 'limit_change',
      reason: `Increase single-withdrawal cap by ₹50,000 for ${wallet.name}`,
      payload: {
        currentWithdrawalLimitMinor: wallet.withdrawalLimitMinor,
        newWithdrawalLimitMinor: newLimit,
        currency: wallet.currency,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Personal &amp; Shared Wallets</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Configure Co-Owner 2-of-2 rules, Guardian/Dependent permissions, and savings goals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Create Wallet
        </button>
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

      {/* Member RBAC Matrix */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Users className="h-4 w-4 text-emerald-600" />
          Member RBAC &amp; Approval Policies
        </h2>

        <div className="grid gap-4 lg:grid-cols-2">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{w.name}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Policy: {w.approvalPolicy.mode} ({w.approvalPolicy.requiredApprovals} required
                    + 6-digit OTP)
                  </p>
                </div>
                {w.type === 'shared' && (
                  <button
                    type="button"
                    onClick={() => handleRequestLimitChange(w)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <Shield className="h-3 w-3 text-emerald-600" />
                    Request Limit Change
                  </button>
                )}
              </div>

              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {w.members.map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium">{m.displayName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={m.canApprove ? 'emerald' : 'amber'}>
                        {roleLabel(m.role)}
                      </StatusBadge>
                      <span className="hidden text-[10px] text-slate-400 sm:inline">
                        {m.canApprove ? 'Approve + OTP' : 'Deposit & Request'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <FundingModal
        wallet={fundingState?.wallet ?? null}
        mode={fundingState?.mode ?? 'deposit'}
        onClose={() => setFundingState(null)}
      />
      <CreateWalletModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
