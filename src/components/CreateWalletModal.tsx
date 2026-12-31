'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import type { CurrencyCode, WalletGroupKind } from '@/lib/domain';

export function CreateWalletModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createWallet } = useWalletPlatform();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [groupKind, setGroupKind] = useState<WalletGroupKind>('couple');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [limitMajor, setLimitMajor] = useState('50000');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetMajor, setGoalTargetMajor] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    createWallet({
      name: name.trim(),
      description:
        description.trim() ||
        (groupKind === 'couple'
          ? 'Unanimous 2-of-2 Co-Owner approval + OTP.'
          : groupKind === 'family'
            ? 'Guardian/Dependent wallet with OTP-approved withdrawals.'
            : 'Personal OTP-protected savings vault.'),
      groupKind,
      currency,
      withdrawalLimitMinor: Math.max(100, Math.round(Number(limitMajor) * 100)),
      goalTitle: goalTitle.trim() || undefined,
      goalTargetMinor:
        goalTargetMajor && Number(goalTargetMajor) > 0
          ? Math.round(Number(goalTargetMajor) * 100)
          : undefined,
    });
    setName('');
    setDescription('');
    setGoalTitle('');
    setGoalTargetMajor('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <h2 className="text-lg font-semibold">Create Wallet</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-medium">Wallet Type &amp; RBAC</label>
            <select
              value={groupKind}
              onChange={(e) => setGroupKind(e.target.value as WalletGroupKind)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="couple">Shared — Couple (Co-Owners, unanimous 2-of-2 + OTP)</option>
              <option value="family">Shared — Family (Guardian / Dependent + OTP)</option>
              <option value="group">Shared — Group Savings (M-of-N + OTP)</option>
              <option value="personal">Personal Savings Vault</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Wallet Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Europe Trip 2028"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Withdrawal Limit</label>
              <input
                type="number"
                min="100"
                required
                value={limitMajor}
                onChange={(e) => setLimitMajor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Goal Title (optional)</label>
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Goa Escape"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Target Amount</label>
              <input
                type="number"
                min="1"
                value={goalTargetMajor}
                onChange={(e) => setGoalTargetMajor(e.target.value)}
                placeholder="100000"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Create Wallet
          </button>
        </div>
      </form>
    </div>
  );
}
