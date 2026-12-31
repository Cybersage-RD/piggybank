'use client';

import { useState } from 'react';
import { clsx } from 'clsx';
import { Snowflake, Play, Shield, SlidersHorizontal } from 'lucide-react';
import { formatMoney, type MccControls, type VirtualCard } from '@/lib/domain';
import { StatusBadge } from './StatusBadge';

const MCC_LABELS: Array<{ key: keyof MccControls; label: string }> = [
  { key: 'groceries', label: 'Groceries' },
  { key: 'dining', label: 'Dining' },
  { key: 'education', label: 'Education' },
  { key: 'travel', label: 'Travel' },
  { key: 'fuel', label: 'Fuel' },
  { key: 'gaming', label: 'Gaming' },
  { key: 'online', label: 'Online' },
  { key: 'international', label: 'International' },
];

export function VirtualCardWidget({
  card,
  onToggleFreeze,
  onToggleMcc,
  onUpdateLimits,
}: {
  card: VirtualCard;
  onToggleFreeze: (id: string) => void;
  onToggleMcc: (id: string, key: keyof MccControls) => void;
  onUpdateLimits: (
    id: string,
    limits: { perTxMinor: number; dailyMinor: number; monthlyMinor: number },
  ) => void;
}) {
  const isFrozen = card.status === 'frozen';
  const [editing, setEditing] = useState(false);
  const [perTx, setPerTx] = useState(String(card.limits.perTxMinor / 100));
  const [daily, setDaily] = useState(String(card.limits.dailyMinor / 100));
  const [monthly, setMonthly] = useState(String(card.limits.monthlyMinor / 100));

  const monthlyPct = Math.min(
    100,
    Math.round((card.limits.spentMonthMinor / card.limits.monthlyMinor) * 100),
  );

  const saveLimits = () => {
    onUpdateLimits(card.id, {
      perTxMinor: Math.max(100, Math.round(Number(perTx) * 100)),
      dailyMinor: Math.max(100, Math.round(Number(daily) * 100)),
      monthlyMinor: Math.max(100, Math.round(Number(monthly) * 100)),
    });
    setEditing(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
      {/* Visual Card */}
      <div
        className={clsx(
          'relative overflow-hidden rounded-2xl p-5 text-white transition-all',
          isFrozen
            ? 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 opacity-90'
            : 'bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-900',
        )}
      >
        <div className="flex items-center justify-between">
          <StatusBadge
            tone={isFrozen ? 'sky' : 'emerald'}
            className="bg-white/15 text-white ring-white/20"
          >
            {isFrozen ? 'Frozen' : 'Active'} • {card.formFactor}
          </StatusBadge>
          <span className="font-mono text-xs font-bold tracking-widest opacity-90">
            {card.network}
          </span>
        </div>

        <p className="mt-7 font-mono text-xl tracking-[0.22em]">
          •••• •••• •••• {card.maskedLast4}
        </p>

        <div className="mt-6 flex items-end justify-between text-xs">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/60">Shared Card</p>
            <p className="mt-0.5 font-semibold tracking-wide">{card.cardholderLabel}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-white/60">Valid Thru</p>
            <p className="mt-0.5 font-mono">
              {String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}
            </p>
          </div>
        </div>
      </div>

      {/* Controls Header */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold">{card.walletName}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Future-ready issuer stub (BIN sponsorship plug-in)
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleFreeze(card.id)}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition',
            isFrozen
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
          )}
        >
          {isFrozen ? <Play className="h-3.5 w-3.5" /> : <Snowflake className="h-3.5 w-3.5" />}
          {isFrozen ? 'Unfreeze Card' : 'Freeze Card'}
        </button>
      </div>

      {/* Spend Progress */}
      <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Monthly Spend</span>
          <span className="font-mono">
            {formatMoney(card.limits.spentMonthMinor)} / {formatMoney(card.limits.monthlyMinor)}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${monthlyPct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Per Tx: {formatMoney(card.limits.perTxMinor)}</span>
          <span>Daily: {formatMoney(card.limits.dailyMinor)}</span>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="inline-flex items-center gap-1 font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            <SlidersHorizontal className="h-3 w-3" /> Edit Limits
          </button>
        </div>

        {editing && (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            <label className="text-[10px] font-medium">
              Per Tx (₹)
              <input
                type="number"
                value={perTx}
                onChange={(e) => setPerTx(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
            <label className="text-[10px] font-medium">
              Daily (₹)
              <input
                type="number"
                value={daily}
                onChange={(e) => setDaily(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
            <label className="text-[10px] font-medium">
              Monthly (₹)
              <input
                type="number"
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
            <button
              type="button"
              onClick={saveLimits}
              className="col-span-3 rounded-lg bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
            >
              Save Limits
            </button>
          </div>
        )}
      </div>

      {/* MCC Controls */}
      <div className="mt-4">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
          <Shield className="h-3.5 w-3.5 text-emerald-600" />
          Merchant Category (MCC) Controls
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MCC_LABELS.map((item) => {
            const enabled = card.mccControls[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleMcc(card.id, item.key)}
                className={clsx(
                  'rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition',
                  enabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-800/50',
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
