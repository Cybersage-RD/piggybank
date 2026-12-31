import crypto from 'node:crypto';

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_MAX_ATTEMPTS = 3;

export interface GeneratedOtpChallenge {
  code: string; // Never persist plaintext; send via SMS/email/mock channel only
  salt: string;
  codeHash: string;
  expiresAtIso: string;
  maxAttempts: number;
}

export interface StoredOtpRecord {
  codeHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  status: 'active' | 'verified' | 'expired' | 'locked';
  expiresAtIso: string;
}

export interface OtpVerificationResult {
  valid: boolean;
  reason?: 'INVALID_FORMAT' | 'ALREADY_USED' | 'LOCKED' | 'EXPIRED' | 'MISMATCH';
  nextStatus: 'active' | 'verified' | 'expired' | 'locked';
  nextAttempts: number;
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP using `crypto.randomInt`.
 */
export function generateSixDigitOtp(): string {
  const n = crypto.randomInt(0, 1_000_000);
  return n.toString().padStart(OTP_LENGTH, '0');
}

/**
 * Computes a salted SHA-256 hash of an OTP code.
 * An optional server pepper env var (`OTP_PEPPER_SECRET`) further protects against rainbow tables.
 */
export function hashOtpCode(code: string, salt: string, pepper = ''): string {
  return crypto.createHash('sha256').update(`${pepper}:${salt}:${code}`).digest('hex');
}

export function createOtpChallenge(
  nowMs = Date.now(),
  ttlMs = OTP_TTL_MS,
  pepper = process.env.OTP_PEPPER_SECRET ?? '',
): GeneratedOtpChallenge {
  const code = generateSixDigitOtp();
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtpCode(code, salt, pepper);
  return {
    code,
    salt,
    codeHash,
    expiresAtIso: new Date(nowMs + ttlMs).toISOString(),
    maxAttempts: OTP_MAX_ATTEMPTS,
  };
}

/**
 * Timing-safe OTP verification with expiry, max-attempt lockout, and single-use replay protection.
 */
export function verifyOtpAttempt(
  record: StoredOtpRecord,
  submittedCode: string,
  nowMs = Date.now(),
  pepper = process.env.OTP_PEPPER_SECRET ?? '',
): OtpVerificationResult {
  if (record.status === 'verified') {
    return {
      valid: false,
      reason: 'ALREADY_USED',
      nextStatus: 'verified',
      nextAttempts: record.attempts,
    };
  }

  if (record.status === 'locked' || record.attempts >= record.maxAttempts) {
    return {
      valid: false,
      reason: 'LOCKED',
      nextStatus: 'locked',
      nextAttempts: record.attempts,
    };
  }

  if (record.status === 'expired' || nowMs >= Date.parse(record.expiresAtIso)) {
    return {
      valid: false,
      reason: 'EXPIRED',
      nextStatus: 'expired',
      nextAttempts: record.attempts,
    };
  }

  const normalized = submittedCode.trim();
  if (!/^\d{6}$/.test(normalized)) {
    const nextAttempts = record.attempts + 1;
    return {
      valid: false,
      reason: 'INVALID_FORMAT',
      nextStatus: nextAttempts >= record.maxAttempts ? 'locked' : 'active',
      nextAttempts,
    };
  }

  const expectedBuf = Buffer.from(record.codeHash, 'hex');
  const actualBuf = Buffer.from(hashOtpCode(normalized, record.salt, pepper), 'hex');
  const isMatch =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    return {
      valid: false,
      reason: 'MISMATCH',
      nextStatus: nextAttempts >= record.maxAttempts ? 'locked' : 'active',
      nextAttempts,
    };
  }

  return {
    valid: true,
    nextStatus: 'verified',
    nextAttempts: record.attempts + 1,
  };
}
