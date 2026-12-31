import type { Metadata } from 'next';
import './globals.css';
import { WalletPlatformProvider } from '@/context/WalletPlatformContext';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'PiggyBank — Collaborative Shared-Wallet Banking',
  description:
    'Production-grade MVP for couples, parents & kids, and shared savings groups with multi-party OTP approvals and double-entry accounting.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        <WalletPlatformProvider>
          <AppShell>{children}</AppShell>
        </WalletPlatformProvider>
      </body>
    </html>
  );
}
