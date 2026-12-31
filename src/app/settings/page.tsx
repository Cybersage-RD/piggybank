'use client';

import { useState } from 'react';
import { Building2, CreditCard, Lock, Plus, ShieldCheck, Smartphone } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import type { ExternalRail } from '@/lib/domain';
import { StatusBadge } from '@/components/StatusBadge';

export default function SettingsPage() {
  const { paymentMethods, addPaymentMethod, currentUser } = useWalletPlatform();
  const [rail, setRail] = useState<ExternalRail>('upi');
  const [label, setLabel] = useState('');
  const [identifier, setIdentifier] = useState('');

  const handleLinkRail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !identifier.trim()) return;
    const masked =
      rail === 'card'
        ? `Card •••• ${identifier.replace(/\D/g, '').slice(-4) || '4242'}`
        : rail === 'bank'
          ? `Bank •••• ${identifier.replace(/\D/g, '').slice(-4) || '9100'}`
          : identifier.trim();

    addPaymentMethod({
      rail,
      label: label.trim(),
      maskedIdentifier: masked,
      providerToken: `${rail}_tok_${Math.random().toString(36).slice(2, 12)}`,
      metadata:
        rail === 'upi'
          ? { flowType: 'intent', provider: 'NPCI Sandbox' }
          : rail === 'bank'
            ? { scheme: 'IMPS', supports: 'IMPS / NEFT / ACH' }
            : { tokenized: 'PCI Vault (No PAN stored)' },
      isDefault: false,
    });
    setLabel('');
    setIdentifier('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payment Rails &amp; Security</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Modular sandbox adapters ready for production PSP plug-ins (UPI, IMPS/NEFT/ACH,
          tokenized cards).
        </p>
      </div>

      {/* Linked Rails */}
      <div className="grid gap-4 md:grid-cols-3">
        {paymentMethods.map((pm) => {
          const Icon =
            pm.rail === 'upi' ? Smartphone : pm.rail === 'bank' ? Building2 : CreditCard;
          return (
            <div
              key={pm.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <StatusBadge tone="emerald">{pm.isDefault ? 'Default' : 'Active'}</StatusBadge>
              </div>
              <h3 className="mt-3 text-sm font-semibold">{pm.label}</h3>
              <p className="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                {pm.maskedIdentifier}
              </p>
              <p className="mt-2 font-mono text-[10px] text-slate-400">
                Token: {pm.providerToken}
              </p>
            </div>
          );
        })}
      </div>

      {/* Add Tokenized Payment Method */}
      <form
        onSubmit={handleLinkRail}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Plus className="h-4 w-4 text-emerald-600" />
          Link Modular Payment Rail (Tokenized Sandbox)
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <select
            value={rail}
            onChange={(e) => setRail(e.target.value as ExternalRail)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="upi">UPI (VPA)</option>
            <option value="bank">Bank (IMPS/NEFT/ACH)</option>
            <option value="card">Card (Tokenized)</option>
          </select>
          <input
            type="text"
            required
            placeholder="Label (e.g., ICICI Family)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            required
            placeholder={
              rail === 'upi'
                ? 'name@okbank'
                : rail === 'bank'
                  ? 'Last 4 digits (e.g., 4821)'
                  : 'Last 4 digits only (never PAN)'
            }
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Tokenize &amp; Link
          </button>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5 text-emerald-600" />
          Raw card PANs, CVVs, and banking credentials are never persisted in Firestore or logs.
        </p>
      </form>

      {/* Security Posture Summary */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Security &amp; Compliance Posture
        </h2>
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="font-semibold">Account Holder</p>
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              {currentUser.displayName} • {currentUser.email}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="font-semibold">KYC Verification</p>
            <p className="mt-0.5 text-emerald-600 dark:text-emerald-400">
              {currentUser.kycStatus.toUpperCase()} (Storage rules lock /kyc/ to owner UID)
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="font-semibold">OTP Engine</p>
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              CSPRNG 6-digit • Salted SHA-256 • 5m TTL • Max 3 attempts • Single-use
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="font-semibold">Firestore Rules Enforcement</p>
            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
              Zero direct client edits to balances, approvals, OTPs, or double-entry ledger.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
