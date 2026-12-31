'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import {
  CreditCard,
  LayoutDashboard,
  Moon,
  PiggyBank,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/wallets', label: 'Wallets', icon: Wallet },
  { href: '/approvals', label: 'Approvals', icon: ShieldCheck, showCount: true },
  { href: '/ledger', label: 'Ledger', icon: ReceiptText },
  { href: '/cards', label: 'Cards', icon: CreditCard },
  { href: '/settings', label: 'Rails & Security', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    isSandbox,
    darkMode,
    toggleDarkMode,
    approvals,
    currentUser,
    availableUsers,
    switchDemoUser,
    toasts,
    dismissToast,
  } = useWalletPlatform();

  const pendingCount = approvals.filter(
    (a) => a.status === 'pending_approval' || a.status === 'otp_pending',
  ).length;

  // Hide chrome on standalone auth page
  if (pathname?.startsWith('/auth')) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight">PiggyBank</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Shared-Wallet Banking
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.showCount && pendingCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              Active Persona (RBAC)
            </div>
            <select
              aria-label="Switch demo persona"
              value={currentUser.uid}
              onChange={(e) => switchDemoUser(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              {availableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName}{' '}
                  {u.uid === 'user_kabir' ? '(Dependent)' : '(Approver)'}
                </option>
              ))}
            </select>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Switch between Co-Owners & Dependent to test 2-of-2 OTP approvals.
            </p>
          </div>

          <Link
            href="/auth"
            className="mt-3 block rounded-lg px-3 py-2 text-center text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Firebase Auth Sign-In Screen
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85 sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <PiggyBank className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">PiggyBank</span>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {isSandbox ? 'Sandbox Demo Mode (Emulator-ready)' : 'Connected to Firebase'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Switch persona"
              value={currentUser.uid}
              onChange={(e) => switchDemoUser(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium lg:hidden dark:border-slate-700 dark:bg-slate-800"
            >
              {availableUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName.split(' ')[0]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white dark:bg-emerald-500 dark:text-slate-950">
                {currentUser.displayName[0]}
              </div>
              <span className="hidden text-xs font-medium sm:inline">
                {currentUser.displayName}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:pb-10">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'relative flex flex-col items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium',
                active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400',
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.showCount && pendingCount > 0 && (
                <span className="absolute right-1 top-0.5 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Toast Notifications */}
      <div className="fixed bottom-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 lg:bottom-5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={clsx(
              'flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated backdrop-blur',
              toast.tone === 'success' &&
                'border-emerald-200 bg-white text-slate-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100',
              toast.tone === 'warning' &&
                'border-amber-200 bg-white text-slate-900 dark:border-amber-800 dark:bg-slate-900 dark:text-slate-100',
              toast.tone === 'error' &&
                'border-rose-200 bg-white text-slate-900 dark:border-rose-800 dark:bg-slate-900 dark:text-slate-100',
              toast.tone === 'info' &&
                'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
