import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { getBytes, ref, uploadBytes, deleteObject } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-piggybank',
    firestore: {
      rules: fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      rules: fs.readFileSync(path.resolve(__dirname, '../../storage.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'wallet_members', 'wal_1_alice'), {
      walletId: 'wal_1',
      userId: 'alice',
      status: 'active',
      canApprove: true,
    });
    await setDoc(doc(ctx.firestore(), 'wallet_members', 'wal_1_kid'), {
      walletId: 'wal_1',
      userId: 'kid',
      status: 'active',
      canApprove: false,
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Storage Security Rules', () => {
  it('restricts KYC documents strictly to the owner with valid MIME types', async () => {
    const aliceStorage = testEnv.authenticatedContext('alice').storage();
    const bobStorage = testEnv.authenticatedContext('bob').storage();
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

    await assertSucceeds(
      uploadBytes(ref(aliceStorage, 'kyc/alice/passport.pdf'), pdfBytes, {
        contentType: 'application/pdf',
      }),
    );
    await assertSucceeds(getBytes(ref(aliceStorage, 'kyc/alice/passport.pdf')));
    await assertFails(getBytes(ref(bobStorage, 'kyc/alice/passport.pdf')));
    await assertFails(deleteObject(ref(aliceStorage, 'kyc/alice/passport.pdf')));

    // Executable MIME type rejected
    await assertFails(
      uploadBytes(ref(aliceStorage, 'kyc/alice/bad.exe'), pdfBytes, {
        contentType: 'application/x-msdownload',
      }),
    );
  });

  it('restricts wallet receipts to active members and keeps them immutable', async () => {
    const kidStorage = testEnv.authenticatedContext('kid').storage();
    const eveStorage = testEnv.authenticatedContext('eve').storage();
    const imgBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

    await assertSucceeds(
      uploadBytes(ref(kidStorage, 'wallets/wal_1/receipts/tx_1/receipt.png'), imgBytes, {
        contentType: 'image/png',
      }),
    );
    await assertFails(getBytes(ref(eveStorage, 'wallets/wal_1/receipts/tx_1/receipt.png')));
    await assertFails(deleteObject(ref(kidStorage, 'wallets/wal_1/receipts/tx_1/receipt.png')));
  });
});
