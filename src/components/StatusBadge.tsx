'use client';

import { clsx } from 'clsx';

type BadgeTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'slate' | 'indigo';

const TONE_STYLES: Record<BadgeTone, string> = {
  emerald:
    'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70',
  amber:
    'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/70',
  rose:
    'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/70',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800/70',
  indigo:
    'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/70',
  slate:
    'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
};

export function StatusBadge({
  children,
  tone = 'slate',
  dot = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_STYLES[tone],
        className,
      )}
    >
      {dot && (
        <span
          className={clsx(
            'h-1.5 w-1.5 rounded-full',
            tone === 'emerald' && 'bg-emerald-500',
            tone === 'amber' && 'bg-amber-500 animate-pulse',
            tone === 'rose' && 'bg-rose-500',
            tone === 'sky' && 'bg-sky-500',
            tone === 'indigo' && 'bg-indigo-500',
            tone === 'slate' && 'bg-slate-400',
          )}
        />
      )}
      {children}
    </span>
  );
}

export function approvalStatusBadge(status: string) {
  switch (status) {
    case 'pending_approval':
      return { tone: 'amber' as const, label: 'Pending Approval', dot: true };
    case 'otp_pending':
      return { tone: 'indigo' as const, label: 'OTP Pending', dot: true };
    case 'approved':
      return { tone: 'sky' as const, label: 'Approved', dot: false };
    case 'executed':
      return { tone: 'emerald' as const, label: 'Executed', dot: false };
    case 'rejected':
      return { tone: 'rose' as const, label: 'Rejected', dot: false };
    case 'expired':
      return { tone: 'slate' as const, label: 'Expired', dot: false };
    default:
      return { tone: 'slate' as const, label: status.replace(/_/g, ' '), dot: false };
  }
}
