# Firebase backend workspace

Approved: Authentication, Cloud Firestore, Security Rules, Authentication Custom
Claims, Cloud Functions, Hosting and Local Emulator Suite. See
../docs/BACKEND_DECISION.md and ../docs/DATABASE.md.

Phase 4 adds firestore.rules, firestore.indexes.json, a Functions npm workspace,
demo-project emulator configuration, synthetic campus/account seeds and separate
Rules/Functions tests. See ../docs/FIREBASE_DEVELOPMENT.md for commands, supported
endpoints, schema/query boundaries and limitations.

Use demo-campuslife only. The root launcher uses Node 22 and Java 21, starts the
local emulators and refuses live fallback. Apps remain unconnected; their Firebase
environment templates are still unused. Attendance synchronization is not implemented.
Never enable billing, upgrade plans or deploy paid resources without explicit user
approval. Production Functions require Blaze; local emulation is approved development.
