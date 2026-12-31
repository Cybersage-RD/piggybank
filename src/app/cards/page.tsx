'use client';

import { CreditCard, Sparkles } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import { VirtualCardWidget } from '@/components/VirtualCardWidget';

export default function CardsPage() {
  const { virtualCards, toggleCardFreeze, toggleCardMcc, updateCardLimits } = useWalletPlatform();

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800">
          <Sparkles className="h-3 w-3" />
          Future-Ready Card Issuer Stub
        </div>
        <h1 className="mt-2 flex items-center gap-2 text-2xl font-bold tracking-tight">
          <CreditCard className="h-6 w-6 text-emerald-600" />
          Shared Virtual &amp; Physical Debit Cards
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Cards linked directly to shared wallets with instant Freeze/Unfreeze, velocity limits,
          and Merchant Category Code (MCC) rules.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {virtualCards.map((card) => (
          <VirtualCardWidget
            key={card.id}
            card={card}
            onToggleFreeze={toggleCardFreeze}
            onToggleMcc={toggleCardMcc}
            onUpdateLimits={updateCardLimits}
          />
        ))}
      </div>
    </div>
  );
}
