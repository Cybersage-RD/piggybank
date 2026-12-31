import type { LedgerEntry, PaymentRail, TransactionType } from './types';
import { assertPositiveMinor } from './money';

export interface DoubleEntryInput {
  walletId: string;
  type: TransactionType;
  amountMinor: number;
  paymentRail: PaymentRail;
  feeMinor?: number;
}

export interface LedgerValidationResult {
  balanced: boolean;
  debitTotalMinor: number;
  creditTotalMinor: number;
  differenceMinor: number;
}

/**
 * Builds balanced double-entry accounting postings for a wallet event.
 *
 * Accounting convention (from the platform ledger perspective):
 * - External rail clearing accounts (`clearing:<rail>`): asset/settlement bridge
 * - Wallet liability accounts (`wallet:<walletId>`): funds owed to the wallet holders
 * - Fee account (`fee:platform`): optional transaction fee revenue
 *
 * Invariant: sum(debits) === sum(credits) ALWAYS.
 */
export function buildDoubleEntry(input: DoubleEntryInput): LedgerEntry[] {
  const amount = assertPositiveMinor(input.amountMinor, 'amountMinor');
  const fee = input.feeMinor ?? 0;
  if (!Number.isSafeInteger(fee) || fee < 0) {
    throw new Error('feeMinor must be a non-negative safe integer.');
  }
  if (fee >= amount && input.type === 'deposit') {
    throw new Error('feeMinor cannot meet or exceed deposit amount.');
  }

  const walletAccount = `wallet:${input.walletId}`;
  const clearingAccount = `clearing:${input.paymentRail}`;

  const entries: LedgerEntry[] = [];

  switch (input.type) {
    case 'deposit':
    case 'transfer_in': {
      entries.push({
        accountId: clearingAccount,
        accountType: 'clearing',
        direction: 'debit',
        amountMinor: amount,
      });
      entries.push({
        accountId: walletAccount,
        accountType: 'liability',
        direction: 'credit',
        amountMinor: amount - fee,
      });
      if (fee > 0) {
        entries.push({
          accountId: 'fee:platform',
          accountType: 'fee',
          direction: 'credit',
          amountMinor: fee,
        });
      }
      break;
    }

    case 'withdrawal':
    case 'transfer_out': {
      entries.push({
        accountId: walletAccount,
        accountType: 'liability',
        direction: 'debit',
        amountMinor: amount + fee,
      });
      entries.push({
        accountId: clearingAccount,
        accountType: 'clearing',
        direction: 'credit',
        amountMinor: amount,
      });
      if (fee > 0) {
        entries.push({
          accountId: 'fee:platform',
          accountType: 'fee',
          direction: 'credit',
          amountMinor: fee,
        });
      }
      break;
    }

    case 'reversal': {
      entries.push({
        accountId: clearingAccount,
        accountType: 'clearing',
        direction: 'debit',
        amountMinor: amount,
      });
      entries.push({
        accountId: walletAccount,
        accountType: 'liability',
        direction: 'credit',
        amountMinor: amount,
      });
      break;
    }

    case 'fee': {
      entries.push({
        accountId: walletAccount,
        accountType: 'liability',
        direction: 'debit',
        amountMinor: amount,
      });
      entries.push({
        accountId: 'fee:platform',
        accountType: 'fee',
        direction: 'credit',
        amountMinor: amount,
      });
      break;
    }
  }

  const validation = validateLedgerBalance(entries);
  if (!validation.balanced) {
    throw new Error(
      `Double-entry invariant violated: debits=${validation.debitTotalMinor}, credits=${validation.creditTotalMinor}`,
    );
  }

  return entries;
}

/**
 * Verifies that ledger entries strictly balance (sum of debits equals sum of credits)
 * and every entry carries a positive integer amount.
 */
export function validateLedgerBalance(entries: LedgerEntry[]): LedgerValidationResult {
  if (entries.length < 2) {
    return { balanced: false, debitTotalMinor: 0, creditTotalMinor: 0, differenceMinor: 0 };
  }

  let debitTotalMinor = 0;
  let creditTotalMinor = 0;

  for (const entry of entries) {
    assertPositiveMinor(entry.amountMinor, 'entry.amountMinor');
    if (entry.direction === 'debit') {
      debitTotalMinor += entry.amountMinor;
    } else {
      creditTotalMinor += entry.amountMinor;
    }
  }

  const differenceMinor = debitTotalMinor - creditTotalMinor;
  return {
    balanced: differenceMinor === 0,
    debitTotalMinor,
    creditTotalMinor,
    differenceMinor,
  };
}

/**
 * Computes the net wallet liability delta in minor units from a set of ledger entries.
 * Positive = balance increase; negative = balance decrease.
 */
export function computeWalletBalanceDelta(entries: LedgerEntry[], walletId: string): number {
  const walletAccount = `wallet:${walletId}`;
  return entries.reduce((delta, entry) => {
    if (entry.accountId !== walletAccount) return delta;
    return entry.direction === 'credit' ? delta + entry.amountMinor : delta - entry.amountMinor;
  }, 0);
}
