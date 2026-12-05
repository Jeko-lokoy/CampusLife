# Phase 4 local Firebase foundation

Current development runtime setup/commands are in DEVELOPMENT_RUNTIME.md. On Windows
use scripts/dev-npm.cmd for npm commands below. It uses development Node 24.23;
the emulator launcher retains CLI/Functions Node 22 and verifies native RE2 before
startup. After dependency installation run npm run rebuild:firebase-native through
that wrapper. Do not replace Functions runtime 22 with the development runtime.


Project: demo-campuslife only. No real Firebase project, login, deployment or billing
is needed. Auth/Firestore/Functions are integration-tested locally; Hosting serves
the Vite foundation. Phase 6 connects mobile/web accounts through emulator-only
Firebase REST/callable APIs. See AUTHENTICATION.md for configuration and limits.

## Windows setup and commands

Node 24.11.1 remains the app toolchain. Functions target the documented Node 22
runtime. scripts/setup-firebase-runtime.ps1 downloads official Node 22 and Eclipse
Temurin Java 21 JRE archives into ignored .tools, checking SHA-256 before extraction.
It changes neither system PATH nor machine execution policy. Java only executes
the Firestore emulator jar; Java compilation is not needed. Verified local versions
and final test results are recorded in DEVELOPMENT_PROGRESS.md.

```powershell
npm.cmd install
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/setup-firebase-runtime.ps1
npm.cmd run build:web
npm.cmd run emulators:start
```

The PowerShell bypass applies to that one script process, not system policy.
On other platforms supply Node 22 and Java 21 on PATH and run the launcher with
Node 22; the portable installer is Windows x64 only and not verified elsewhere.
Firebase CLI is pinned in the root devDependencies and Functions has its own npm
workspace. The launcher adds portable runtimes to child PATH, not your terminal.
First emulator start downloads official emulator artifacts to Firebase's local cache.

With emulators running, another terminal can run:

```powershell
npm.cmd run seed:firebase
```

Stop the interactive emulator terminal with Ctrl+C. Emulators use in-memory data;
no export/import persistence is enabled by default. Reseed after restarting.

| Service | Local address |
|---|---|
| Emulator UI | http://127.0.0.1:4000 |
| Firebase Hosting | http://127.0.0.1:5000 |
| Functions | http://127.0.0.1:5001/demo-campuslife/us-central1/ |
| Firestore | 127.0.0.1:8080 |
| Authentication | 127.0.0.1:9099 |

Bindings intentionally permit loopback only. These are local development services,
not a phone-accessible or public deployment. LAN/device integration needs a deliberate
later configuration review; do not simply replace fail-closed guards or expose ports.
Region us-central1 is for emulator URL consistency, not a production location decision.

## Tests

```powershell
npm.cmd test
npm.cmd run test:firebase
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build:functions
```

npm test runs mobile theme, auth policy/state/storage, shared domain and backend
guard/path unit tests without emulators. Browser UI tests run separately using
test:mobile:web; real browser sign-in checks use test:auth:web and seeded emulators.
test:firebase builds Functions, starts Auth/Firestore/Functions/Hosting, runs integration
tests, then stops them. Do not run it alongside emulators:start: ports overlap.
It clears Firestore in the dedicated demo project before loading synthetic fixtures.
No live database can be selected through these commands. Permission-denied warnings
are expected for negative Rules tests. Transaction contention can trigger retries;
the result, not lack of retry warnings, determines whether a transaction test passes.

## Synthetic seeds and schema

KNHS and SNHS use stable UUIDs in scripts/seed.ts. Canonical campus/code reservation
creation is create-only so reseeding does not overwrite edited campus records.
No student records are seeded. Tests add clearly synthetic student fixtures.

Four example.invalid serving-one accounts cover System Administrator, Campus
Serving One and two Serving Ones in separate campuses. Password LocalDemoOnly-2026!
is a public emulator fixture, never a production credential. Reseeding deliberately
resets demo role claims/profile/assignments and renews a 24-hour demo device grant.
Fixture grants do not authorize app sessions or model production device approval.
Fixed device documents remain service/Rules test fixtures. Global user claims now
contain role/version only. Actual apps enroll separate server-generated devices using
custom tokens, with current profiles/assignments and a 24-hour grant. See
AUTHENTICATION.md for the implemented local protocol. Students have no accounts.

Schema v1 is enforced for the implemented campus command through the shared Zod
schema. Server-managed domain timestamps use UTC ISO millisecond strings; device
expiry, audit and commit timestamps use Firestore Timestamp. Server writes establish
authority; clients cannot choose audit values. Version schema/data transforms in
code; there is no relational backend migration. The broader collection model in
DATABASE.md remains planned until the owning feature phase implements mutations.

## Implemented backend boundary

getAuthorizedCampus validates a campus UUID and returns that campus only after
current profile, matching role/version claims, active assignment and token-bound
device owner/revocation/expiry checks. System Administrators may access all campuses.

createCampusCommand is a System Administrator foundation endpoint, not attendance
sync. It validates input and transactionally reserves campus UUID/code, creates the
campus, stable operation receipt, immutable audit, initial change sequence and sync
metadata. Same actor/device/payload retries return the original result; conflicting
payloads and duplicate codes fail. Authorization reads are inside the transaction,
so concurrent revocation modifies the read set and forces a retry.

Functions use Admin SDK and therefore independently enforce authorization; Rules
cannot protect Admin writes. Callable transport verifies Auth tokens (emulator tokens
are intentionally unsigned locally). No endpoint accepts client-supplied roles or
audit actor. No student registration, meeting creation, classification editing,
attendance correction, scanner, SQLite/outbox or attendance upload endpoint exists yet.
Deterministic attendance and meeting-slot path helpers are tested contracts for later
features, not a claim that attendance reconciliation already works.

## Rules and indexes

Firestore Rules default-deny unknown paths and all client writes, including writes
by a client with administrator claims. Assigned campuses permit bounded reads of
students, histories, meetings, attendance, summaries and changes. Audit reads are
administrator-only; token registry, operation receipts and sync metadata are private.
Serving ones enumerate their own assignment documents, then get authorized campuses.
List queries require an explicit limit of at most 100. Whole documents are private;
Rules do not redact individual fields. Unscoped collection-group attendance reads
are denied, even if a planned future query/index shape appears in DATABASE.md.

firestore.indexes.json includes initial campus-scoped student, meeting, attendance
and audit query composites plus exemptions for contacts, tokens and audit payloads.
Sequence/date single-field queries use default indexes. Later filter combinations
need explicit indexes/Rules tests. Emulator queries do not prove production index
enforcement; deployed index validation is a later release check.

## Local-only release boundary

Functions initialization and seed scripts require exact demo project and loopback
Auth/Firestore endpoints, with no live fallback. Hosting/Functions predeploy hooks
throw intentionally. No deploy command is provided. This is not a deployable release;
runtime guards, production project/region, IAM, App Check, workspace packaging,
credential/session/device enrollment, security review and billing approval must be
handled explicitly before any release. Never upgrade billing to make tests work.

Cloud Functions production deployment currently needs Blaze, while local emulation
does not. See https://firebase.google.com/docs/functions/get-started .

Dependency notes: Firebase CLI 15.38.0, Admin 14.5.1, Functions 7.4.0, client test
SDK 12.19.0 and Rules Testing 5.0.2 are pinned. Root overrides retain the compatible
Firebase 12 component versions and gRPC 1.14.7. The latest client/test major needs
Node 24.12+, which is outside the verified Functions runtime. Root React/React DOM
19.3.0 anchors preserve Expo renderer resolution; the web retains its existing
19.3.1 range and isolated instance. esbuild 0.28.2 is the Functions bundler.

The older installed npm 11.6 hit an internal overrides/Arborist error during tree
changes. Dependency recovery used npm 11.21.3 directly and a clean lockfile; the
committed lockfile is authoritative. If modifying dependencies triggers that npm
internal error, use a current compatible npm version rather than deleting workspace
folders. Never recursively move node_modules with PowerShell; junction traversal
can move workspace sources. The incident and verified restoration are recorded in
DEVELOPMENT_PROGRESS.md. Existing ignored backups are retained for recovery.

Callable emulator caveat: production JWT signature verification is not established
by local emulator tests. Phase 6 rejects malformed bearer contexts at the identity
boundary (UNAUTHENTICATED), checks disabled/revoked Firebase users and adds local
device enrollment/refresh/revocation. Production enrollment policy, App Check and IAM
remain release work. Production initialization remains disabled.

Phase 6 adds enrollSession, refreshSession and revokeSession. Existing campus
callable entry points now validate Firebase account status/revocation before their
transactional profile/device/campus checks. All functions remain emulator-only;
no client canonical writes or deployment permissions were added.

Phase 7 adds studentCommandCall, listStudentsCall and classificationHistoryCall.
Registration reserves a permanent opaque token but exposes no token in student
views or audit. New combined active/classification/grade/name index is declared.
All client canonical writes remain denied. Emulator fixtures are synthetic only;
normal seed still creates no students. See STUDENT_MANAGEMENT.md and progress for
19-test integration coverage and browser workflow commands.

Phase 8 adds getQrBatchCall and replaceQrCall with independent current authorization.
Normal demo seeds still create no students. New emulator tests cover stable reprint,
minimal print DTO, role/campus denial, concurrent idempotent replacement, old mapping
revocation, unchanged classification history, offline-token upload, collision rollback
and archived/bounded-batch rejection. Full suite now contains 23 integration tests.
Browser QR/print checks and workspace-local PDF/decoder setup are in QR_STICKERS.md.

Phase 9 exports meetingCommandCall, listMeetingsCall and resolveMeetingCall.
All require fresh/current authorization; the server transaction reserves one
campus/Manila date, maintains versions and immutable audit/receipts/change feed.
Run test:meetings:web with the local mobile web preview on port 8087 and seeded
demo emulators. See CAMPUS_MEETINGS.md for exact scope and device limitations.

Phase 10 scanStudentPageCall returns current-authorized minimal scanner records,
100 per page with a document-ID cursor and one lookahead. Inactive rows are kept
for cache invalidation. No attendance server writes or billing/deployment changes.
See SCANNER.md and the integration test for authorization/privacy/page boundaries.

Phase 11 exports uploadObservationCall, reviewObservationCall, bootstrapPageCall,
pullChangesCall, listTimeReviewsCall and processHistoryJobCall. Current Auth and
transaction role/campus/device checks apply. No paid scheduler/deployment is added.
Run test:sync:web with seeded demo emulators and mobile preview 8087. See
SYNCHRONIZATION.md and the declared historical classification index.

Phase 12 adds an online Vite administration workspace. See WEB_ADMINISTRATION.md for
local setup, synthetic credentials, account recovery, test commands and query limits.
No live services, paid resources, email delivery or billing changes are enabled.

Phase 13 adds importPreviewCall/importStudentCall/reportPageCall/rosterPageCall/
authorizeExportCall under the same emulator-only guards. Export receipts remain
client-denied. See IMPORT_REPORTS.md for run/test instructions, read bounds and
export authorization. No live deployment, paid resource or billing change is made.
