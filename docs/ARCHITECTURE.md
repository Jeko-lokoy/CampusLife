# Proposed architecture - Firebase

The final backend decision is in BACKEND_DECISION.md. The local Firebase backend foundation and Phase 6 mobile/web authentication are
implemented; Phase 7 adds student workflows. Attendance remains unimplemented.
Phase 3 pure schemas/domain rules are implemented; see SHARED_DOMAIN.md.

```mermaid
flowchart LR
  Mobile[Expo Router mobile UI] --> Services[Application services]
  Services --> Domain[Shared domain and Zod validation]
  Services --> Local[Expo SQLite and atomic outbox]
  Local --> Sync[Dependency-aware synchronization]
  Sync --> Functions[Cloud Functions transactional commands]
  Web[React Vite on Firebase Hosting] --> Functions
  Mobile --> Auth[Firebase Authentication and Custom Claims]
  Web --> Auth
  Web --> Reads[Campus-scoped Firestore reads]
  Sync --> Reads
  Reads --> Rules[Firestore Security Rules]
  Rules --> Store[Cloud Firestore]
  Functions --> Store
  Emulator[Local Emulator Suite] -. development .-> Auth
  Emulator -. development .-> Functions
  Emulator -. development .-> Store
```

Presentation calls focused application services applying shared rules/repositories.
SQLite is the working mobile store even online; success follows a local attendance/
outbox transaction. SDK caching cannot replace this store/queue. Sync is separate.
Firestore is canonical after reconciliation; web is primarily online.

Serving ones use Firebase Authentication, compact server-issued role/authorization-
version Custom Claims, current campus assignments and active profile/device checks.
Refresh tokens after claim changes; stale claims alone cannot grant access.
Students have no accounts. Separate documents when audiences need different fields.

Privileged domain mutations use Cloud Functions: registration, meetings, attendance,
corrections, classification, QR replacement and accounts. Transactions validate
references and atomically commit canonical state, receipts, audit and sync changes.
Admin SDK bypasses Rules: Functions must independently authenticate and authorize.
Deny direct client canonical writes; reads use Rules. Firestore has no foreign keys
or relational uniqueness constraints: deterministic paths, reservations, validation
and transactions enforce these invariants. SQLite retains relational migrations.

Use npm workspaces apps/* and packages/* with source-exported platform-neutral
TypeScript. Separate presentation, application services, domain, auth, repositories
and sync without speculative abstractions. Preserve Expo SDK-compatible libraries.
Add Firebase SDKs only when integrating; verify Expo/React Native auth persistence
and Secure Store compatibility. Never bundle firebase-admin in clients or assume
browser session storage works. Future Camera/SQLite/Crypto/Secure Store/Haptics/
Audio/SVG/QRCode SVG/Zustand/Zod/NetInfo and web Tailwind/charts/Excel/PDF remain.

Targets: Firebase Hosting for Vite, Firestore/Auth/Functions backend, EAS mobile.
Use Auth/Firestore/Functions/Hosting emulators with demo-campuslife. No live project
is linked. Phase 4 uses a verified portable Node 22 runtime and Java 21 JRE via the
root emulator launcher; Node 24 remains the app toolchain. Production Functions currently
require Blaze. Keep local until billing approval; do not weaken validation or
switch backends to bypass it.

Manila dates and one meeting per campus/day remain. Offline entities keep logical
UUIDs; deterministic paths represent attendance and reservations. Preserve device/
receipt times, effective classification history, audit and tombstones. QR identifies,
not authenticates.

References:
- https://firebase.google.com/docs/functions/get-started
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.google.com/docs/firestore/security/get-started
- https://docs.expo.dev/guides/monorepos/

Implemented shared rules are free of platform I/O. Source typechecking excludes
Node/browser ambient globals; Node typings are added only for tests. Zod schemas
supply inferred types, and sideEffects=false allows unused modules to be removed
from app bundles. Backend adapters must translate SDK timestamps to the documented
UTC transport representation and independently enforce trusted authorization.

Phase 4 implements current-role/campus/device authorization, a campus-context callable
and an administrative campus-creation transaction, with independent Rules and real
emulator transaction/transport tests. Functions bundle shared source into lib/index.cjs
using esbuild. Local-only initialization/predeploy guards intentionally block release;
production packaging, IAM, auth/device enrollment and deployment remain later work.
See FIREBASE_DEVELOPMENT.md.

Phase 5 adds the Expo Router mobile presentation foundation: five tabs plus
appearance/About/recovery routes, measured safe-area tab layout, shared display copy,
context-based session theme and reusable UI primitives. Pure theme tokens/resolution
are independent of native APIs for tests. No Firebase client, role simulation or
attendance repository is wired to these screens. See MOBILE_UI.md.

The Expo mobile browser preview uses client-rendered web output (`single`). This
removes scaffold server rendering from the mobile preview; the separate Vite web
administration architecture and Firebase hosting configuration are unchanged.

Phase 6 separates pure shared grant/permission policy from @campuslife/auth-client
REST session orchestration and platform credential adapters. Mobile SecureStore
persists refresh/grant/clock evidence; browsers keep memory-only sessions. Backend
Functions issue custom device tokens, validate live identity/profile/assignments and
audit enrollment/refresh/revocation. See AUTHENTICATION.md. SQLite/outbox and domain
repositories remain later work; no SDK cache substitutes for them.

Phase 7 adds @campuslife/student-client services and a registration-only SQL repository
behind platform adapters. Native mobile owns a serialized SQLite connection; browser
preview sends online commands. Shared pure contracts bound commands, views and
cursors. Student Functions independently authorize transactions; stable receipts
and change sequences commit with canonical mutation/audit/history. Full scanner
storage/sync and the Vite dashboard remain later phases. See STUDENT_MANAGEMENT.md.

Phase 8 adds @campuslife/qr-print: a portable real QR encoder and local HTML/SVG
print pipeline with bounded batches, strict print-only DTOs, physical-unit geometry
and overflow preflight. Browser preview is a sandboxed iframe; native adapters use
a local WebView for prepared layout, Expo Print and app-local file sharing. QR
records enter through current authorized Functions or owned provisional drafts;
no remote generator/fonts or token-bearing URLs. SQLite schema 2 preserves old
drafts/outbox and adds scoped versioned print cache. See QR_STICKERS.md for physical
validation and stale-cache boundaries; no full sync worker or scanner is implied.

## Phase 9 meeting slice

Shared meeting command/query/setup schemas feed @campuslife/meeting-client,
current-authorized Functions and the mobile Meetings tab. Native adapters open
the existing SQLite database with a separate meeting schema and atomic outbox.
The browser is online-only with memory selection. Canonical date reservations,
receipts, audit and change sequences share a server transaction. See CAMPUS_MEETINGS.md.

Phase 10 adds @campuslife/attendance-client (SQLite capture/cache/read models), a
native Expo camera/audio/haptic adapter, current-authorized scanStudentPageCall and
a disabled browser camera fallback. Capture never calls the network. SCANNER.md
describes atomicity, alias handling and unimplemented server attendance ingestion.

Phase 11 adds @campuslife/sync-client, a native foreground provider and online review
screen. Authorized Functions ingest observations, review times, bootstrap/pull
versioned caches and process bounded derived-history jobs. SQLite remains primary
for capture; no network gates persistence. See SYNCHRONIZATION.md for protocol.

## Phase 12 online workspace

Vite/React/Tailwind now renders the role-aware web workspace using shared strict
command/query DTOs and the existing session transport. Browser credentials/data
stay in memory; only the appearance enum is persisted. Campus/account switches
unmount private workspace state. Web calls queue across screen navigation and refresh
online; native SQLite/offline code paths are unchanged. Administration Functions add
bounded read models, aggregates and an inactive-until-complete Auth/profile workflow.
See WEB_ADMINISTRATION.md for scope, recovery and read-cost boundaries.

## Phase 13 architecture

Shared import/report schemas own template validation, date ranges and independent
summaries. Web dynamically loads ExcelJS/streaming ZIP validation for local `.xlsx`
work; template data is never executed. Authorized Functions provide create-only import,
duplicate preview, 50-row canonical reporting/roster pages and final export audits.
Campus sync revisions guard complete multi-page downloads and final export/print access.
PDF uses escaped local HTML and browser printing with a sandbox authorization handshake.
No native SQLite schema or offline persistence path changes. See IMPORT_REPORTS.md.

Phase 14 adds active-campus read enforcement and web-only inactivity expiry;
native SQLite capture/outbox architecture is unchanged. PDF rendering has a small
independent lazy module. See PHASE14_VERIFICATION.md for measured desktop limits.
