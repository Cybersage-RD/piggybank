import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, Timestamp, updateDoc, deleteDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const rulesPath = path.resolve(__dirname, '../../firestore.rules');
  testEnv = await initializeTestEnvironment({
    projectId: 'piggybank-rules-test',
    firestore: {
      rules: fs.readFileSync(rulesPath, 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Firestore Security Rules', () => {
  it('blocks unauthenticated access everywhere', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'wallets', 'w1')));
    await assertFails(getDoc(doc(anonDb, 'transactions', 't1')));
    await assertFails(getDoc(doc(anonDb, 'otp_challenges', 'c1')));
  });

  it('allows owner to create/update safe user profile fields only', async () => {
    const aliceDb = testEnv
      .authenticatedContext('alice', { email: 'alice@example.com' })
      .firestore();
    const now = Timestamp.now();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        uid: 'alice',
        email: 'alice@example.com',
        displayName: 'Alice',
        defaultCurrency: 'INR',
        role: 'user',
        kycStatus: 'unverified',
        createdAt: now,
        updatedAt: now,
      }),
    );

    // Safe field update allowed
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'users', 'alice'), {
        displayName: 'Alice Sharma',
        updatedAt: Timestamp.now(),
      }),
    );

    // Privilege escalation blocked
    await assertFails(
      updateDoc(doc(aliceDb, 'users', 'alice'), {
        kycStatus: 'verified',
      }),
    );

    await assertFails(
      updateDoc(doc(aliceDb, 'users', 'alice'), {
        role: 'admin',
      }),
    );

    // Cross-user read blocked
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    await assertFails(getDoc(doc(bobDb, 'users', 'alice')));
  });

  it('prevents direct client-side wallet balance edits and approval bypasses', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, 'wallets', 'wal_1'), {
        id: 'wal_1',
        name: 'Couple Vault',
        balanceMinor: 500000,
        memberIds: ['alice', 'bob'],
      });
      await setDoc(doc(adminDb, 'approval_requests', 'apr_1'), {
        id: 'apr_1',
        walletId: 'wal_1',
        status: 'pending_approval',
        memberIds: ['alice', 'bob'],
      });
      await setDoc(doc(adminDb, 'transactions', 'tx_1'), {
        id: 'tx_1',
        walletId: 'wal_1',
        amountMinor: 500000,
        memberIds: ['alice', 'bob'],
      });
      await setDoc(doc(adminDb, 'otp_challenges', 'otp_1'), {
        id: 'otp_1',
        codeHash: 'deadbeef',
        salt: 'cafebabe',
        userId: 'alice',
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const eveDb = testEnv.authenticatedContext('eve').firestore();

    // Active member can read wallet, approval, and ledger
    await assertSucceeds(getDoc(doc(aliceDb, 'wallets', 'wal_1')));
    await assertSucceeds(getDoc(doc(aliceDb, 'approval_requests', 'apr_1')));
    await assertSucceeds(getDoc(doc(aliceDb, 'transactions', 'tx_1')));

    // Non-member cannot read wallet, approval, or ledger
    await assertFails(getDoc(doc(eveDb, 'wallets', 'wal_1')));
    await assertFails(getDoc(doc(eveDb, 'approval_requests', 'apr_1')));
    await assertFails(getDoc(doc(eveDb, 'transactions', 'tx_1')));

    // Client cannot edit balance, forge approval, or modify/delete immutable ledger
    await assertFails(updateDoc(doc(aliceDb, 'wallets', 'wal_1'), { balanceMinor: 99999999 }));
    await assertFails(updateDoc(doc(aliceDb, 'approval_requests', 'apr_1'), { status: 'executed' }));
    await assertFails(deleteDoc(doc(aliceDb, 'transactions', 'tx_1')));

    // OTP challenges strictly server-only (even owner cannot read)
    await assertFails(getDoc(doc(aliceDb, 'otp_challenges', 'otp_1')));
  });

  it('allows notification recipients to toggle read state only', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'notifications', 'n1'), {
        id: 'n1',
        userId: 'alice',
        title: 'Approval required',
        read: false,
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(updateDoc(doc(aliceDb, 'notifications', 'n1'), { read: true }));
    await assertFails(updateDoc(doc(aliceDb, 'notifications', 'n1'), { title: 'Tampered' }));
  });
});
