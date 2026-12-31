import crypto from 'node:crypto';
import type {
  PaymentAdapter,
  PaymentAdapterResponse,
  PaymentRailInstruction,
} from './paymentAdapter';

export type BankTransferScheme = 'IMPS' | 'NEFT' | 'ACH';

/**
 * Modular Bank Account rail adapter abstracting IMPS, NEFT, and ACH transfers.
 * Only accepts opaque bank tokens; raw account numbers are never stored or logged.
 */
export class BankPaymentAdapter implements PaymentAdapter {
  readonly rail = 'bank' as const;

  validateToken(token: string, metadata?: Record<string, string>): boolean {
    const scheme = (metadata?.scheme ?? 'IMPS').toUpperCase();
    const validScheme = scheme === 'IMPS' || scheme === 'NEFT' || scheme === 'ACH';
    return validScheme && /^bnk_tok_[a-zA-Z0-9_-]{8,64}$/.test(token.trim());
  }

  async initiateDeposit(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    const scheme = (instruction.metadata?.scheme ?? 'IMPS').toUpperCase() as BankTransferScheme;
    const providerRef = `${scheme}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      providerRef,
      status: 'settled',
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      settledAt: new Date().toISOString(),
    };
  }

  async initiateWithdrawal(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    const scheme = (instruction.metadata?.scheme ?? 'IMPS').toUpperCase() as BankTransferScheme;
    const providerRef = `${scheme}-OUT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      providerRef,
      status: scheme === 'NEFT' ? 'pending' : 'settled',
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      settledAt: scheme === 'NEFT' ? undefined : new Date().toISOString(),
    };
  }
}
