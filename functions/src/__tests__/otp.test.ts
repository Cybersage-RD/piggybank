import { describe, expect, it } from 'vitest';
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  createOtpChallenge,
  generateSixDigitOtp,
  verifyOtpAttempt,
} from '../domain/otp';

describe('OTP Engine', () => {
  it('generates a strictly 6-digit numeric OTP', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateSixDigitOtp();
      expect(code).toMatch(/^\d{6}$/);
      expect(code.length).toBe(OTP_LENGTH);
    }
  });

  it('verifies a valid OTP exactly once and blocks replay', () => {
    const now = Date.parse('2027-01-01T12:00:00.000Z');
    const challenge = createOtpChallenge(now, 300_000, 'test-pepper');

    const ok = verifyOtpAttempt(
      {
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts: 0,
        maxAttempts: challenge.maxAttempts,
        status: 'active',
        expiresAtIso: challenge.expiresAtIso,
      },
      challenge.code,
      now + 10_000,
      'test-pepper',
    );
    expect(ok.valid).toBe(true);
    expect(ok.nextStatus).toBe('verified');

    // Replay attempt must fail
    const replay = verifyOtpAttempt(
      {
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts: ok.nextAttempts,
        maxAttempts: challenge.maxAttempts,
        status: ok.nextStatus,
        expiresAtIso: challenge.expiresAtIso,
      },
      challenge.code,
      now + 11_000,
      'test-pepper',
    );
    expect(replay.valid).toBe(false);
    expect(replay.reason).toBe('ALREADY_USED');
  });

  it('rejects expired OTP challenges', () => {
    const now = Date.parse('2027-01-01T12:00:00.000Z');
    const challenge = createOtpChallenge(now, 60_000, 'test-pepper');

    const res = verifyOtpAttempt(
      {
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts: 0,
        maxAttempts: challenge.maxAttempts,
        status: 'active',
        expiresAtIso: challenge.expiresAtIso,
      },
      challenge.code,
      now + 60_001,
      'test-pepper',
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('EXPIRED');
    expect(res.nextStatus).toBe('expired');
  });

  it('locks challenge after max wrong attempts', () => {
    const now = Date.parse('2027-01-01T12:00:00.000Z');
    const challenge = createOtpChallenge(now, 300_000, 'test-pepper');
    const wrong = challenge.code === '000000' ? '111111' : '000000';

    let attempts = 0;
    let status: 'active' | 'verified' | 'expired' | 'locked' = 'active';

    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
      const res = verifyOtpAttempt(
        {
          codeHash: challenge.codeHash,
          salt: challenge.salt,
          attempts,
          maxAttempts: OTP_MAX_ATTEMPTS,
          status,
          expiresAtIso: challenge.expiresAtIso,
        },
        wrong,
        now + 5_000,
        'test-pepper',
      );
      expect(res.valid).toBe(false);
      attempts = res.nextAttempts;
      status = res.nextStatus;
    }

    expect(status).toBe('locked');
    expect(attempts).toBe(OTP_MAX_ATTEMPTS);

    // Even the correct code must be rejected once locked
    const afterLock = verifyOtpAttempt(
      {
        codeHash: challenge.codeHash,
        salt: challenge.salt,
        attempts,
        maxAttempts: OTP_MAX_ATTEMPTS,
        status,
        expiresAtIso: challenge.expiresAtIso,
      },
      challenge.code,
      now + 6_000,
      'test-pepper',
    );
    expect(afterLock.valid).toBe(false);
    expect(afterLock.reason).toBe('LOCKED');
  });
});
