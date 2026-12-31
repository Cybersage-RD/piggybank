import type { CurrencyCode } from './types';

/**
 * Ensures an amount is a strictly positive safe integer in minor units (paise/cents).
 * Floating-point arithmetic is intentionally banned from all ledger/balance paths.
 */
export function assertPositiveMinor(amountMinor: number, label = 'amountMinor'): number {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new Error(`${label} must be a positive safe integer in minor units.`);
  }
  return amountMinor;
}

export function assertNonNegativeMinor(amountMinor: number, label = 'amountMinor'): number {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new Error(`${label} must be a non-negative safe integer in minor units.`);
  }
  return amountMinor;
}

export function formatMinor(amountMinor: number, currency: CurrencyCode): string {
  const major = amountMinor / 100;
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(major);
}
