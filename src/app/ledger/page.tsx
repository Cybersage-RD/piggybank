'use client';

import { useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import { LedgerTable } from '@/components/LedgerTable';

export default function LedgerPage() {
  const { transactions, wallets } = useWalletPlatform();
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [railFilter, setRailFilter] = useState<string>('all');

  const filtered = transactions.filter((tx) => {
    if (walletFilter !== 'all' && tx.walletId !== walletFilter) return false;
    if (railFilter !== 'all' && tx.paymentRail !== railFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ReceiptText className="h-6 w-6 text-emerald-600" />
            Immutable Double-Entry Ledger
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Click any row to inspect balanced debit/credit entries, approvers, OTP timestamps,
            and payment rail references.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Wallets</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={railFilter}
            onChange={(e) => setRailFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">All Rails</option>
            <option value="upi">UPI</option>
            <option value="bank">Bank (IMPS/NEFT/ACH)</option>
            <option value="card">Card</option>
          </select>
        </div>
      </div>

      <LedgerTable transactions={filtered} />
    </div>
  );
}
