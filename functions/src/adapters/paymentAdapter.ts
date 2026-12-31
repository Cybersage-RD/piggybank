import type { CurrencyCode, PaymentRail } from '../domain/types';

export type ExternalRail = Exclude<PaymentRail, 'internal'>;

export interface PaymentRailInstruction {
  walletId: string;
  amountMinor: number;
  currency: CurrencyCode;
  idempotencyKey: string;
  providerToken?: string;
  destinationMask: string;
  metadata?: Record<string, string>;
}

export interface PaymentAdapterResponse {
  providerRef: string;
  status: 'settled' | 'pending' | 'failed';
  rail: ExternalRail;
  maskedTarget: string;
  intentUrl?: string; // e.g. UPI deep-link intent URI
  settledAt?: string;
  failureReason?: string;
}

export interface PaymentAdapter {
  readonly rail: ExternalRail;
  validateToken(token: string, metadata?: Record<string, string>): boolean;
  initiateDeposit(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse>;
  initiateWithdrawal(instruction: PaymentRailInstruction): Promise<PaymentAdapterResponse>;
}
