'use client';

import { Fragment, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Scale,
} from 'lucide-react';
import { formatMoney, formatShortDate, type Transaction } from '@/lib/domain';
import { StatusBadge } from './StatusBadge';

export function LedgerTable({ transactions }: { transactions: Transaction[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(transactions[0]?.id ?? null);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Transaction</th>
              <th className="px-4 py-3">Wallet</th>
              <th className="px-4 py-3">Rail</th>
              <th className="px-4 py-3">Initiated / Approved</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Audit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((tx) => {
              const isCredit = tx.type === 'deposit' || tx.type === 'transfer_in';
              const isOpen = expandedId === tx.id;
              const debitTotal = tx.ledgerEntries
                .filter((e) => e.direction === 'debit')
                .reduce((acc, e) => acc + e.amountMinor, 0);
              const creditTotal = tx.ledgerEntries
                .filter((e) => e.direction === 'credit')
                .reduce((acc, e) => acc + e.amountMinor, 0);
              const balanced = debitTotal === creditTotal;

              return (
                <Fragment key={tx.id}>
                  <tr
                    className="cursor-pointer transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    onClick={() => setExpandedId(isOpen ? null : tx.id)}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className={
                            isCredit
                              ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                          }
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{tx.description}</p>
                          <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {tx.railReference} • {formatShortDate(tx.createdAt)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {tx.walletName}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge tone="slate">{tx.paymentRail.toUpperCase()}</StatusBadge>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium">{tx.initiatedByName}</p>
                      {tx.approvedBy.length > 0 ? (
                        <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          Approved &amp; OTP verified ({tx.approvedBy.length})
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-400">Direct deposit</p>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono font-semibold ${
                        isCredit
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatMoney(tx.amountMinor, tx.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                      <td colSpan={6} className="px-4 py-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                <Scale className="h-3.5 w-3.5" />
                                Double-Entry Postings
                              </span>
                              <StatusBadge tone={balanced ? 'emerald' : 'rose'}>
                                <CheckCircle2 className="h-3 w-3" />
                                {balanced ? 'Balanced (Dr = Cr)' : 'Unbalanced'}
                              </StatusBadge>
                            </div>
                            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-900">
                              {tx.ledgerEntries.map((entry, idx) => (
                                <div key={idx} className="flex items-center justify-between">
                                  <span>
                                    <span
                                      className={
                                        entry.direction === 'debit'
                                          ? 'mr-2 font-bold text-amber-600'
                                          : 'mr-2 font-bold text-emerald-600'
                                      }
                                    >
                                      {entry.direction === 'debit' ? 'DR' : 'CR'}
                                    </span>
                                    {entry.accountId}
                                  </span>
                                  <span>{formatMoney(entry.amountMinor, tx.currency)}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              Approval &amp; OTP Audit Trail
                            </p>
                            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-[11px] dark:border-slate-700 dark:bg-slate-900">
                              <p>
                                <span className="text-slate-500">Initiated by:</span>{' '}
                                <strong>{tx.initiatedByName}</strong>
                              </p>
                              <p>
                                <span className="text-slate-500">Payment rail ref:</span>{' '}
                                <span className="font-mono">{tx.railReference}</span>
                              </p>
                              {tx.approvedBy.length === 0 ? (
                                <p className="text-slate-500">
                                  No multi-party approval required for inbound deposit.
                                </p>
                              ) : (
                                tx.approvedBy.map((a) => (
                                  <div
                                    key={a.userId}
                                    className="rounded-lg bg-emerald-50/70 p-2 dark:bg-emerald-950/40"
                                  >
                                    <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                                      {a.displayName} ({a.role})
                                    </p>
                                    <p className="font-mono text-[10px] text-emerald-700/80 dark:text-emerald-400">
                                      OTP verified: {formatShortDate(a.otpVerifiedAt)}
                                    </p>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
