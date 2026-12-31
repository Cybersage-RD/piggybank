import type { ExternalRail, PaymentAdapter } from './paymentAdapter';
import { UpiPaymentAdapter } from './upiAdapter';
import { BankPaymentAdapter } from './bankAdapter';
import { CardPaymentAdapter } from './cardAdapter';

const adapters: Record<ExternalRail, PaymentAdapter> = {
  upi: new UpiPaymentAdapter(),
  bank: new BankPaymentAdapter(),
  card: new CardPaymentAdapter(),
};

export function getPaymentAdapter(rail: ExternalRail): PaymentAdapter {
  const adapter = adapters[rail];
  if (!adapter) {
    throw new Error(`Unsupported payment rail: ${rail}`);
  }
  return adapter;
}

export { UpiPaymentAdapter, BankPaymentAdapter, CardPaymentAdapter };
export type { ExternalRail, PaymentAdapter, PaymentAdapterResponse, PaymentRailInstruction } from './paymentAdapter';
