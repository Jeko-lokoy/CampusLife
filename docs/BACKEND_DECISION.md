# Final backend decision

Approved by the user on 2026-12-03 (Asia/Manila). Firebase is final unless explicitly
changed by the user. This overrides backend, server database, security-policy and
web-hosting choices in MASTER_REQUEST.txt, an archived historical request.

Approved: Firebase Authentication, Cloud Firestore, Firestore Security Rules,
Authentication Custom Claims, Cloud Functions for Firebase, Firebase Hosting and
Local Emulator Suite. Expo SQLite remains the primary offline mobile database.
Expo, React/Vite, TypeScript, npm workspaces and EAS mobile builds remain approved.

Retain all other requirements: Lord's Recovery terminology; Student Saints/Gospel
Friends independent of New Ones/Returning Ones; permanent opaque QR identifiers;
25 x 30 mm stickers with large QR and small name; weekly Campus Meetings; offline
registration and continuous scanning; multiple disconnected devices; Excel import/
export; PDF reports and bulk QR printing; mobile/web administration; light/dark
modes; privacy, role/campus permissions, audit, corrections and historical snapshots.

Use deterministic attendance paths and server transactions. Preserve operation IDs,
retries, dependency ordering, earliest-valid-time reconciliation, clock evidence,
checkpoints, conflict visibility and historical recalculation. Plan efficient
campus-scoped queries, pagination and intentional indexes.

Develop with emulators and synthetic data. Do not enable paid services, attach
billing or upgrade plans without explicit approval. Cloud Functions can be emulated
locally but production deployment currently requires Blaze. No cloud deployment or
billing change is authorized by this decision.

Status: Phase 4 implements a demo-only local backend foundation: pinned CLI, Rules,
initial index declarations, campus Functions and Emulator Suite tests/seeds. Shared
contracts are implemented. No real Firebase project is linked; mobile/web apps are
not integrated, and production deployment/billing remain unapproved. See
FIREBASE_DEVELOPMENT.md for exact scope and remaining release requirements.

Reference: https://firebase.google.com/docs/functions/get-started
