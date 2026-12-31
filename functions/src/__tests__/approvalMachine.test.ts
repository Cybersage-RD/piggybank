import { describe, expect, it } from 'vitest';
import {
  ApprovalStateError,
  evaluateApprovalState,
  markExecuted,
  recordApproverDecision,
  recordApproverOtpVerification,
  type ApprovalStateSnapshot,
} from '../domain/approvalMachine';

const NOW = '2027-01-01T10:00:00.000Z';
const LATER = '2027-01-01T10:02:00.000Z';
const EXPIRES = '2027-01-02T10:00:00.000Z';

function baseCoupleState(): ApprovalStateSnapshot {
  return {
    status: 'pending_approval',
    requiredApproverIds: ['user_aarav', 'user_meera'],
    requiredApprovals: 2,
    approvals: {},
    expiresAtIso: EXPIRES,
  };
}

describe('Approval State Machine', () => {
  it('requires unanimous 2-of-2 approvals AND OTP verification from both co-owners', () => {
    // 1. First co-owner approves -> otp_pending (cannot execute)
    const s1 = recordApproverDecision(baseCoupleState(), 'user_aarav', 'co_owner', 'approved', NOW);
    expect(s1.nextStatus).toBe('otp_pending');
    expect(s1.canExecute).toBe(false);

    // 2. First co-owner verifies OTP -> still otp_pending (needs second approver)
    const s2 = recordApproverOtpVerification(
      { ...baseCoupleState(), status: s1.nextStatus, approvals: s1.approvals },
      'user_aarav',
      'chal_1',
      LATER,
    );
    expect(s2.nextStatus).toBe('otp_pending');
    expect(s2.otpVerifiedCount).toBe(1);
    expect(s2.canExecute).toBe(false);

    // 3. Second co-owner approves without OTP yet -> still cannot execute
    const s3 = recordApproverDecision(
      { ...baseCoupleState(), status: s2.nextStatus, approvals: s2.approvals },
      'user_meera',
      'co_owner', 'approved',
      LATER,
    );
    expect(s3.nextStatus).toBe('otp_pending');
    expect(s3.approvedCount).toBe(2);
    expect(s3.otpVerifiedCount).toBe(1);
    expect(s3.canExecute).toBe(false);

    // 4. Second co-owner verifies OTP -> approved & ready to execute
    const s4 = recordApproverOtpVerification(
      { ...baseCoupleState(), status: s3.nextStatus, approvals: s3.approvals },
      'user_meera',
      'chal_2',
      '2027-01-01T10:03:00.000Z',
    );
    expect(s4.nextStatus).toBe('approved');
    expect(s4.canExecute).toBe(true);

    // 5. Execution transitions cleanly to executed
    const s5 = markExecuted(
      { ...baseCoupleState(), status: s4.nextStatus, approvals: s4.approvals },
      Date.parse('2027-01-01T10:03:05.000Z'),
    );
    expect(s5.nextStatus).toBe('executed');
  });

  it('rejects any approval attempt from a dependent role', () => {
    expect(() =>
      recordApproverDecision(baseCoupleState(), 'user_kabir', 'dependent', 'approved', NOW),
    ).toThrow(ApprovalStateError);
  });

  it('immediately transitions to rejected if any co-owner rejects', () => {
    const s1 = recordApproverDecision(baseCoupleState(), 'user_aarav', 'co_owner', 'approved', NOW);
    const s2 = recordApproverDecision(
      { ...baseCoupleState(), status: s1.nextStatus, approvals: s1.approvals },
      'user_meera',
      'co_owner',
      'approved',
      LATER,
    );
    expect(s2.nextStatus).toBe('otp_pending');

    const rejected = recordApproverDecision(
      { ...baseCoupleState(), status: s2.nextStatus, approvals: s2.approvals },
      'user_meera',
      'co_owner',
      'rejected',
      '2027-01-01T10:04:00.000Z',
    );
    expect(rejected.nextStatus).toBe('rejected');
    expect(rejected.canExecute).toBe(false);
  });

  it('blocks execution before OTP verification and on expired requests', () => {
    const s1 = recordApproverDecision(baseCoupleState(), 'user_aarav', 'co_owner', 'approved', NOW);
    expect(() =>
      markExecuted({ ...baseCoupleState(), status: s1.nextStatus, approvals: s1.approvals }),
    ).toThrow(ApprovalStateError);

    const expired = evaluateApprovalState(baseCoupleState(), Date.parse('2027-01-03T00:00:00.000Z'));
    expect(expired.nextStatus).toBe('expired');
    expect(expired.canExecute).toBe(false);
  });
});
