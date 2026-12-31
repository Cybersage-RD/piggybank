import { describe, expect, it } from 'vitest';
import { getPaymentAdapter } from '../adapters';

describe('Modular Payment Rail Adapters', () => {
  it('validates UPI VPAs and returns an intent deep-link on deposit', async () => {
    const upi = getPaymentAdapter('upi');
    expect(upi.validateToken('aarav@okhdfcbank')).toBe(true);
    expect(upi.validateToken('not-a-vpa')).toBe(false);

    const res = await upi.initiateDeposit({
      walletId: 'wal_couple',
      amountMinor: 250_000,
      currency: 'INR',
      idempotencyKey: 'idem_upi_1',
      destinationMask: 'aarav@okhdfcbank',
      metadata: { flowType: 'intent' },
    });
    expect(res.status).toBe('settled');
    expect(res.intentUrl).toContain('upi://pay?');
  });

  it('validates tokenized bank accounts across IMPS/NEFT/ACH', async () => {
    const bank = getPaymentAdapter('bank');
    expect(bank.validateToken('bnk_tok_hdfc4821_abc', { scheme: 'IMPS' })).toBe(true);
    expect(bank.validateToken('bnk_tok_hdfc4821_abc', { scheme: 'WIRE_UNSUPPORTED' })).toBe(false);
    expect(bank.validateToken('123456789012', { scheme: 'ACH' })).toBe(false);
  });

  it('rejects raw card PANs and accepts opaque tokens only', async () => {
    const card = getPaymentAdapter('card');
    expect(card.validateToken('4111111111111111')).toBe(false);
    expect(card.validateToken('4111 1111 1111 1111')).toBe(false);
    expect(card.validateToken('card_tok_visa9042_vault')).toBe(true);

    const bad = await card.initiateDeposit({
      walletId: 'wal_couple',
      amountMinor: 100_000,
      currency: 'INR',
      idempotencyKey: 'idem_card_bad',
      providerToken: '4111111111111111',
      destinationMask: 'Visa •••• 1111',
    });
    expect(bad.status).toBe('failed');
  });
});
