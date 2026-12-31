import crypto from 'node:crypto';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { logger } from './config/logger';
import { createWallet, inviteMember } from './services/walletService';
import { executeDeposit } from './services/transactionService';
import {
  createApprovalRequest,
  submitApprovalDecision,
  verifyApprovalOtpAndExecute,
} from './services/approvalService';
import { issueVirtualCardStub, updateVirtualCardControls } from './services/cardService';

function requireAuth(request: { auth?: { uid: string; token?: Record<string, unknown> } }) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  return {
    uid: request.auth.uid,
    email: String(request.auth.token?.email ?? ''),
    name: String(request.auth.token?.name ?? 'Wallet Member'),
  };
}

const createWalletSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().max(180).optional(),
  groupKind: z.enum(['personal', 'couple', 'family', 'group']),
  currency: z.enum(['INR', 'USD']).default('INR'),
  withdrawalLimitMinor: z.number().int().positive().max(10_000_000_00),
  approvalMode: z.enum(['unanimous', 'quorum']).optional(),
  requiredApprovals: z.number().int().min(1).max(20).optional(),
  savingsGoal: z
    .object({
      title: z.string().min(2).max(80),
      targetMinor: z.number().int().positive(),
      deadline: z.string().optional(),
    })
    .nullable()
    .optional(),
});

export const createWalletFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = createWalletSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid wallet payload.', parsed.error.flatten());
  }
  return createWallet(actor.uid, actor.name, actor.email, parsed.data);
});

const inviteMemberSchema = z.object({
  walletId: z.string().min(1),
  inviteeUserId: z.string().min(1),
  inviteeDisplayName: z.string().min(1).max(80),
  inviteeEmail: z.string().email(),
  role: z.enum(['co_owner', 'guardian', 'dependent']),
});

export const inviteMemberFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = inviteMemberSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid invite payload.', parsed.error.flatten());
  }
  return inviteMember(actor.uid, parsed.data);
});

const depositSchema = z.object({
  walletId: z.string().min(1),
  amountMinor: z.number().int().positive().max(10_000_000_00),
  paymentRail: z.enum(['upi', 'bank', 'card']),
  destinationMask: z.string().min(2).max(80),
  providerToken: z.string().max(120).optional(),
  description: z.string().max(140).optional(),
  idempotencyKey: z.string().max(100).optional(),
  metadata: z.record(z.string()).optional(),
});

export const depositFundsFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = depositSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid deposit payload.', parsed.error.flatten());
  }
  return executeDeposit(actor.uid, parsed.data);
});

const createApprovalSchema = z.object({
  walletId: z.string().min(1),
  actionType: z.enum(['withdrawal', 'limit_change', 'remove_member', 'update_bank_account']),
  reason: z.string().min(3).max(200),
  payload: z.record(z.unknown()),
});

export const requestSensitiveActionFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = createApprovalSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid approval request.', parsed.error.flatten());
  }
  return createApprovalRequest(actor.uid, parsed.data);
});

const decideApprovalSchema = z.object({
  approvalRequestId: z.string().min(1),
  decision: z.enum(['approved', 'rejected']),
  otpChannel: z.enum(['totp_mock', 'sms_mock']).optional(),
});

export const decideApprovalFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = decideApprovalSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid decision payload.', parsed.error.flatten());
  }
  return submitApprovalDecision(actor.uid, parsed.data);
});

const verifyOtpSchema = z.object({
  approvalRequestId: z.string().min(1),
  otpChallengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits.'),
});

export const verifyApprovalOtpFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = verifyOtpSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid OTP payload.', parsed.error.flatten());
  }
  return verifyApprovalOtpAndExecute(actor.uid, parsed.data);
});

const issueCardSchema = z.object({
  walletId: z.string().min(1),
  cardholderLabel: z.string().min(2).max(60),
  formFactor: z.enum(['virtual', 'physical']),
  network: z.enum(['VISA', 'MASTERCARD', 'RUPAY']),
});

export const issueVirtualCardFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = issueCardSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid card payload.', parsed.error.flatten());
  }
  return issueVirtualCardStub(actor.uid, parsed.data);
});

const updateCardSchema = z.object({
  cardId: z.string().min(1),
  status: z.enum(['active', 'frozen']).optional(),
  limits: z
    .object({
      perTxMinor: z.number().int().positive(),
      dailyMinor: z.number().int().positive(),
      monthlyMinor: z.number().int().positive(),
    })
    .optional(),
  mccControls: z
    .object({
      groceries: z.boolean().optional(),
      dining: z.boolean().optional(),
      education: z.boolean().optional(),
      travel: z.boolean().optional(),
      fuel: z.boolean().optional(),
      gaming: z.boolean().optional(),
      online: z.boolean().optional(),
      international: z.boolean().optional(),
    })
    .optional(),
});

export const updateVirtualCardFn = onCall(async (request) => {
  const actor = requireAuth(request);
  const parsed = updateCardSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid card control payload.', parsed.error.flatten());
  }
  return updateVirtualCardControls(actor.uid, parsed.data);
});

/**
 * Mock Payment Rail Webhook endpoint with HMAC-SHA256 signature verification.
 * Ready to connect to UPI/NPCI, Razorpay, Stripe, or ACH settlement webhooks.
 */
export const paymentWebhook = onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secret = process.env.PAYMENT_WEBHOOK_SIGNING_SECRET;
  const signature = req.header('x-piggybank-signature') ?? '';

  if (secret) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      logger.warn('webhook.invalid_signature', { path: req.path });
      res.status(401).json({ error: 'Invalid webhook signature' });
      return;
    }
  }

  logger.info('webhook.payment_received', {
    eventType: String(req.body?.eventType ?? 'unknown'),
    rail: String(req.body?.rail ?? 'unknown'),
    providerRef: String(req.body?.providerRef ?? ''),
  });

  res.status(200).json({ received: true });
});
