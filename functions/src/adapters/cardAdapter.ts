import crypto from 'node:crypto';
import type {
  PaymentAdapter,
  PaymentAdapterResponse,
  PaymentRailInstruction,
} from './paymentAdapter';

/**
 * Tokenized Credit/Debit Card payment rail adapter (PCI-DSS friendly boundary).
 * Strictly refuses raw PAN-like strings and accepts only opaque vault tokens (`card_tok_*`).
 */
export class CardPaymentAdapter implements PaymentAdapter {
  readonly rail = 'card' as const;

  validateToken(token: string): boolean {
    const trimmed = token.trim();
    // Reject anything resembling a raw 13-19 digit PAN
    if (/^\d{13,19}$/.test(trimmed.replace(/[\s-]/g, ''))) {
      return false;
    }
    return /^card_tok_[a-zA-Z0-9_-]{8,64}$/.test(trimmed);
  }

  async initiateDeposit(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    if (instruction.providerToken && !this.validateToken(instruction.providerToken)) {
      return {
        providerRef: '',
        status: 'failed',
        rail: this.rail,
        maskedTarget: instruction.destinationMask,
        failureReason: 'Invalid card token format. Raw card numbers are not permitted.',
      };
    }

    const providerRef = `CRD-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      providerRef,
      status: 'settled',
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      settledAt: new Date().toISOString(),
    };
  }

  async initiateWithdrawal(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    // Card payouts (OCT / Visa Direct / refund) mocked as instant sandbox settlement.
    const providerRef = `CRD-OUT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      providerRef,
      status: 'settled',
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      settledAt: new Date().toISOString(),
    };
  }
}
