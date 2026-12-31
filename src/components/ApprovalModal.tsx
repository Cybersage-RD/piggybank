'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, ShieldAlert, ShieldCheck, Timer, X, XCircle } from 'lucide-react';
import { useWalletPlatform } from '@/context/WalletPlatformContext';
import {
  actionTypeLabel,
  formatMoney,
  formatShortDate,
  type ApprovalRequest,
  type CurrencyCode,
} from '@/lib/domain';
import { approvalStatusBadge, StatusBadge } from './StatusBadge';

export function ApprovalModal({
  request,
  onClose,
}: {
  request: ApprovalRequest | null;
  onClose: () => void;
}) {
  const { currentUser, availableUsers, approveAndVerifyOtp } = useWalletPlatform();
  const [step, setStep] = useState<'review' | 'otp'>('review');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [mockOtp, setMockOtp] = useState<string>('482910');
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!request) return;
    setStep('review');
    setDigits(['', '', '', '', '', '']);
    setError(null);
    setSecondsLeft(300);
    setMockOtp(String(Math.floor(100000 + Math.random() * 900000)));
  }, [request]);

  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const t = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [step, secondsLeft]);

  if (!request) return null;

  const badge = approvalStatusBadge(request.status);
  const canUserApprove = request.requiredApproverIds.includes(currentUser.uid);
  const myVote = request.approvals[currentUser.uid];
  const alreadyVerifiedByMe = myVote?.decision === 'approved' && Boolean(myVote.otpVerifiedAt);
  const verifiedCount = Object.values(request.approvals).filter(
    (v) => v.decision === 'approved' && Boolean(v.otpVerifiedAt),
  ).length;
  const amountMinor = Number(request.payload.amountMinor ?? 0);
  const newLimitMinor = Number(request.payload.newWithdrawalLimitMinor ?? 0);
  const currency = (request.payload.currency as CurrencyCode) ?? 'INR';

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setError(null);
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleStartOtp = () => {
    approveAndVerifyOtp({
      approvalRequestId: request.id,
      decision: 'approved',
      otpVerified: false,
    });
    setStep('otp');
    setSecondsLeft(300);
    window.setTimeout(() => inputRefs.current[0]?.focus(), 80);
  };

  const handleVerifyOtp = () => {
    const entered = digits.join('');
    if (entered.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    if (entered !== mockOtp) {
      setError('Invalid OTP code. Check the sandbox code displayed above.');
      return;
    }
    if (secondsLeft <= 0) {
      setError('OTP expired. Request a new code.');
      return;
    }
    approveAndVerifyOtp({
      approvalRequestId: request.id,
      decision: 'approved',
      otpVerified: true,
    });
    onClose();
  };

  const handleReject = () => {
    approveAndVerifyOtp({
      approvalRequestId: request.id,
      decision: 'rejected',
    });
    onClose();
  };

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={badge.tone} dot={badge.dot}>
                {badge.label}
              </StatusBadge>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {actionTypeLabel(request.actionType)}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-semibold">{request.walletName}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Requested by {request.requestedByName} • {formatShortDate(request.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Action Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            {request.actionType === 'withdrawal' && (
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Withdrawal Amount
                </span>
                <span className="font-mono text-2xl font-semibold">
                  {formatMoney(amountMinor, currency)}
                </span>
              </div>
            )}
            {request.actionType === 'limit_change' && (
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  New Withdrawal Cap
                </span>
                <span className="font-mono text-xl font-semibold">
                  {formatMoney(newLimitMinor, currency)}
                </span>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">{request.reason}</p>
            {Boolean(request.payload.destinationMask) && (
              <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Destination: {String(request.payload.destinationMask)}
              </p>
            )}
          </div>

          {/* Approver Quorum Progress */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Multi-Party Quorum ({verifiedCount}/{request.requiredApprovals} OTP verified)
              </span>
              <span className="text-slate-500 dark:text-slate-400">6-digit OTP required</span>
            </div>
            <div className="space-y-2">
              {request.requiredApproverIds.map((uid) => {
                const user = availableUsers.find((u) => u.uid === uid);
                const vote = request.approvals[uid];
                const isVerified = vote?.decision === 'approved' && Boolean(vote.otpVerifiedAt);
                const isRejected = vote?.decision === 'rejected';
                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    <span className="font-medium">
                      {user?.displayName ?? uid}{' '}
                      {uid === currentUser.uid && (
                        <span className="text-slate-400">(You)</span>
                      )}
                    </span>
                    {isVerified ? (
                      <StatusBadge tone="emerald">
                        <CheckCircle2 className="h-3 w-3" /> OTP Verified
                      </StatusBadge>
                    ) : isRejected ? (
                      <StatusBadge tone="rose">
                        <XCircle className="h-3 w-3" /> Rejected
                      </StatusBadge>
                    ) : vote?.decision === 'approved' ? (
                      <StatusBadge tone="indigo">Awaiting OTP</StatusBadge>
                    ) : (
                      <StatusBadge tone="amber">Pending Vote</StatusBadge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* OTP Verification Step */}
          {step === 'otp' && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  <KeyRound className="h-4 w-4" />
                  Enter 6-Digit OTP
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-indigo-700 dark:text-indigo-300">
                  <Timer className="h-3.5 w-3.5" />
                  {minutes}:{secs}
                </span>
              </div>

              <p className="mt-1.5 text-[11px] text-indigo-700/90 dark:text-indigo-300">
                Mock SMS/TOTP sandbox code:{' '}
                <button
                  type="button"
                  onClick={() => setDigits(mockOtp.split(''))}
                  className="rounded bg-indigo-600 px-1.5 py-0.5 font-mono font-semibold text-white hover:bg-indigo-700"
                >
                  {mockOtp}
                </button>{' '}
                (click to autofill)
              </p>

              <div className="mt-3 grid grid-cols-6 gap-2">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    className="h-12 w-full rounded-xl border border-indigo-300 bg-white text-center font-mono text-lg font-semibold focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-indigo-700 dark:bg-slate-900"
                    aria-label={`OTP digit ${i + 1}`}
                  />
                ))}
              </div>

              {error && (
                <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {error}
                </p>
              )}
            </div>
          )}

          {!canUserApprove && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Your current persona (<strong>{currentUser.displayName}</strong>) is a Dependent
              and cannot approve sensitive actions. Switch persona in the sidebar to approve as a
              Co-Owner or Guardian.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>

          {canUserApprove &&
            !alreadyVerifiedByMe &&
            (request.status === 'pending_approval' || request.status === 'otp_pending') && (
              <>
                {step === 'review' && (
                  <>
                    <button
                      type="button"
                      onClick={handleReject}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={handleStartOtp}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Approve &amp; Send OTP
                    </button>
                  </>
                )}
                {step === 'otp' && (
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify OTP &amp; Authorize
                  </button>
                )}
              </>
            )}
        </div>
      </div>
    </div>
  );
}
