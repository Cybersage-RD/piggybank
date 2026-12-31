# PiggyBank — Collaborative Shared-Wallet Banking Platform

A security-first, production-grade MVP for **collaborative shared-wallet banking** tailored for couples (2-of-2 unanimous approvals), parents/guardians with dependents, and shared savings groups. Built with **Next.js (App Router) + TypeScript + Tailwind CSS**, **Google Firebase** (Auth, Firestore, Cloud Functions, Storage, Hosting, Local Emulator Suite), strict **Security-as-Code**, **double-entry accounting**, and full **GitHub Flow CI/CD**.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Client["Next.js 15 App Router (Static Export -> Firebase Hosting)"]
        UI["Dashboard / Wallets / Approvals / Ledger / Cards / Settings"]
        AuthUI["Firebase Auth UI (Email/Password + Phone OTP)"]
        Ctx["WalletPlatformContext (Live Firebase + Sandbox Demo Mode)"]
    end

    subgraph Firebase["Google Firebase Backend"]
        Auth["Firebase Auth"]
        FS[("Cloud Firestore\n(Strict Security Rules)")]
        ST[("Cloud Storage\n(KYC, Avatars, Receipts)")]
        CF["Cloud Functions v2 (Node 20 / TypeScript)"]
    end

    subgraph CoreEngine["Server-Side FinTech Engine"]
        AM["Multi-Party Approval State Machine\n(2-of-2 / M-of-N / Guardian)"]
        OTP["CSPRNG 6-Digit OTP Engine\n(Salted SHA-256, 5m TTL, Max 3 attempts)"]
        LED["Immutable Double-Entry Ledger\n(Integer minor units, Dr = Cr)"]
        PA["Modular Payment Adapters\n(UPI / IMPS-NEFT-ACH / Tokenized Card)"]
        NOTIF["Notification & Audit Dispatcher\n(Structured JSON, PII/OTP redacted)"]
    end

    UI --> Ctx
    AuthUI --> Auth
    Ctx -- "Read-only authorized queries" --> FS
    Ctx -- "Callable HTTPS Functions" --> CF
    UI -- "Owner/Member scoped uploads" --> ST
    CF --> AM
    CF --> OTP
    CF --> LED
    CF --> PA
    CF --> NOTIF
    AM & OTP & LED --> FS
    PA -- "HMAC Webhook" --> CF
```

---

## Key Features

- **Personal & Shared Wallets with RBAC:**
  - `personal`: Solo savings vault (`owner`).
  - `couple`: Equal voting **Co-Owners** requiring unanimous `2-of-2` approval + OTP.
  - `family`: **Guardian / Dependent** workflow where kids can deposit, track goals, and *request* withdrawals, while Guardians approve via in-app request + OTP.
  - `group`: Configurable `M-of-N` quorum approval policy.
- **Multi-Party Approval & 6-Digit OTP Engine:**
  - Sensitive actions (`withdrawal`, `limit_change`, `remove_member`, `update_bank_account`) enter `pending_approval` and place a `pendingHoldMinor` balance reservation on withdrawals.
  - Executes **only** after quorum approval AND every required approver verifies a salted, SHA-256-hashed, time-sensitive **6-digit OTP** (5-minute TTL, max 3 attempts, single-use replay protection).
- **Immutable Double-Entry Transaction Ledger:**
  - All monetary values use strictly safe **integer minor units** (paise/cents).
  - Every posting balances `sum(debits) === sum(credits)` and records initiator, approver sign-offs, OTP verification timestamps, and payment rail reference.
- **Modular Payment-Rail Adapters:**
  - Clean `PaymentAdapter` interface with sandbox adapters for **UPI** (Collect/Intent deep-link), **Bank Accounts** (IMPS/NEFT/ACH abstraction), and **Tokenized Credit/Debit Cards** (strictly rejects raw PANs).
- **Future-Ready Shared Debit Card Stub:**
  - `virtual_cards` schema + interactive UI for **Freeze / Unfreeze**, per-tx/daily/monthly spending limits, and Merchant Category Code (MCC) controls.

---

## Firestore Schema

| Collection | Access | Purpose |
| :--- | :--- | :--- |
| `users/{userId}` | Owner read; safe profile create/update | User profile, currency, KYC status (server-controlled) |
| `wallets/{walletId}` | Member read; **server-write only** | Balances (`balanceMinor`, `pendingHoldMinor`), limits, approval policy, savings goal |
| `wallet_members/{walletId}_{userId}` | Member read; **server-write only** | RBAC roles (`owner`, `co_owner`, `guardian`, `dependent`) & permissions |
| `transactions/{txId}` | Member read; **immutable server-write** | Double-entry ledger entries, approver audit trail, OTP verification timestamps |
| `approval_requests/{requestId}` | Member read; **server-write only** | Multi-party approval state machine |
| `otp_challenges/{challengeId}` | **Strictly server-only** | Salted SHA-256 OTP hashes, attempts, expiry, status |
| `payment_methods/{methodId}` | Owner/member read; **server-write only** | Tokenized UPI / Bank / Card references (zero raw PAN/CVV) |
| `virtual_cards/{cardId}` | Member read; **server-write only** | Shared virtual/physical debit card stub (freeze, limits, MCCs) |
| `notifications/{notificationId}` | Recipient read & toggle `read` only | In-app approval & OTP alerts |
| `audit_logs/{logId}` | **Strictly server-only** | Internal security audit stream |

---

## Local Setup (Firebase Emulator Suite)

### Prerequisites
- **Node.js** `>= 20.0.0` & **npm** `>= 10.0.0`
- **Java JDK 17+** (required by Firestore & Storage emulators)
- **Firebase CLI**: `npm install -g firebase-tools`

### Quick Start
```bash
# 1. Install dependencies (frontend, Cloud Functions, security rules tests)
npm install
npm --prefix functions install
npm --prefix tests/rules install

# 2. Configure local environment variables
cp .env.development.example .env.local

# 3. Run unit tests (Approval State Machine, OTP Engine, Double-Entry Ledger, Adapters)
npm --prefix functions test

# 4. Run Firestore & Storage security rules tests against the Emulator Suite
npm run test:rules

# 5. Start the full Firebase Emulator Suite (Auth, Firestore, Functions, Storage, UI)
npm run emulators
# Emulator UI: http://127.0.0.1:4000

# 6. In a second terminal, start the Next.js frontend
npm run dev
# App: http://localhost:3000
```

> **Tip:** Without a live Firebase project, the UI runs smoothly in **Sandbox Demo Mode** (`NEXT_PUBLIC_DEMO_MODE=true`). Use the **Active Persona (RBAC)** switcher in the sidebar to test the 2-of-2 Co-Owner dual-approval + OTP modal and Dependent withdrawal requests.

---

## Environment Aliases & Deployment

Firebase project aliases are defined in `.firebaserc`:
- `development` → `piggybank-dev`
- `staging` → `piggybank-staging`
- `production` → `piggybank-prod`

```bash
# Deploy to Staging
firebase use staging
npm run build
firebase deploy --only hosting,functions,firestore:rules,firestore:indexes,storage

# Deploy to Production (prefer GitHub Actions deploy-production.yml on merge to main)
firebase use production
npm run build
firebase deploy --only hosting,functions,firestore:rules,firestore:indexes,storage
```

---

## Required GitHub Secrets

Configure these under **GitHub Repository → Settings → Secrets and variables → Actions**:

| Secret Name | Purpose |
| :--- | :--- |
| `FIREBASE_SERVICE_ACCOUNT_STAGING` | JSON key for staging Hosting preview channel deploys |
| `FIREBASE_SERVICE_ACCOUNT_PROD` | JSON key for production Hosting/Functions/Rules deploys |
| `FIREBASE_PROJECT_ID_STAGING` | Firebase Staging project ID (e.g., `piggybank-staging`) |
| `FIREBASE_PROJECT_ID` | Firebase Production project ID (e.g., `piggybank-prod`) |
| `NEXT_PUBLIC_FIREBASE_API_KEY_PROD` | Production Web SDK API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN_PROD` | Production Auth domain |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET_PROD` | Production Storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID_PROD` | Production Messaging Sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID_PROD` | Production Web App ID |
| `OTP_PEPPER_SECRET` | Server secret pepper for OTP SHA-256 hashing (set via Firebase Secret Manager for Functions) |
| `PAYMENT_WEBHOOK_SIGNING_SECRET` | HMAC-SHA256 signing secret for `/api/webhooks/payments` |
| `MOCK_SMS_PROVIDER_API_KEY` | Placeholder for Twilio/MSG91 integration |
| `MOCK_PAYMENT_GATEWAY_API_KEY` | Placeholder for Razorpay/Cashfree/Stripe integration |

---

## GitHub Flow & Branch Protection Checklist

### Branching Strategy
- `main` — Production-ready, protected branch (no direct pushes).
- `staging` — Pre-production integration branch mapped to `piggybank-staging`.
- `feature/*`, `fix/*`, `chore/*` — Short-lived working branches merged via Pull Request.

### Branch Protection Rules for `main`
Enable under **Settings → Branches → Add branch protection rule (`main`)**:
- [x] Require a pull request before merging (minimum 1 approving review)
- [x] Dismiss stale pull request approvals when new commits are pushed
- [x] Require status checks to pass before merging:
  - `Lint, Typecheck, Unit & Emulator Rules Tests` (`pr-checks.yml`)
  - `CodeQL (JavaScript / TypeScript)` (`codeql.yml`)
- [x] Require branches to be up to date before merging
- [x] Do not allow bypassing the above settings (enforce for administrators)
- [x] Block force pushes and branch deletions

### Initial Git Setup Commands
```bash
git init -b main
git add .
git commit -m "chore: initial scaffold for PiggyBank shared-wallet platform"
git remote add origin https://github.com/<your-org>/<your-repo>.git
git push -u origin main

# Create staging integration branch
git checkout -b staging
git push -u origin staging

# Start your first feature branch
git checkout -b feature/your-change
```
