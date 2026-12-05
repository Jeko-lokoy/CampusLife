# CampusLife repository instructions

Read README.md and docs/DEVELOPMENT_PROGRESS.md before changing files.
For the December 2026 enhancement roadmap, follow docs/ENHANCEMENT_SPECIFICATION.md
where it supersedes older product requirements. See docs/ENHANCEMENT_AUDIT.md
for the existing implementation, migration boundaries and phase order.
Firebase is the final backend unless the user explicitly changes it: Authentication,
Cloud Firestore, Security Rules, Authentication Custom Claims, Cloud Functions,
Firebase Hosting and Local Emulator Suite. docs/BACKEND_DECISION.md supersedes
backend choices in the archived master prompt. Preserve all other requirements.
Keep Expo SQLite as the primary offline mobile store with an atomic persistent
outbox. Never gate scan persistence on network or replace SQLite with SDK caching.
Use deterministic attendance document paths and server transactions for uniqueness,
idempotency, campus validation, historical snapshots and immutable audit records.
Security Rules plus current role/campus/device checks are mandatory before real
student data. Admin SDK bypasses Rules; Functions independently enforce authorization.
Use compact server-issued Custom Claims and current assignment/profile checks;
stale claims are not permanent permission. Clients must never assign claims.
Use a demo project and Emulator Suite for development. Future integration must
fail closed if emulator configuration is absent, never silently use live services.
Never enable paid services, attach billing, upgrade plans or deploy paid resources
without explicit user approval. Local emulation needs no billing upgrade.
Build one roadmap phase at a time. Phases 1-13 have local implementations; physical
print/scan and native multi-device acceptance remain pending. Read the relevant
phase contracts in docs, including WEB_ADMINISTRATION.md, IMPORT_REPORTS.md and SYNCHRONIZATION.md.
Phase 14 local security/integration/performance verification is implemented;
see docs/PHASE14_VERIFICATION.md and DEVELOPMENT_PROGRESS.md for results and release
blockers. Do not treat local checks as production or physical-device acceptance. Preserve mandatory human review of untrusted
Time In, the existing SQLite outboxes and compact 25 x 30 mm QR sticker contracts.
Use strict TypeScript and npm workspaces; npm.cmd/npx.cmd on Windows. Write JSON
as UTF-8 without BOM. Preserve working code; keep domain logic out of UI and share
terminology through packages/shared. Never infer gender. Students have no accounts.
No fake features, real student seeds, secrets, personal QR payloads or unsupported
security/performance claims. Never put Firebase Admin credentials in client code.
Update docs/DEVELOPMENT_PROGRESS.md and run relevant checks after each phase.
Do not claim device behavior from web or bundle-only checks.
Do not recursively move node_modules with PowerShell: workspace junctions can be
traversed and source files moved. Use package-manager operations and symlink-aware
inspection; preserve and verify workspace sources before dependency recovery.

Development uses Node >=24.15.0 <25; Windows setup/launcher and native RE2 checks
are documented in docs/DEVELOPMENT_RUNTIME.md. Use scripts/dev-npm.cmd for npm
commands with the portable Node 24.23 runtime. Functions must keep Node 22; the
emulator launcher deliberately runs both the CLI and Functions on 22, with a
Node 22 native RE2 preflight. Rebuild using npm run rebuild:firebase-native.
