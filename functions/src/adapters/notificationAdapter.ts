import { db } from '../config/firebase';
import { logger } from '../config/logger';

export interface NotificationPayload {
  userId: string;
  walletId: string;
  approvalRequestId?: string;
  type:
    | 'approval_requested'
    | 'approval_granted'
    | 'approval_rejected'
    | 'otp_sent'
    | 'action_executed'
    | 'member_invited';
  title: string;
  body: string;
}

/**
 * Dispatches an in-app notification plus structured mock Push/Email/SMS hooks.
 * Never logs raw OTP codes or sensitive PII.
 */
export async function dispatchNotification(payload: NotificationPayload): Promise<string> {
  const ref = db.collection('notifications').doc();
  const doc = {
    id: ref.id,
    ...payload,
    read: false,
    createdAt: new Date().toISOString(),
  };

  await ref.set(doc);

  // Mock external channels (swap with FCM, SendGrid/SES, Twilio/MSG91 in production)
  logger.info('notification.dispatched', {
    notificationId: ref.id,
    userId: payload.userId,
    walletId: payload.walletId,
    type: payload.type,
    channels: ['in_app', 'push_mock', 'email_mock'],
  });

  return ref.id;
}

export async function dispatchOtpChannel(params: {
  userId: string;
  walletId: string;
  approvalRequestId: string;
  channel: 'totp_mock' | 'sms_mock';
  challengeId: string;
  expiresAtIso: string;
}): Promise<void> {
  // Intentionally omit raw OTP code from logs and persistent notification body.
  logger.info('otp.dispatched', {
    userId: params.userId,
    walletId: params.walletId,
    approvalRequestId: params.approvalRequestId,
    challengeId: params.challengeId,
    channel: params.channel,
    expiresAtIso: params.expiresAtIso,
  });

  await dispatchNotification({
    userId: params.userId,
    walletId: params.walletId,
    approvalRequestId: params.approvalRequestId,
    type: 'otp_sent',
    title: '6-digit verification code sent',
    body: `Enter your time-sensitive ${params.channel === 'totp_mock' ? 'authenticator' : 'SMS'} OTP to authorize this sensitive wallet action.`,
  });
}
