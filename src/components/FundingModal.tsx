'use client';

import { useState } from 'react';
import { Building2, CreditCard, Smartphone, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import { formatMoney, type ExternalRail, type Wallet } from '@/lib/domain';

const RAIL_OPTIONS: Array<{
  rail: ExternalRail;
  label: string;
  sub: string;
  icon: typeof Smartphone;
}> = [
  { rail: 'upi', label: 'UPI', sub: 'Collect / Intent', icon: Smartphone },
  { rail: 'bank', label: 'Bank Account', sub: 'IMPS / NEFT / ACH', icon: Building2 },
  { rail: 'card', label: 'Card (Tokenized)', sub: 'Debit / Credit', icon: CreditCard },
];

export function FundingModal({
  wallet,
  mode,
  onClose,
}: {
  wallet: Wallet | null;
  mode: 'deposit' | 'withdrawal';
  onClose: () => void;
}) {
  const { paymentMethods, depositFunds, requestSensitiveAction } = useWalletPlatform();
  const [rail, setRail] = useState<ExternalRail>('upi');
  const [amountMajor, setAmountMajor] = useState('5000');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!wallet) return null;

  const selectedMethod = paymentMethods.find((m) => m.rail === rail);
  const availableMinor = Math.max(0, wallet.balanceMinor - wallet.pendingHoldMinor);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountMajor);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    const amountMinor = Math.round(numeric * 100);

    if (mode === 'withdrawal') {
      if (amountMinor > availableMinor) {
        setError('Insufficient available balance (check pending holds).');
        return;
      }
      if (amountMinor > wallet.withdrawalLimitMinor) {
        setError(
          `Exceeds wallet limit (${formatMoney(wallet.withdrawalLimitMinor, wallet.currency)}). Request a Limit Change first.`,
        );
        return;
      }
      requestSensitiveAction({
        walletId: wallet.id,
        actionType: 'withdrawal',
        reason: description.trim() || `Withdrawal request via ${rail.toUpperCase()}`,
        payload: {
          amountMinor,
          currency: wallet.currency,
          paymentRail: rail,
          destinationMask: selectedMethod?.maskedIdentifier ?? `${rail.toUpperCase()} account`,
        },
      });
    } else {
      depositFunds({
        walletId: wallet.id,
        amountMinor,
        paymentRail: rail,
        destinationMask: selectedMethod?.maskedIdentifier ?? `${rail.toUpperCase()} rail`,
        description: description.trim() || `Deposit via ${rail.toUpperCase()}`,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold">
              {mode === 'deposit' ? 'Deposit Funds' : 'Request Withdrawal'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {wallet.name} • Available {formatMoney(availableMinor, wallet.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Amount ({wallet.currency})
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={amountMajor}
              onChange={(e) => {
                setAmountMajor(e.target.value);
                setError(null);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-lg font-semibold focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Modular Payment Rail
            </label>
            <div className="grid grid-cols-3 gap-2">
              {RAIL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = rail === opt.rail;
                return (
                  <button
                    key={opt.rail}
                    type="button"
                    onClick={() => setRail(opt.rail)}
                    className={clsx(
                      'flex flex-col items-center rounded-xl border p-3 text-center transition',
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="mt-1.5 text-[11px] font-semibold">{opt.label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedMethod && (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Adapter target: {selectedMethod.maskedIdentifier} (Token:{' '}
                {selectedMethod.providerToken.slice(0, 14)}…)
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Note / Audit Reason
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                mode === 'deposit'
                  ? 'e.g., Monthly shared contribution'
                  : 'e.g., Textbooks or apartment booking'
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {mode === 'withdrawal' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Creates a <strong>pending_approval</strong> state and places a hold until{' '}
              <strong>{wallet.approvalPolicy.requiredApprovals} approver(s)</strong> approve and
              verify their 6-digit OTP.
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            {mode === 'deposit' ? 'Post Deposit' : 'Submit for Approval'}
          </button>
        </div>
      </form>
    </div>
  );
}
