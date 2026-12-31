import * as functionsLogger from 'firebase-functions/logger';

const REDACTED_KEYS = new Set([
  'otp',
  'code',
  'otpcode',
  'codehash',
  'salt',
  'password',
  'pin',
  'cvv',
  'pan',
  'cardnumber',
  'accountnumber',
  'routingnumber',
  'secret',
  'token',
  'providertoken',
  'authorization',
  'cookie',
  'phone',
  'phonenumber',
  'email',
]);

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    // Mask accidental 6-digit OTPs or long card-like numbers in raw strings only if explicitly tagged;
    // keep normal identifiers intact while redacting email-like strings.
    if (value.includes('@') && value.includes('.')) {
      const [local, domain] = value.split('@');
      const prefix = local.slice(0, 1);
      return `${prefix}***@${domain}`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactValue(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function emit(level: LogLevel, event: string, context: Record<string, unknown> = {}): void {
  const payload = {
    service: 'piggybank-functions',
    event,
    timestamp: new Date().toISOString(),
    ...(redactValue(context) as Record<string, unknown>),
  };

  switch (level) {
    case 'error':
      functionsLogger.error(event, payload);
      break;
    case 'warn':
      functionsLogger.warn(event, payload);
      break;
    case 'debug':
      functionsLogger.debug(event, payload);
      break;
    default:
      functionsLogger.info(event, payload);
  }
}

export const logger = {
  info: (event: string, context?: Record<string, unknown>) => emit('info', event, context),
  warn: (event: string, context?: Record<string, unknown>) => emit('warn', event, context),
  error: (event: string, context?: Record<string, unknown>) => emit('error', event, context),
  debug: (event: string, context?: Record<string, unknown>) => emit('debug', event, context),
};
