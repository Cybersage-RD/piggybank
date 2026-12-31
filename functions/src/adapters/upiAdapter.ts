import crypto from 'node:crypto';
import type {
  PaymentAdapter,
  PaymentAdapterResponse,
  PaymentRailInstruction,
} from './paymentAdapter';

const VPA_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

/**
 * Mock/Sandbox UPI Collect & Intent adapter.
 * Swap implementation with NPCI/PSP SDK (Razorpay, Cashfree, PhonePe) in production.
 */
export class UpiPaymentAdapter implements PaymentAdapter {
  readonly rail = 'upi' as const;

  validateToken(vpa: string): boolean {
    return VPA_REGEX.test(vpa.trim());
  }

  async initiateDeposit(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    const flowType = instruction.metadata?.flowType ?? 'intent';
    const providerRef = `UPI-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const major = (instruction.amountMinor / 100).toFixed(2);
    const intentUrl =
      flowType === 'intent'
        ? `upi://pay?pa=piggybank.escrow@icici&pn=PiggyBank&am=${major}&cu=${instruction.currency}&tr=${providerRef}`
        : undefined;

    return {
      providerRef,
      status: 'settled', // Mock instant settlement for MVP sandbox
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      intentUrl,
      settledAt: new Date().toISOString(),
    };
  }

  async initiateWithdrawal(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse> {
    const providerRef = `UPI-OUT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      providerRef,
      status: 'settled',
      rail: this.rail,
      maskedTarget: instruction.destinationMask,
      settledAt: new Date().toISOString(),
    };
  }
}
