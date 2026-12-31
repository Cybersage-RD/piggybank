import { describe, expect, it } from 'vitest';
import {
  buildDoubleEntry,
  computeWalletBalanceDelta,
  validateLedgerBalance,
} from '../domain/ledger';

describe('Double-Entry Ledger Math', () => {
  it('builds balanced deposit entries with positive wallet liability delta', () => {
    const entries = buildDoubleEntry({
      walletId: 'wal_couple',
      type: 'deposit',
      amountMinor: 500_000,
      paymentRail: 'upi',
    });

    const validation = validateLedgerBalance(entries);
    expect(validation.balanced).toBe(true);
    expect(validation.debitTotalMinor).toBe(500_000);
    expect(validation.creditTotalMinor).toBe(500_000);
    expect(computeWalletBalanceDelta(entries, 'wal_couple')).toBe(500_000);
  });

  it('builds balanced deposit entries with platform fee', () => {
    const entries = buildDoubleEntry({
      walletId: 'wal_couple',
      type: 'deposit',
      amountMinor: 100_000,
      paymentRail: 'card',
      feeMinor: 1_500,
    });

    expect(entries).toHaveLength(3);
    expect(validateLedgerBalance(entries).balanced).toBe(true);
    expect(computeWalletBalanceDelta(entries, 'wal_couple')).toBe(98_500);
  });

  it('builds balanced withdrawal entries with negative wallet liability delta', () => {
    const entries = buildDoubleEntry({
      walletId: 'wal_family',
      type: 'withdrawal',
      amountMinor: 350_000,
      paymentRail: 'bank',
      feeMinor: 500,
    });

    const validation = validateLedgerBalance(entries);
    expect(validation.balanced).toBe(true);
    expect(validation.debitTotalMinor).toBe(350_500);
    expect(validation.creditTotalMinor).toBe(350_500);
    expect(computeWalletBalanceDelta(entries, 'wal_family')).toBe(-350_500);
  });

  it('rejects floating-point or non-positive amounts', () => {
    expect(() =>
      buildDoubleEntry({
        walletId: 'wal_couple',
        type: 'deposit',
        amountMinor: 100.5,
        paymentRail: 'upi',
      }),
    ).toThrow();

    expect(() =>
      buildDoubleEntry({
        walletId: 'wal_couple',
        type: 'withdrawal',
        amountMinor: 0,
        paymentRail: 'bank',
      }),
    ).toThrow();
  });

  it('detects unbalanced ledger arrays', () => {
    const check = validateLedgerBalance([
      { accountId: 'clearing:upi', accountType: 'clearing', direction: 'debit', amountMinor: 1000 },
      { accountId: 'wallet:w1', accountType: 'liability', direction: 'credit', amountMinor: 900 },
    ]);
    expect(check.balanced).toBe(false);
    expect(check.differenceMinor).toBe(100);
  });
});
