## Summary
<!-- Describe the problem this PR solves and the approach taken. -->

## Related Issue
Closes #

## Change Type
- [ ] `feature/*` — New feature
- [ ] `fix/*` — Bug fix
- [ ] `chore/*` — DevOps / Docs / Dependency update
- [ ] Security / Compliance hardening

## FinTech & Security Checklist
- [ ] Unit tests added or updated (`functions/src/__tests__/`) and passing
- [ ] Double-entry ledger balance invariant verified (`sum(debits) === sum(credits)`)
- [ ] Integer minor units used for all monetary calculations (no floating-point math)
- [ ] Multi-party approval state machine & 6-digit OTP verification flow checked
- [ ] Firestore Security Rules (`firestore.rules`) & Storage Rules (`storage.rules`) updated and tested in Emulator Suite
- [ ] No raw OTPs, PII, PAN/CVV, API keys, or service-account JSONs committed or logged
- [ ] Linting, formatting, TypeScript typecheck, and `pr-checks.yml` pass

## Screenshots / Preview Channel
<!-- Firebase Hosting preview URL is auto-commented by GitHub Actions. -->
