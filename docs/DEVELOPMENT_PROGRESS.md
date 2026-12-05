# Development progress

Updated: 2026-12-05 (Asia/Manila).

## Enhancement Phase 3 - Brother/Sister classification

Campus Students now collects Brother or Sister for new registrations and lets authorized Serving Ones and Administrators edit it in **Edit details**. Mobile student details and the web roster display the independent Brother/Sister and Student Saint/Gospel Friend values. Both apps support combined filters. Excel import adds a required Brother/Sister column with template validation, row errors and preview.

Legacy records display **Unspecified** when the field is absent. The migration is additive and requires no bulk Firestore rewrite or SQLite schema change. The app keeps reading old roster, cache, receipt and observation data. For a legacy pending registration, an operator supplies the field in Students before submission. The SQLite update preserves the operation ID, student ID, QR token and attendance dependencies. A legacy receipt can replay for the same actor and original payload, including when a local draft has since gained the field. Existing records can be classified in place through versioned and audited edits.

Functions validate the field and retain role, campus and device checks. Firestore Rules continue to deny direct student writes and restrict reads to authorized active campuses. The Firestore index manifest adds composites for explicit Brother/Sister filters. Unspecified uses bounded pages of the existing ordered query because Firestore equality queries omit missing fields. A page can be empty with a next cursor. The updated workbook replaces the previous five-column import template.

Implementation files include:

- Shared contracts and labels in `packages/shared/src/{validation/schemas.ts,types/index.ts,constants/terminology.ts,domain/student-management.ts,domain/import-reports.ts}`.
- Offline registration and sync in `packages/student-client/src/registration-queue.ts` and `packages/sync-client/src/index.ts`.
- Firebase commands and indexes in `firebase/functions/src/students.ts` and `firebase/firestore.indexes.json`.
- Student and import interfaces in `apps/mobile/src/students/student-screen.tsx` and `apps/web/src/{Students.tsx,ImportStudents.tsx,files.ts}`.
- Verification in `firebase/functions/tests/emulator.test.ts`, the shared, SQLite, and sync test suites, and the mobile and web browser fixtures.

[Student workflow and migration details](STUDENT_MANAGEMENT.md#enhancement-phase-3) · [Excel template](IMPORT_REPORTS.md#student-import)

The final unit run passed 121 tests and isolated Firebase passed 46 integration tests. Tests cover required registration, legacy draft preservation, campus-scoped filtering, independent classifications, replay of legacy receipts, QR stability, and access to the original Time In record. Workspace TypeScript, lint and Vite build passed. The Vite build reported a bundle-size advisory. The Android and iOS development bundles compiled. Physical-device persistence and print/scan acceptance remain open. The work used synthetic validation records in isolated emulators. No production records were accessed or migrated.

Three isolated browser cases passed across runs. Two exercised mobile student registration, duplicate review, detail edits and classification filters. One exercised the revised Excel template, validation, import and QR sticker preparation. Initial cold-start timeouts were resolved by running suites sequentially and warming the isolated Functions. A mobile assertion was narrowed to the student details after it also matched the filter label.

## Enhancement Phase 2 - role permissions and multi-campus access

The shared policy, grant schemas, Firestore Rules, Functions and account form now use two permanent roles. Assigned Serving Ones can edit student details, import students, use reports and create meetings online. Creation still opens attendance immediately in the existing lifecycle. Meeting management, classification changes, QR replacement and untrusted Time In review currently require an Administrator. Meeting-specific leadership follows in Phase 4.

The last campus choice is local to each account. The client checks it against the current grant on restore, sign-in and verification. A sole campus auto-selects. Removed assignments fall back to a remaining authorized campus. Native preferences use SecureStore. Browsers store only a campus preference and still require sign-in after reload.

The user explicitly approved conversion of the legacy account in the shared demo phone lab after export `exploration-1796428540946-0fe2ba5d`. One account converted. Verified the original UID, active status and assignments, version increment, updated Auth claims and a successful fresh sign-in. Inventory reported one Administrator, eleven Serving Ones, zero legacy roles and zero pending account operations. Student and meeting counts remained 53 and 9. Saved post-conversion emulator export `exploration-1796437144399-738c75ee`.

Validation passed 120 unit/tooling tests and 45 isolated Firebase integration tests. These exercised migration/retry, stale claims, unauthorized campuses, administrator-only actions and canonical attendance reconciliation. Three web administration browser checks and one mobile browser workflow passed. Full workspace TypeScript and lint passed. The production web build succeeded with a bundle-size advisory. Android/iOS development bundles compiled. Native preference persistence and physical multi-device acceptance remain open.

Changed areas include shared roles and permissions, auth client, sync worker, mobile auth and meeting navigation, web navigation and forms, Firestore Rules, Functions meeting/account administration, emulator seed, migration tooling and tests. The launcher uses separate ports and a separate hub locator for destructive test fixtures. No dependencies or Firestore indexes changed. See [authorization and migration commands](AUTHENTICATION.md#enhancement-phase-2).

**Next milestone:** enhancement Phase 3 adds Brother/Sister independently from student membership, preserves unspecified legacy records and verifies Time In and permanent QR stability.

## Enhancement Phase 1 — repository and dependency audit

The new [ten-phase enhancement specification](ENHANCEMENT_SPECIFICATION.md) supersedes conflicting product requirements in the earlier roadmap. The [audit](ENHANCEMENT_AUDIT.md) maps the current app, packages, security checks, Firestore and SQLite models to the required work. It includes migration sequencing, design targets, run commands and the physical-device checklist.

Added a read-only developer command, `audit:enhancement`, through the existing demo emulator launcher. The local inventory found 12 profiles across three legacy roles, including one legacy campus leader. Of 11 active non-admin profiles, ten had one authorized campus and one had multiple. All 53 student records lacked an explicit Brother/Sister value. All nine meetings lacked a lead and complete schedule. Two open meetings lacked an attendance-opening timestamp. The command prints counts only. The approved role, classification, lifecycle and UI changes are subsequent milestones.

Validation on 5 December: root tests passed (119 unit/tooling cases), root TypeScript and lint passed. The audit ran against the existing local Firestore emulator. Separate count queries agreed with the profile, campus, student and meeting totals. The saved specification matched the attachment by SHA-256. This milestone performed read-only inventory against the running dataset. Native camera, offline multi-device behavior, sticker printing and physical acceptance still require the device checklist.

Created `docs/ENHANCEMENT_SPECIFICATION.md`, `docs/ENHANCEMENT_AUDIT.md` and `firebase/functions/scripts/enhancement-audit.ts`. Updated `package.json`, `scripts/emulators.mjs`, `firebase.json` (exclude the local audit script from Functions packaging), `AGENTS.md`, `README.md`, `docs/REQUIREMENTS.md` and this log. Next milestone is enhancement Phase 2, migrating role and campus authorization across trusted operations, Rules and clients.

## Phase 1 - completed documentation baseline

Created AGENTS.md, README.md, REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md
(with proposed Mermaid ERD), TERMINOLOGY.md, OFFLINE_SYNC.md, SECURITY.md and
this progress log. MASTER_REQUEST.txt preserves the complete original request.
The database and synchronization descriptions are proposals, not implemented code.

Key decisions: npm workspaces; source-exported platform-neutral shared package;
SQLite plus transactional outbox in later phases; Firestore canonical after sync
(final backend decision supersedes the original backend proposal);
one meeting per campus per Manila calendar day; immutable historical snapshots
and audited corrections. A seven-day offline authorization lease is a proposed
reviewable default, not a currently implemented or finally approved policy.

## Phase 2 - foundation checks passed; mobile subsequently confirmed by user

The folder was empty at inspection, despite the IDE listing index.html.
Detected Node 24.11.1, npm 11.6.3, Git 2.52.0.windows.1. Java and adb were not
found on PATH; Android Studio, Xcode, EAS and cloud accounts were not verified.
PowerShell blocks npm.ps1: use npm.cmd / npx.cmd without changing execution policy.

Created root package.json, package-lock.json, ignore rules and environment templates;
apps/mobile (official Expo SDK 58 template: Expo 58.1.1, React Native 0.88.1,
React 19.3.0, Expo Router), apps/web (Vite 8.4.1 / React 19.3.1) and
packages/shared. Separate template-matched React versions are intentional.
All workspaces use strict TypeScript. Shared terminology is imported by both
foundation screens. Screens respond to system color scheme; full design/navigation
and selectable theme settings remain later work. No authentication or student data.

Initialized root Git repository with no commit or remote. The Expo generator's
nested Git metadata and unused demo sources were preserved in the ignored
.template-backups directory. They are not part of the app or versioned deliverable.
Unused default assets/native dependencies remain template-provided, pending a
focused design-system pass. No custom attendance features or tests exist yet.

### Commands executed

- Environment inspection, node --version, npm.cmd --version, git --version.
- npm.cmd view expo dist-tags --json and expo-template-default dist-tags --json.
- npx.cmd --yes create-expo-app@latest apps/mobile --template default@sdk-58 --no-install --no-agents-md
- npx.cmd --yes create-vite@latest apps/web --template react-ts --no-interactive
- npm.cmd install (root only); git init.
- npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build:web.
- In apps/mobile: npx.cmd expo install --check.
- In apps/mobile: npx.cmd expo export --platform android --platform ios --output-dir dist.
- npm.cmd run dev:web -- --host 127.0.0.1; npm.cmd run dev:mobile.
- Local HTTP checks for Vite HTML/module and Metro /status.
- npm.cmd audit --json; Git status with a command-scoped safe.directory setting.

### Verification results

- Type checking: PASS for mobile, web and shared.
- Lint: PASS for mobile and web (Oxlint).
- Web production build: PASS.
- Expo dependency compatibility check: PASS (up to date).
- Android and iOS JS/Hermes export: PASS (1293 / 1133 modules).
- Web development server: PASS; HTML and React module returned HTTP 200,
  HTML contains CampusLife title.
- Expo Metro development server: PASS; /status reports packager-status:running.
- Physical Android/iOS, Expo Go compatibility, visual browser/device inspection,
  camera, persistence, offline behavior and native builds: NOT verified.
  Bundling is not evidence of those future features.

Initial failures resolved: unused Expo demo web components had type errors and
missing CSS declarations; archived these unused sources. Windows ANSI encoding
in App.tsx failed lint/build; rewrote as UTF-8. Root npm scripts now forward CLI
arguments correctly. Final checks above passed after fixes.

### Known issues and prerequisites

npm audit reports three moderate findings in the Expo -> @expo/fingerprint ->
minimatch dependency chain (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4).
The offered fix downgrades Expo to SDK 52; it was not applied. Review a compatible
upstream update/targeted fix before release. No critical/high findings were reported.

The sandbox began failing process setup after Git initialization; subsequent
checks ran with approved escalation. Root .git is owned by CodexSandboxOffline,
so the regular user may see Git's dubious-ownership message. Verification used
only a command-scoped exception. To trust this specific repository on this machine,
review it and run:

```powershell
git config --global --add safe.directory 'C:/Church in Sinacaban Files/Systems/CampusLife'
```

This optional persistent Git setting has not been changed by the agent.
No secrets, service-role keys, real student data, migrations, database policies,
cloud backend/web deployment, EAS build or GitHub push were created.

## Original handoff (superseded by updates below)

Run npm.cmd run dev:mobile on the same network as the phone, check that Expo Go
supports SDK 58, and confirm the CampusLife screen on Android/iOS. Review the web
screen with npm.cmd run dev:web. Install native build tools only when needed.
After device acceptance, begin Phase 3 shared domain types, validation and business
rules. Phase 4 database implementation remains explicitly outside this task.

## Mobile configuration repair - 2026-12-03

Reinspection reproduced a root package.json parsing defect: it began with a UTF-8
byte-order mark (EF BB BF), causing standard JSON.parse to fail. npm accepted it,
but Expo Doctor failed workspace lockfile detection. Rewrote the manifest as UTF-8
without BOM and retained its configuration. Expo Doctor then passed 20/20 checks.
This resolves the confirmed configuration defect; the user's unseen phone error
has not been conclusively linked to it.

Checks: root/mobile manifests and lockfile parse successfully; workspace typecheck
and lint pass; Expo install --check reports dependencies up to date; mobile web
export passes. React resolution is 19.3.0 for mobile and 19.3.1 isolated to web;
no duplicate native React installation was identified. Clean-cache Metro started
on a separate diagnostic port 8087 and returned the Android manifest with HTTP 200.
Added dist-web-check/ to ignore diagnostic output. No dependency versions changed.

Restart the regular mobile server with npm.cmd run dev:mobile -- --clear and
rescan its new QR in a compatible Expo Go on the same network. Physical phone
execution remains unverified. If an error persists, capture the exact message and
whether it appears in the terminal or Expo Go before changing SDK versions.
The live mobile web route also rendered successfully (HTTP 200, CampusLife content). Diagnostic Metro was stopped after verification.

## Final Firebase backend decision - 2026-12-03

The user explicitly approved Firebase as final and reported the repaired mobile app
working on their device. This is user-reported confirmation, not an agent-run
Android/iOS test matrix. All original non-backend requirements remain in force.

Current decision: Firebase Authentication, Cloud Firestore, Firestore Security
Rules, Authentication Custom Claims, Cloud Functions, Firebase Hosting and Local
Emulator Suite. SQLite/outbox remains the primary offline mobile architecture.
No paid services, billing linkage or plan upgrade without explicit user approval.
Production Functions require Blaze under current terms; develop locally first.

Repository inspected before changes: no Supabase packages, client integration,
functions, migrations or live deployment existed. Only an obsolete README folder
and environment placeholders required removal. No data migration or npm uninstall
was needed; dependency manifests/lockfile and working app sources are unchanged.
The obsolete backend README/directory were removed after verifying its exact path
and sole content. The original MASTER_REQUEST.txt remains unchanged as an archive;
BACKEND_DECISION.md explicitly overrides its backend/web-hosting requirements.

Updated AGENTS.md, README.md, REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md,
OFFLINE_SYNC.md, SECURITY.md and this progress log. Added BACKEND_DECISION.md and
firebase/README.md. Replaced all three environment templates with demo-project
Firebase placeholders, explicitly unused until integration; added emulator and
local Admin credential artifacts to .gitignore.

Design covers deterministic meeting/student attendance paths, transactional campus/
date meeting reservations, token uniqueness, stable receipts, earliest valid time,
claims plus current assignments/devices, server-controlled audit/snapshots,
query/index planning, versioned recalculation and durable per-campus sync cursors.
Firestore foreign keys/SQL constraints are not assumed. Sensitive fields cannot be
redacted by Rules from an otherwise readable document. Admin SDK authorization
must be separately tested because it bypasses Rules.

No SDK/CLI installed, Firebase project created, emulator started, Functions/Rules/
indexes implemented, deployment attempted or billing changed. Java/Firebase CLI
were not found on PATH during inspection; verify prerequisites in Phase 4. No
production region is chosen; us-central1 in templates is a placeholder to align
with the Functions emulator during future setup, not a deployment decision.

Validation results are recorded below after checks. Next implementation phase:
Phase 3 shared TypeScript domain types, Zod schemas, pure rules and meaningful tests.
Phase 4 then adds emulator configuration, versioned Firestore schema/index/Rules,
Functions and synthetic seed/tests. No later attendance features were added here.

### Firebase revision validation

- npm.cmd run typecheck: PASS for mobile, web and shared.
- npm.cmd run lint: PASS for mobile and web.
- npm.cmd run build:web: PASS.
- Manifest/root lockfile inspection: PASS; no obsolete backend dependencies.
- Reference audit: no obsolete backend requirements/configuration outside archived
  MASTER_REQUEST.txt and the progress log's factual removal history.
- Removed backend directory: confirmed absent; firebase/README.md present.
- No SDK/app source changed, so native bundles were not rebuilt for this docs/config
  revision. Emulator/Rules/Functions tests are not applicable until implementation;
  none were run or represented as passing.

Commands used: repository reads/searches, manifest/lockfile JSON inspection, Java/CLI
PATH detection, safe removal of the sole obsolete README plus empty directory,
workspace typecheck/lint/web build, and final reference/path audit. Firebase official
documentation was checked for Functions billing, Rules, claims, transactions and
emulator behavior. No firebase deploy, project creation, billing or paid-service
commands were executed.

## Phase 3 - shared types, validation, terminology and pure rules

Implemented 2026-12-03, following documentation/repository inspection. This was the
next incomplete roadmap phase. No Firebase, persistence or scanner workflows were
implemented, and mobile/web UI source files remain unchanged.

Completed:
- Added role/classification/status/permission constants and approved sticker sizes.
- Added strict Zod boundary schemas and inferred TypeScript types for campuses,
  student registration/records, meetings, Present attendance, history, explicit
  classification changes, correction commands and authorization evidence.
- Added fail-closed pure role/campus policy including stale role/version, inactive
  profile and revoked-device evidence. This does not authenticate a caller.
- Added current-capture eligibility for campus, active student, meeting and duplicate
  checks; it is not an offline replay acceptance policy or persistence operation.
- Added New/Returning classification, provisional-cache flags, complete-history
  recalculation, canonical duplicate detection and void/cancelled-history exclusion.
- Added historical-snapshot summaries with four cross cells, separate attendance
  entries/unique students and duplicate canonical-row handling.
- Added campus-scoped normalized-name duplicate warnings without automatic merging.
- Added opaque CL1 token shape parsing/formatting, no personal-data fields or token
  generation/rotation. Sticker constants remain 25 x 30 mm / 25 mm QR, alternate
  30 x 35 mm, four-module quiet zone and 6-7 pt name; no QR image/print claim.
- Added explicit Manila date conversion and centralized typed labels/greetings.
- Added 23 synthetic-data domain tests and root npm test/shared lint scripts.

Contracts are documented in SHARED_DOMAIN.md: UTC ISO millisecond timestamps,
UUID normalization, explicit input bounds, 32-byte / 43-character unpadded base64url
QR token shape and deterministic cross-campus same-day meeting UUID tie ordering.
The latter does not permit duplicate same-campus/day meetings. Membership never
changes from attendance frequency; summaries use historical snapshots.

Files added: packages/shared/src/constants/domain.ts; src/validation/schemas.ts;
src/types/index.ts; src/domain/{authorization,attendance,eligibility,students,qr}.ts;
src/utils/dates.ts; tests/domain.test.ts; tsconfig.test.json; docs/SHARED_DOMAIN.md.
Paths under src/tests refer to packages/shared. Updated its public index, terminology,
package/tsconfig and four source-folder READMEs; root package.json/package-lock.json;
AGENTS.md, README.md, REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md, TERMINOLOGY.md,
BACKEND_DECISION.md and this log.

Dependencies: Zod 4.6.7 runtime; tsx 4.23.15, Node 24 typings and Oxlint dev tooling.
Versions are locked at the root. No Firebase SDK/CLI or paid resources were added.
Shared production typechecking has no Node/browser ambient types; tests have their
own Node type configuration. sideEffects=false supports unused-module elimination.

Verification so far:
- npm.cmd test: PASS, 23 tests, zero failures/skips.
- npm.cmd run typecheck: PASS across mobile, web, shared source and shared tests.
- npm.cmd run lint: PASS across mobile, web and shared with no warnings.
- npm.cmd run build:web: PASS after final runtime-source changes.
- Native Android/iOS exports: PASS after final source cleanup; details below.
  Physical-device testing was not performed here.
- npm.cmd audit --omit=dev --json: reports the same three moderate findings in
  Expo/@expo/fingerprint/minimatch; zero high/critical. No forced Expo downgrade.

Initial shared test typecheck failed because Node typings were not selected;
resolved with a separate tsconfig.test.json rather than introducing Node globals
into production shared code. Replaced an intentional control-character regex with
an explicit character check to remove the lint warning. Final checks above passed.

Commands: npm.cmd view zod/tsx versions; npm.cmd install zod@4.6.7 -w @campuslife/shared;
npm.cmd install -D tsx@4.23.15 @types/node@24 oxlint@1.94.0 -w @campuslife/shared;
npm.cmd test; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build:web;
npm.cmd audit --omit=dev --json; mobile npx.cmd expo export for Android/iOS.

Known limits: pure unit tests do not verify Firebase Rules/Functions, JWT signatures,
SQLite/outbox atomicity, restart recovery, cross-device sync, on-phone camera/runtime,
cryptographic token generation, physical QR scanning, imports or print layouts.
canPerform requires trusted server-provided context. Classification recalculation
requires complete canonical history; filtered/local incomplete histories cannot
produce confirmed reports. No billing/cloud changes or real student data.

Next milestone is Phase 4: verify Java/pinned Firebase CLI/Functions runtime,
configure demo-project Emulator Suite, implement backend collection/index/Rules
and trusted Functions foundations with synthetic seeds and separate authorization/
idempotency tests. Keep production deployment and paid services gated by explicit
billing approval; do not proceed into later scanner/student UI/sync phases.

Final native verification: Android and iOS exports both PASS after the last shared
runtime-source/package changes (1396 / 1236 modules). Only NO_COLOR/FORCE_COLOR
terminal-environment warnings appeared; these are not app errors. Bundles are not
physical-device tests. Phase 3 is complete; Phase 4 has not been started.

## Phase 4 - Firebase local backend foundation

Implemented 2026-12-03 after reading instructions, requirements, progress, shared
contracts and backend/security documents. Scope is local backend foundations;
student/meeting/attendance workflows, mobile auth/storage/sync and new UI remain
in their approved later phases.

Completed foundation:
- Firebase config and demo-campuslife default alias; loopback Auth, Firestore,
  Functions and Hosting emulators with no live-project fallback.
- Functions npm workspace with strict TypeScript, bundled shared source, Node 22
  target, Zod input validation and independent current profile/claims/version,
  assignment/device owner/revocation/expiry authorization in transactions.
- getAuthorizedCampus callable and System Administrator createCampusCommand.
  Campus creation reserves UUID/code and commits canonical campus, operation
  receipt, immutable audit, initial sync change/sequence together. Repeated and
  concurrent identical commands return one original result; conflicts roll back.
  These are campus foundations, not attendance synchronization endpoints.
- Default-deny Firestore Rules: current authorization, assigned-campus bounded
  reads, administrator audit access, no client canonical writes, no public student
  data and no client token/receipt/metadata access. List limits are explicit (100).
- Initial Firestore composite indexes and sensitive/unqueried-payload exemptions.
  No deployed-index enforcement is inferred from emulator query success.
- Create-only stable KNHS/SNHS emulator seeds and four synthetic serving-one accounts
  with demo roles/device grants. No students seeded. Rerunning intentionally resets
  demo account authorization, while preserving edited canonical campus records.
- Guarded emulator/seed commands, Windows portable runtime setup with checksum
  verification, and deliberate Hosting/Functions deployment refusal hooks.
- Deterministic attendance/meeting-slot path contract helpers, two unit tests and
  fourteen real emulator integration tests. No full attendance merge implementation.

Files added: firebase.json, .firebaserc; firebase/firestore.rules and
firestore.indexes.json; firebase/functions package/tsconfig, scripts/build.mjs,
scripts/seed.ts, src/{index,environment,paths,authorization,campuses}.ts,
tests/{config,emulator}.test.ts; scripts/{emulators,block-deploy}.mjs and
setup-firebase-runtime.ps1; docs/FIREBASE_DEVELOPMENT.md.
Updated root package.json/package-lock.json, .gitignore, AGENTS.md, README.md,
firebase/README.md, REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md, SECURITY.md,
OFFLINE_SYNC.md, BACKEND_DECISION.md and this log. Web manifest formatting was
normalized; its original React dependency range is retained. Mobile/web screens
and shared domain source are unchanged.

Runtime/dependency verification:
- App Node remains 24.11.1; downloaded portable Node 22.23.5 and Temurin Java
  21.0.13.1+2 for emulators. Machine PATH and execution policy unchanged.
- Pinned Firebase CLI 15.38.0, Admin 14.5.1, Functions 7.4.0; Firebase client 12.19.0 /
  Rules Testing 5.0.2 for Node-compatible emulator tests. Latest client/test major
  required Node 24.12+ and was replaced deliberately, not used with engine warnings.
- Root overrides pin Firebase app 0.16.2, app-compat 0.5.18, database 1.1.5,
  database-compat 2.1.7 and gRPC 1.14.7; lock audit confirms every override applies.
- Functions esbuild 0.28.2 avoids the vulnerable build-server versions. Root React/
  React DOM 19.3.0 anchors preserve native renderer resolution; web stays isolated
  at its original 19.3.1 range. Expo/RN/Vite versions remained unchanged.

Recovery incident, resolved:
An attempted PowerShell Move-Item dependency backup traversed npm workspace
junctions and moved workspace source into the ignored backup. The command was
stopped; source/assets were copied back without deleting existing files. All 84
backed-up source/asset files were byte-verified after restoration. Symlink-aware
copying restored dependencies/links. No source or asset loss was identified.
The old npm also failed internally while reconciling overrides and stale tree state;
a clean lockfile was resolved in an isolated ignored folder with npm 11.21.3, then
installed using workspace-aware npm ci. Backups remain ignored for recovery. Added
repository instructions prohibiting recursive PowerShell node_modules moves.
Final builds/tests, rather than the failed intermediate install attempts, establish
current status. No user secrets or real student data were involved.

Test results are finalized below after the last emulator run. Earlier runs passed
13 tests; adding the malformed-bearer assertion exposed an incorrect expectation
of HTTP 401. The Functions emulator fabricates an auth context for that value;
independent device/profile authorization rejects it with HTTP 403 PERMISSION_DENIED.
The test now asserts this exact rejection and valid-login/wrong-campus behavior.
This is not production JWT signature verification. No authorization was weakened.

Known limits / release issues:
- Final npm audit reports 18 findings (17 moderate, one high in Firebase CLI's tar
  dependency, zero critical/low). The gRPC high findings were patched. A forced
  major tar/CLI/Expo downgrade or unrelated override was not applied. Review/update
  these tooling dependencies before a production release; this local foundation
  is not certified production-ready. No untrusted archives are processed by APIs.
- Emulator tests do not prove production IAM, quotas, deployed indexes, JWT signing,
  App Check, auth/device enrollment or local student-data protection.
- No real Firebase project, login, deploy, billing attachment/upgrade, paid service,
  student data, camera/QR printing or device attendance persistence was created.
- Secure user sign-in/offline leases and device claim issuance remain Phase 6.
  Synthetic fixture claims/24-hour grants are not the approved production policy.
- Attendance ingest/deduplication, classification correction jobs and full outbox
  sync are later milestones, despite deterministic path and transaction foundations.

Next: Phase 5 mobile navigation/design system. Keep the existing app usable while
adding its approved navigation and theme/accessibility foundation; do not silently
move to attendance scanning, registration or multi-device sync features.

### Phase 4 final verification

- npm.cmd test: PASS - 23 shared domain + 2 backend unit tests (25 total).
- npm.cmd run test:firebase: PASS - 14 integration tests, zero failures/skips.
  Includes Hosting HTTP 200, unauthenticated/forged/stale claims, campus restrictions,
  direct-write denial, revoked/expired devices, independent Admin-service policy,
  repeated/concurrent campus commands, unique code rollback, seed preservation,
  Auth login/callable transport and wrong-campus callable rejection.
- npm.cmd run typecheck: PASS - all four workspaces, including integration tests.
- npm.cmd run lint: PASS - mobile, web, shared and Functions; no lint warnings.
- npm.cmd run build:web and build:functions: PASS.
- Mobile expo install --check: PASS; Android/iOS JS exports PASS (1396/1236 modules).
  No physical phone testing performed in this phase.
- npm.cmd ls --depth=0: PASS. JSON configuration parsing and locked compatibility
  overrides: PASS. Native React resolves to 19.3.0; web keeps isolated 19.3.1.
- Final audit: 18 findings (17 moderate, one high tar tooling finding, zero critical).
- Emulators stopped automatically after tests. Normal startup smoke check follows.

Commands executed include npm view/install/audit/audit fix (non-force only),
checksum-verified portable runtime setup, isolated lockfile resolution and npm ci,
workspace tests/typecheck/lint/builds, test:firebase, emulators:start, Expo dependency
check/native exports and config/workspace/reference audits. Failed intermediate
checks/recovery are documented above. No firebase login, project creation, deploy,
billing or paid-service commands were run.
Normal startup smoke verification: PASS. emulators:start reported all four emulators
ready, with Emulator UI at 127.0.0.1:4000. seed:firebase successfully created only
synthetic demo campuses/accounts. Emulator UI and Hosting both returned HTTP 200.
The verification session was stopped after these checks. Phase 4 local backend
foundation is complete; Phase 5 has not been started.

## Phase 5 - mobile navigation and design system

Implemented 2026-12-03 after reviewing instructions, requirements/progress and the
existing two-route mobile scaffold. Scope is presentation/navigation only; backend
Functions/Rules and domain behavior remain preserved.

Completed:
- Expo Router Home, Students, Scan, Meetings and More tabs with prominent Scan,
  measured tab-bar height, safe-area-aware layout and back navigation.
- Appearance, About and unknown-route recovery screens; generic error/retry and
  loading UI components. No raw exception messages shown to the user.
- Forest-green/warm-gold design tokens, reusable themed cards/buttons/text/badges/
  menu rows/empty states and local SVG line icons. No fake or generated QR image.
- Live System/Light/Dark theme changes across the UI; System follows the device.
  Choice is session-only and explicitly described in the Appearance screen.
- Centralized mobile copy/terminology and neutral greeting; explicit unknown counts,
  unprepared cache/sync/network states and disabled future feature actions.
- No real/sample student records or fake role/campus selection. Administrative menus
  are withheld. No camera permission, registration, meeting mutation, DB/outbox,
  Firebase client auth or attendance sync was introduced.
- Three pure theme tests and five headless-browser interaction tests. Screenshot
  previews were visually inspected at 390 px (light/dark/appearance) and 320 px (More).

Files added: apps/mobile/src/theme/{tokens,theme-provider}.tsx/ts;
src/components/{icon,ui,screen,tab-bar,menu-row}.tsx;
src/app/(tabs)/{_layout,index,students,scan,meetings,more}.tsx;
src/app/{settings,about,+not-found}.tsx; tests/{theme.test.ts,mobile.e2e.ts},
playwright.config.ts and tsconfig.test.json. Updated root mobile layout and replaced
the old root index route with the tab-group index (same Home URL).
Added packages/shared/src/constants/mobile-copy.ts and its public export.
Updated mobile package/tsconfig, root scripts/lockfile, .gitignore, AGENTS.md,
README.md, REQUIREMENTS.md, ARCHITECTURE.md, TERMINOLOGY.md,
FIREBASE_DEVELOPMENT.md, this log and new MOBILE_UI.md.

Added react-native-svg 15.16.0 using Expo's SDK compatibility resolver; added mobile
test tooling tsx/Node typings and Playwright 1.65.2. Browser tests use installed
headless Edge with isolated contexts, not personal browser profiles. No system
browser/runtime settings, Firebase deployments or billing settings changed.

Initial browser verification exposed real issues and was not counted as passing:
SDK 58 custom tab bars use emitter/navigateToTab rather than the older navigation
prop; generated typed routes needed refresh; SVG native accessibility props leaked
onto web DOM; web needed explicit aria-selected/aria-checked states; custom bar
height needed reporting/non-shrinking layout; tests could click SSR markup before
client hydration. Corrected these, marked interactive modules as client components,
used the SDK anchor setting and added an effect-based test readiness marker. No
unchecked casts or arbitrary sleeps bypass these checks. Five subsequent browser
tests passed; final results after small accessibility/layout refinements follow.

Limits: physical Android/iOS testing, large-font/screen-reader/system-bar checks and
forced render-error retry are not verified. Theme persistence and real authorization
remain unimplemented. Default native launcher/splash art is not final release
branding. SVG UI icons do not change compact sticker requirements. Backend emulator
tests were not rerun because no backend behavior changed; previous Phase 4 results
remain historical evidence, not new UI verification.

Next milestone: Phase 6 Firebase authentication, real roles/campus/device evidence,
secure credential persistence and bounded offline authorization. Continue to use
emulators and preserve unsynchronized work when authorization later expires. Do not
start scanner, registration, reports or attendance sync out of phase.

### Phase 5 final verification

- npm.cmd run test:mobile:web: PASS, all 5 browser scenarios (25.3 seconds on
  the final isolated run). Screenshots visually checked in light/dark at 390 px
  and More at 320 px. These are browser results, not phone results.
- npm.cmd test: PASS, 28 tests (3 mobile theme, 23 shared, 2 backend unit).
- npm.cmd run typecheck: PASS across all four workspaces and mobile test types.
- npm.cmd run lint: PASS across all four workspaces, no lint warnings.
- npm.cmd run build:web: PASS, 123 modules.
- Expo dependency compatibility check: PASS. Android/iOS JS exports: PASS
  (1525/1364 modules), before the final web-only output setting change.
- No backend integration rerun, deployment, billing change or real student data.

A later browser run overlapping native compilation intermittently failed waiting
for client startup (two scenarios failed; three passed). The scaffold server web
output also produced asynchronous development module-loading errors. Changed
apps/mobile/app.json web.output from server to single for the mobile browser
preview and reran browser checks separately from native exports: all five passed.
This is client rendering for the Expo preview; the Vite administration app and
Firebase backend are unchanged. It is not evidence of a general Metro fix under
concurrent development servers. MOBILE_UI.md records the serial verification setup.
Additional affected files: apps/mobile/app.json and apps/mobile/README.md.

Phase 5 is complete within its presentation scope. Known limits remain as listed
above: session-only appearance, unavailable future data actions, and physical-device
and assistive-technology QA outstanding. Next authorized milestone requires an
explicit Phase 6 request. The dedicated browser preview was stopped after checks.

## Phase 6 - authentication, roles and bounded offline authorization

Authorized 2026-12-03. Read README, instructions, requirements, security/offline and
backend contracts before implementation. Scope: serving-one sign-in and authorization;
no student, meeting, scanner, SQLite/outbox or sync implementation.

Implementation and policy details are in AUTHENTICATION.md. Final checks are in
progress; do not interpret this entry as passing device or release verification.

Implemented Phase 6 scope:
- Shared validated 24-hour SessionGrant and pure expiry/rollback policy; shared
  Serving One Account copy and role labels. This deliberately selects a stricter
  duration than the previously proposed maximum seven days.
- New @campuslife/auth-client workspace: fail-closed emulator configuration, Firebase
  Auth REST bootstrap/custom-token exchange/refresh, callable session commands,
  serialized session state, action-time role/campus policy, in-memory browser store
  and atomic two-bank chunked secure-storage adapter. No passwords/ID/custom tokens
  are persisted; no Firebase SDK cache or SQLite/outbox substitution.
- Server enrollment generates a per-device UUID and custom token rather than
  changing a global device claim. Refresh rechecks current Firebase identity,
  profile/version, active campus assignments and unrevoked device transactionally.
  Security audit events are server-only. Existing campus callable entry points
  now also check disabled/revoked Firebase identity.
- Mobile Account route in More with real sign-in, selected authorized campus, role,
  expiry, online verification and device sign-out; Home shows session status.
  Native persistence uses Expo SecureStore with no plaintext fallback. Web Account
  panel uses memory-only sessions and no offline authorization.
- All data feature actions remain unavailable. Auth never opens or clears SQLite.
  Offline sign-out removes credentials, while remote revocation waits for network
  or grant expiry. Browser contexts are isolated and synthetic fixtures only.

Modified/new file groups:
- packages/shared/src/domain/sessions.ts, src/index.ts and constants/mobile-copy.ts.
- packages/auth-client/{package.json,tsconfig.json,src/index.ts,src/chunked-store.ts,
  tests/session.test.ts}.
- firebase/functions/src/{sessions,index}.ts, scripts/seed.ts,
  tests/emulator.test.ts and package.json. Rules/index files were preserved.
- apps/mobile/src/auth/{auth-provider.tsx,credential-store.ts,credential-store.web.ts},
  src/app/{account,_layout}.tsx and (tabs)/{index,more}.tsx; app.json/package.json,
  .env.example, playwright.config.ts, playwright.auth.config.ts, tests/auth.e2e.ts.
- apps/web/src/{Account,App}.tsx, App.css, .env.example and package.json.
- Root scripts/lockfile, AGENTS.md, README and docs/{AUTHENTICATION,REQUIREMENTS,
  ARCHITECTURE,DATABASE,OFFLINE_SYNC,SECURITY,MOBILE_UI,SHARED_DOMAIN,
  FIREBASE_DEVELOPMENT,DEVELOPMENT_PROGRESS}.md.

Intermediate verification findings, not passing claims:
- Web's erasableSyntaxOnly compiler setting rejected parameter properties in the
  new class; replaced them with explicit fields. Removed one effect lint warning.
- A forged bearer request is now rejected earlier as UNAUTHENTICATED (401), rather
  than the previous downstream PERMISSION_DENIED (403); corrected its exact test.
- One overlapping cold-start run exceeded the original 15-second client timeout
  and correctly fell back offline. Bounded timeout is now 30 seconds for local
  Functions; the subsequent full integration run passed 15/15.
- Initial real browser auth tests exposed an unbound browser fetch receiver. Bound
  transport to globalThis and added a regression test. The failure was not counted
  as passing; final browser results follow.

Browser follow-up: web sign-in passed after the transport fix. The mobile test then
found an ambiguous text locator because the anchored Home also shows session status;
scoped checks to accessible heading/status roles. Both real account browser tests
then passed (2/2), followed by all five existing navigation/theme scenarios (5/5).
Visually inspected synthetic account screenshots for mobile preview and web.

### Phase 6 final verification and remaining limits

- Unit tests: 40 PASS (3 mobile theme, 12 auth policy/state/storage, 23 shared,
  2 backend). Final auth tests include global fetch binding, native storage commit
  failure, Unicode-safe chunks, known-denial persistence, expiry and clock rollback.
- npm.cmd run typecheck: PASS across all five workspaces and test source types.
- npm.cmd run lint: PASS across all five workspaces, no lint warnings.
- npm.cmd run build:web: PASS, 127 modules. Functions build: PASS via emulator
  launcher before the successful integration run and normal browser-test startup.
- npm.cmd run test:firebase: PASS, 15/15 integration tests, no skips. Includes
  actual password/custom-token/refresh flow, Rules access with real device token,
  wrong-campus denial, custom-session enrollment denial, simultaneous devices,
  restart, independent revocation, removed assignment, stale version and disabled
  account, in addition to preserved Phase 4 policy/transaction coverage.
- npm.cmd run test:auth:web: PASS, 2/2 real account browser tests (11.1 seconds);
  npm.cmd run test:mobile:web: PASS, existing 5/5 scenarios (20.7 seconds).
- Expo install --check: PASS. Android/iOS JS exports: PASS (1533/1372 modules).
  No physical phone, SecureStore OS lifecycle, native restart or screen-reader QA
  was performed; mocked key-value adapter tests are not native storage proof.
- expo-secure-store 58.0.3 and config plugin added. An initially installed but unused
  expo-crypto direct dependency was removed. Existing backend/React pins preserved.
- JSON/BOM and workspace lock-entry inspection: PASS. Workspace dependency inspection
  PASS using cached npm 11.21.3 CLI directly. Older npm 11.6.3 ls and npx bootstrap
  crashed in Arborist ruleset handling; no dependency folders were moved/deleted and
  no machine npm/PATH settings changed.
- Current full dependency audit: 18 advisories (17 moderate, 1 high, zero critical).
  No forced fixes or breaking dependency updates were applied; release review remains.
- Preview servers and emulators stopped; checked their ports were no longer listening.
  No production login, deploy, paid service, billing change or real student data.

Session credentials remain sensitive. Offline grant expiry does not remotely revoke
a copied Firebase refresh credential: it can renew online until server revocation.
No immediate offline revocation, hardware trusted clock, compromised-device defense,
SQLite encryption, device approval/rate limiting or production readiness is claimed.
Auth preserves future pending work by never opening/clearing a domain database;
actual outbox recovery is unverified until the SQLite phase exists.

Phase 6 local authentication/authorization milestone is complete. Next recommended
step is Phase 7 student management and explicit classification/history workflows,
with current campus/role checks at every entry point. Keep real student data out
until device/local-data protection and release security review are completed.

Final transport review kept the bounded timeout active through response-body parsing,
not just receipt of headers. Auth unit/type/lint checks and the web build were
rerun after that change. No protocol or authorization-policy change was made.

## Phase 7 - student management and classification history

Authorized 2026-12-03 as the next phase. Read current instructions, README,
requirements/progress, security/offline/database/auth contracts and master student
requirements before changes. Firebase remains final, emulators/demo data only.

Implemented mobile Campus Students UI, strict shared command/view/query/history
contracts and server registration/edit/archive/classification/list/history commands.
Current permissions are independent of UI checks. Duplicate names warn and require
explicit separate-record confirmation; never merge automatically. Commands use
optimistic versions, stable operation receipts, private token reservation, immutable
audit and atomic campus change sequences. Classification history records initial
state and reasoned changes with server-effective time and monotonic student version;
no existing attendance snapshots are modified.

Offline registration is an approved Phase 7 requirement. Implemented only the
necessary registration-specific SQLite schema/atomic outbox now, not the Phase 10
attendance store or Phase 11 sync engine. Native registration saves locally first
even online; explicit submission refreshes current authorization. Browser preview
registration is online-only. No SQLite encryption/device QA or real-data readiness
is claimed. See STUDENT_MANAGEMENT.md for complete behavior, limits and recovery.

Intermediate verification findings (not counted as passes):
- First TypeScript run found an indirect optional-grant narrowing error; made the
  guarded workspace identity explicit.
- SQLite reopen/duplicate-approval test exposed raw-versus-canonical JSON key-order
  mismatch. Normalize command payloads before comparing; retries retain stable IDs.
- First emulator run was 18/19: sequence assertion found an incomplete synthetic
  fixture (a change row existed without matching sync_metadata). Fixture now models
  both, and all 19 later passed. A second overlapping development run hit a
  Functions reload/startup timeout; repeated with stable source and no Metro compile.
- Inspection of installed Expo SQLite showed its exclusive helper opens a new
  connection; foreign_keys PRAGMA is connection-local. Use one dedicated configured
  connection with serialized reads/writes and explicit BEGIN IMMEDIATE transactions
  instead. The same serialization/SQL runs in Node SQLite tests.
- Removed a test cleanup lint warning while keeping explicit absolute temp-target
  verification before recursive cleanup. No node_modules moves or destructive
  dependency recovery performed.

Current verified checks: 19/19 emulator tests and initial 45 unit tests passed;
all six workspace types/lint passed; existing five UI scenarios passed. Additional
command-denial invalidation regression test and final workflow checks follow.

Browser workflow verification: the leader and Serving One scenarios both passed
against real emulators. Visual inspection then found an empty-string React Native
View warning that pageerror checks missed. Changed empty-message conditions to
booleans and added console text-node error coverage; rerun passed without that
warning. History is displayed in Manila time and filter/classification choices
expose pressed/selected state. Recovery text explains user actions, not operation-ID
implementation details. Final browser results follow.

Security follow-up: canonical student requests refresh authorization online. A
401/403 command denial between refresh and transaction invalidates the cached grant;
validation/version conflicts retain credentials and pending work. Added a regression
test. Cached student UI may stay mounted during a refresh only if the underlying
grant remains usable; an expired grant cannot reveal saved drafts during restore.
New mutations still require the action-time canAccess check.

Modified/new files for Phase 7:
- packages/shared/src/domain/{students,student-management}.ts and src/index.ts.
- packages/student-client/{package.json,tsconfig.json,src/index.ts,
  src/registration-queue.ts,tests/contracts.test.ts,tests/queue.test.ts}.
- packages/auth-client/src/index.ts and tests/session.test.ts.
- firebase/functions/src/{students,index}.ts, package.json, tests/emulator.test.ts
  and firebase/firestore.indexes.json. Firestore Security Rules preserved.
- apps/mobile/src/students/{student-screen.tsx,queue.ts,queue.web.ts},
  src/app/(tabs)/students.tsx, src/components/ui.tsx, app.json, package.json,
  playwright.students.config.ts and tests/students.e2e.ts.
- Root package scripts/lockfile, AGENTS.md, README.md and docs/{REQUIREMENTS,
  ARCHITECTURE,DATABASE,OFFLINE_SYNC,SECURITY,MOBILE_UI,AUTHENTICATION,
  FIREBASE_DEVELOPMENT,SHARED_DOMAIN,STUDENT_MANAGEMENT,DEVELOPMENT_PROGRESS}.md.
No Vite student administration UI, attendance schemas, scanner or full sync added.

Visible Home/Students copy was reconciled with Phase 7 so it no longer claims
student registration is unavailable. Added constants/mobile-copy.ts to the modified
shared files above. Attendance readiness counts remain unknown; registration drafts
are not a downloaded attendance cache.

### Phase 7 final verification

- npm.cmd test: PASS, 47 tests (3 mobile theme, 13 auth/state/storage, 23 shared
  domain, 6 student contracts/real-SQLite tests, 2 backend guards). Node 24 emits
  its experimental SQLite warning; these are desktop-engine tests, not Expo bridge
  or physical-device tests. Foreign keys, concurrent idempotent local saves,
  interrupted-write rollback, reopen, namespaces, matching receipts and unknown
  future schema fail-closed behavior are checked.
- npm.cmd run typecheck / lint: PASS across all six workspaces; no lint warnings.
- npm.cmd run build:web: PASS, 128 modules. Functions build: PASS via emulator
  launcher before the successful full suite and browser setup.
- npm.cmd run test:firebase: PASS, all 19 integration tests, no skips (84.0 s).
  Student coverage includes concurrent idempotent registration, token reservation,
  duplicate warning/explicit separate save, field removal, classification history,
  wrong campus/role/reason, stale versions, archive preservation, unchanged
  attendance snapshots, filtered pagination and unique mutation sequences.
- Student browser workflows: PASS 2/2, final run 17.5 s with console text-node
  warning checks. Existing auth browser checks: PASS 2/2 (25.4 s). Existing mobile
  navigation/theme/recovery: PASS 5/5 (21.4 s). Nine browser scenarios total.
  Visually inspected synthetic classification history after correcting the warning
  and Manila time display; screenshot artifacts are ignored diagnostic files.
- Expo dependency compatibility: PASS. Android/iOS JS exports: PASS, 1576/1415
  modules. No Android/iOS device runtime, phone restart, actual native SQLite
  failure/reconnect, font scaling or screen-reader tests were performed.
- Added Expo-matched expo-sqlite 58.0.18/config plugin and expo-crypto 58.0.9.
  Workspace dependency resolution: PASS using cached compatible npm 11.21.3.
  JSON parsing/BOM checks and new workspace lock entry: PASS. Existing React and
  backend compatibility pins preserved. Root install audit reports 18 advisories
  (17 moderate, 1 high); no forced upgrades or security-fix claims. Compatible npm
  also warned about four existing install-script allowlist entries; actual builds
  passed, and no machine-level script policy was changed.
- Preview/emulator processes stopped; their task ports were checked not listening.
  No live Firebase project, deploy, billing change, paid services or real student
  seed/record creation was performed.

Known limits: synthetic data only, unencrypted SQLite, no device/backup/reinstall
verification, no full campus offline directory, automatic sync/backoff, QR rendering,
attendance, historical backdating/recalculation, web dashboard or exports. A pending
native draft gets a canonical permanent token only when submitted; Phase 8 owns
offline printable QR generation/printing. Server-confirmed registration is distinct
from local pending status. Data retention/cleanup and manual conflict recovery remain
future work; no auth path deletes these local registration rows. Future SQLite
attendance migrations must preserve this registration database/outbox.

Phase 7 is complete within this documented local development scope. Next recommended
phase is Phase 8 permanent QR generation and compact 25 x 30 mm sticker printing,
reusing existing permanent tokens and protecting classifications. Do not start
meetings, scanning, full synchronization or deploy without their separate phase.

## Phase 8 - permanent QR generation and compact stickers

Authorized 2026-12-03. Read instructions, README/progress, approved print requirements
and existing QR/student/auth/storage contracts before changes. Applied the PDF
skill for rendered-artifact verification. Implementation remains emulator-only.

Implemented real qrcode-generator 2.0.4 symbols, local vector HTML/SVG A4 sheets,
individual PNG export with explicit 600-DPI metadata and native print/PDF/share
adapters. Default 25 x 30 mm (56 per sheet), alternative 30 x 35 mm (42 per sheet),
large square QR area, at least four white modules (five actual for trim tolerance),
centered 6-6.5 pt name, black/white and outside cutting guides. No logo, campus,
grade, contact or membership appears on stickers or inside QR payloads. Names wrap
and overflow blocks output; neither QR area nor name text is silently reduced.

Canonical QR retrieval keeps existing tokens. Authorized reasoned replacement is
transactional, versioned, audited and idempotent, revoking the old registry entry.
New offline drafts persist one CSPRNG token with draft/outbox and upload the same
identity. Schema 2 migration preserves v1 bytes/IDs; legacy uncertain submissions
require online recovery rather than assigning a potentially conflicting identity.
Confirmed print caches are UID/campus-scoped, versioned and paged; pending codes
are labelled provisional and disconnected caches potentially stale. No full sync
worker/global immediate revocation or attendance scanner is claimed.

Intermediate checks not counted as final passes:
- Initial types needed regenerated Expo routes for /qr. Installed WebView's
  default generic P=undefined collapsed props to never under strict TS; instantiate
  its documented generic explicitly with an empty extra-props type, without casts.
- First artifact run produced a default PDF but script globals collided when the
  same test window generated the alternative. Scoped preview runtime in an IIFE.
- PDF paper-size assertion exposed Chromium A4 rounding (~0.11 mm width), not QR
  scaling. Verifier now separates <0.2 mm paper rounding from <0.05 mm actual vector
  symbol scale and checks minimum name font/white margins independently. Added an
  extra quiet module for trimming tolerance, without changing sticker/QR area.
- Canvas PNG defaults could imply screen resolution. Replaced pHYs resolution
  metadata with 600 DPI and verified it independently, not just pixel dimensions.
- Available Poppler renderer was absent. Installed workspace-local PyMuPDF 1.26.7,
  pypdf 7.2.0, zxing-cpp 3.2.1 and NumPy 2.5.5 under ignored .tools/pdf-python.
  Cancelled a newer renderer's optional AI/layout dependency stack before install;
  no product Python dependency or machine-wide package change.

Verified so far: all 23 emulator integration tests, 53 initial unit tests, strict
type/lint checks, app QR workflows and PDF generation. Independent decoder matched
16 synthetic PDF/PNG payloads including actual downloaded pre/post-replacement
images. Added one further cache-pagination test (final unit total 54). Final
regression/native results and modified-file list follow.

Physical 25 x 30 mm printing/camera acceptance, native WebView/print/share/restart,
OS file lifecycle and distributed offline revocation remain unverified. This is
local implementation/verification, not completion of physical release acceptance.

### Phase 8 modified files

- packages/shared/src/domain/{qr-print,student-management}.ts and src/index.ts.
- New packages/qr-print/{package.json,tsconfig.json,src/index.ts,tests/print.test.ts}.
- packages/student-client/src/{index,registration-queue}.ts and tests/queue.test.ts;
  packages/auth-client/src/index.ts.
- firebase/functions/src/{qr,index,students}.ts and tests/emulator.test.ts.
  Firestore Rules/index declarations and deployment guards preserved.
- apps/mobile/src/qr/{selection.ts,print-preview.tsx,print-preview.web.tsx,
  replace-panel.tsx}, src/app/{qr,_layout}.tsx, src/app/(tabs)/more.tsx and
  src/students/student-screen.tsx; mobile package.json/app.json.
- apps/mobile/tests/{qr.e2e,print-artifacts.e2e}.ts and
  playwright.{qr,print}.config.ts; root package scripts/lockfile and .gitignore.
- scripts/verify-qr-artifacts.py; ignored diagnostic PDFs/PNGs/fixtures and the
  synthetic sample output/pdf/campuslife-synthetic-stickers.pdf.
- AGENTS.md, README.md and docs/{REQUIREMENTS,ARCHITECTURE,DATABASE,OFFLINE_SYNC,
  SECURITY,MOBILE_UI,AUTHENTICATION,FIREBASE_DEVELOPMENT,SHARED_DOMAIN,
  STUDENT_MANAGEMENT,QR_STICKERS,DEVELOPMENT_PROGRESS}.md.

### Phase 8 final verification

- npm.cmd test: PASS, 54 tests (3 theme, 13 auth/storage, 4 QR print, 23 shared
  domain, 9 student/SQLite and 2 backend guards). Includes exact base64url encoding,
  stable real matrices, escaped names, physical layout, v1 preservation, scoped
  cache versioning/pagination and stable offline token across reopen/confirmation.
- npm.cmd run typecheck / lint: PASS across all seven workspaces; no lint warnings.
- npm.cmd run build:web: PASS, 129 modules. Functions build: PASS before the
  successful integration suite and real browser workflow startup.
- npm.cmd run test:firebase: PASS, all 23 integration tests, no skips (52.3 s).
  Covers QR minimal DTO/access, token stability, role/campus denial, reason/version,
  concurrent single replacement, immutable history, old mapping revocation, offline
  token preservation, collision rollback and archive/batch bounds, plus all prior
  student/auth/Rules/transaction checks.
- Browser tests: PASS 13 total: QR workflows 2/2 (13.7 s), print artifacts 2/2
  (final 5.2 s), student workflows 2/2 (31.3 s), auth 2/2 (15.3 s), mobile
  navigation/theme/recovery 5/5 (13.4 s). Real PNG downloads and server replacement
  were exercised; no physical OS printer/share success was asserted.
- Independent PDF/image verification: PASS, 16 payload decodes. Verified every
  two-page sample in both sizes, vector-only QR graphics, name font bounds, A4
  rounding tolerance, actual symbol scale, white quiet margins, PNG dimensions and
  explicit 600-DPI metadata. Downloaded pre/post replacement tokens matched their
  authorized responses and differed after replacement.
- Visually inspected latest rendered PDF pages 1 and 2 for both formats, including
  Latin/accents and Chinese sample names, and individual PNG/app workflow screenshots.
  Sample codes are synthetic fixtures, not live registered student identities.
- Expo install --check: PASS. Android/iOS JS exports: PASS, 1614/1453 modules.
  No physical Android/iOS runtime, native WebView/print/share/restart or camera test.
- Added qrcode-generator 2.0.4; Expo-matched expo-print 58.0.9, expo-sharing 58.0.24,
  expo-file-system 58.0.16 and react-native-webview 14.0.1. Workspace ls: PASS using
  cached compatible npm 11.21.3. JSON/BOM, lock entry and sample PDF checks: PASS.
  Existing React/Firebase pins preserved. Install audit remains 18 advisories
  (17 moderate, 1 high); no forced fixes or production security claims.
- Preview/emulator servers stopped and their task ports checked not listening.
  No project creation, deployment, paid-service activation, billing change, real
  student records or personal QR payloads were used.

Phase 8 software implementation is locally verified. Physical sticker/camera
acceptance remains open: print the synthetic sample at 100%/actual size, measure
25 x 30 mm/quiet margins, and test intended phones/stock/light before finalizing
the default for real use. Native print/share/storage, extremely long-name handling,
unencrypted caches/files, export retention and distributed offline revocation are
explicit release limits. Names that do not fit either approved size remain blocked.
No full sync worker, meeting or attendance scanner feature was implemented.

Next recommended step: physical Phase 8 acceptance, then Phase 9 Campus Meeting
management as the next separately authorized software milestone.


## Phase 9 - Campus Meetings local implementation and verification

Resumed verification on 2026-12-04 after the previous runner stalled. Read README,
this log and the approved requirements before changes. No scanner/sync phase was
started. Firebase remains emulator-only; no real student data, deployment, billing
upgrade or paid resource activation.

Implemented strict shared meeting commands/results, title and lifecycle management,
current-authorized callables, one campus/Manila-day reservation, immutable audit,
receipts and atomic change-feed sequencing. Competing setup UUIDs produce explicit
canonical conflicts. Cancelled meetings are terminal and retain their date slot.
Queries have bounded status/date filters and stable date/ID cursors. Existing
status/meetingDate composite index is reused; no production performance claim.

The mobile Meetings tab replaces its scaffold with role/campus-scoped management,
prepared selection, QR/text setup sharing, and native provisional setup/import.
Native SQLite uses a separate meeting_schema=1 within the existing student database,
preserving student_schema=2 and QR/student tables. Draft/outbox commit atomically;
explicit canonical acceptance retains the original draft, stores an alias, completes
the setup outbox and remaps selection. Browser preview remains online-only with
memory selection. Submission is manual; there is no full sync worker or attendance
capture/remapping. Home displays selected meeting title without invented counts.

Verification resumed with all 59 existing/new unit tests, strict TypeScript and
lint passing. Added one real SQLite close/reopen test (meeting package now 6 tests,
combined total 60); that test plus meeting-package type/lint checks passed. It
checks durable operation identity and provisional selection, not Expo device behavior.

- Firebase emulator integration: PASS, all 26 tests, no skips (100.3 s), including
  concurrent same-date creation, idempotent receipts/payload mismatch rejection,
  lifecycle/version/terminal cancellation, date/status pagination and access denial.
- Web build: PASS (130 modules). Functions build: PASS. Initial build commands used
  the mobile working directory and lacked root scripts; rerun successfully at root.
- Android/iOS JS exports: PASS (1620/1459 modules). This is not native runtime proof.
- Meeting browser workflow: first run reached cancellation but failed an ambiguous
  test locator matching both filter and record status. Scoped it to the meeting
  card and isolated fixture title/date across runs. Rerun PASS, 2/2 (20.7 s).
- Rendered setup QR screenshot: independently decoded by zxing-cpp and matched the
  displayed CLM1 text. Visually inspected the mobile setup screen. No physical
  camera, printer, share dialog completion or native restart claim.

Modified Phase 9 files: packages/shared/src/domain/meeting-management.ts and export;
new packages/meeting-client package, storage and tests; auth-client callable
allowlist/cache visibility helper; firebase/functions/src/meetings.ts/index.ts and
emulator tests; mobile src/meetings, app root, Meetings/Home tabs, Body selectable
prop, meeting browser config/tests; root/mobile/functions package manifests and
lockfile. Documentation: README and docs/CAMPUS_MEETINGS, REQUIREMENTS, ARCHITECTURE,
DATABASE, OFFLINE_SYNC, SECURITY, MOBILE_UI, SHARED_DOMAIN, FIREBASE_DEVELOPMENT and
this progress log. AGENTS.md requirements were preserved.

Known limits: physical native SQLite/secure-store/restart/share and two disconnected
phones remain unverified; remote closure/revocation cannot be known offline; local
caches are unencrypted; pending setup UI exposes the first 100 unresolved entries
(resolution reveals later retained entries). No general sync or attendance rows.
Phase 8 actual-size 25 x 30 mm sticker/phone-camera acceptance remains pending.
Previously reported dependency advisories are unresolved; no force-fix was applied.
See CAMPUS_MEETINGS.md for detailed contracts and recovery boundaries.


### Phase 9 final verification (2026-12-04)

- Strict TypeScript and lint: PASS, all eight workspaces, after final test changes.
- Unit coverage: 60 distinct tests passed (full 59-test run, then the 6-test meeting
  suite including the added close/reopen persistence case). No skipped tests.
- Browser verification: PASS, 15 tests total: meetings 2, navigation/theme/recovery 5,
  authentication 2, students 2, QR workflows 2 and print artifacts 2. Authentication
  initially failed only because its second preview on 8088 was absent; after
  starting that prerequisite the full auth suite passed (15.2 s).
- Independent setup QR decoder: PASS, exact displayed payload match. Screenshot
  inspection: PASS for narrow mobile setup screen. Synthetic artifacts are ignored.
- JSON/BOM parsing and meeting workspace lock entry: PASS. No dependencies added
  during this verification turn and no dependency remediation was attempted.

Phase 9 software is locally verified within these limits. Next recommended step:
physical Phase 8/9 device acceptance, then separately authorize Phase 10 SQLite
attendance/scanner development. Keep full synchronization in Phase 11. Never infer
physical reliability or disconnected-device convergence from these desktop checks.

Expo install --check: PASS (dependencies up to date). Task-started mobile/web
previews and demo emulators were stopped; ports 8087/8088/8080/9099/5001 were
checked not listening. The pre-existing separate Expo preview was left untouched.


## Phase 10 - native SQLite attendance and scanner implementation

Authorized by the user's proceed instruction after Phase 9 local verification.
Read README, this log, REQUIREMENTS, offline/security and scanner master contracts.
Only Phase 10 is implemented: no attendance upload, sync worker, server merge,
web administration or report/import phase was started. Firebase remains final,
demo-emulator-only, with no deployment, billing change or real student records.

### Implemented behavior

- @campuslife/attendance-client owns indexed student/token cache, attendance reads,
  local classification/summary and atomic attendance/outbox persistence. Separate
  attendance_local_schema=1 preserves student_schema=2, meeting_schema=1, drafts
  and QR caches in the existing SQLite database. Unknown future schemas fail.
- Capture reads current SQLite meeting selection and snapshots, validates CL1,
  campus/active/open/duplicate state and bounded authorization, then commits both
  record and stable operation before success. No network call gates capture.
- Local owner/campus/meeting/student uniqueness and alias lookup prevent recapture
  after explicit canonical resolution. Original observations/snapshots are retained.
  Cancelled aliased meetings do not make later captures Returning Ones. Local
  summaries deduplicate aliased observations; no global convergence is claimed.
- Pending offline registrations with stored tokens are scannable immediately and
  carry registration dependencies. Known newer canonical cache entries suppress
  old draft-token fallback. Cached versions never roll back on stale preparation.
- scanStudentPageCall checks current role/campus/device inside its read transaction;
  identity is checked by the callable wrapper. Contact-free cache DTOs include
  inactive state, 100 rows/page and a document-ID cursor/one lookahead read. No new
  composite Firestore index; direct attendance writes remain denied.
- Native Scan has explicit permission/start/pause controls, QR-only camera, busy
  guard/cooldown and automatic next scan. Camera stops on blur/background. UI
  distinguishes invalid/unknown/wrong-campus/inactive/duplicate/closed/access and
  storage errors. Feedback executes after commit; failures cannot retract it.
- Last result and recent 25 local records show original membership, provisional
  New/Returning classification, raw device time and Pending upload. Scan/Home show
  local counts; Home reads cache and pending operation counts on focus. Browser
  scanning remains disabled with a native-only explanation, never simulated SQLite.

### Verification so far

- Unit tests: PASS, 70 total, including 10 real SQLite attendance tests: atomicity,
  concurrent callbacks, rollback/retry/reopen, account/campus/access isolation,
  token replacement, registration dependency, aliases/cancellation, chronology,
  independent offline stores and future-schema preservation.
- Strict TypeScript and lint: PASS, all nine workspaces, after final source changes.
- Firebase integration: PASS, all 27 tests, no skips (302.7 s). New cache test covers
  access/privacy/inactive records and 102-record cursor traversal; existing student,
  QR replacement, meeting, authorization, Rules and transactional tests also pass.
  One QR integration test was slow under concurrent desktop build load; no scanner
  speed, device throughput or production performance claim is inferred.
- Web build: PASS, 131 modules. Functions build: PASS before emulator tests.
- Final Android/iOS JS exports: PASS, 1646/1485 modules, including local sound asset.
  This is compile/export evidence, not native camera, SQLite, audio or haptic proof.
- Expo install --check matched the local SDK map but warned that network validation
  was unavailable/offline. Installed camera 58.0.14, audio 58.0.12, haptics 58.0.8.
- Native config introspection: PASS, camera usage exists; no microphone permission,
  Android RECORD_AUDIO or iOS background audio. No native build/deployment was run.

### Files and limitations

New shared scanner schema/copy and attendance-client package/tests; auth callable
allowlist; firebase/functions/src/scanner.ts/index.ts and emulator tests; mobile
src/scanner, Scan/Home routes, local sound asset, app plugin config, manifests and
lockfile. Updated README and docs/SCANNER, REQUIREMENTS, ARCHITECTURE, DATABASE,
OFFLINE_SYNC, SECURITY, MOBILE_UI, FIREBASE_DEVELOPMENT, SHARED_DOMAIN and this log.
AGENTS requirements were preserved. A workspace-local ignored npm wrapper routes
Expo installation to the already cached compatible npm CLI; no policy change or
node_modules move. Root install audit remains 18 advisories (17 moderate, 1 high).
No forced dependency remediation was attempted.

All observations remain pending upload, raw clocks are untrusted, cache changes can
be stale offline, local history is incomplete and all New/Returning results are
provisional. No retroactive correction/reclassification or global synchronization.
SQLite is unencrypted and synthetic-data-only. Physical phones, camera permissions,
restart after process kill, sound/haptics, storage faults and two disconnected
native devices require acceptance. Phase 8 actual-size sticker acceptance is open.
See SCANNER.md for workflow, recovery boundaries and the device test checklist.


### Phase 10 final browser checks and review

Browser regressions: PASS, 9 tests: navigation/theme/recovery 5 (30.8 s), meeting
workflows 2 (1.3 min), student workflows 2. These prove web regressions and the
honest native-only fallback, not native scanning. QR/print/auth browser suites
were verified in Phase 9 and were not rerun for Phase 10; their existing unit and
Firebase tests passed in this phase.

Final review added an expected-meeting guard: if SQLite selection changes while a
camera callback is pending, capture rejects the stale selection instead of silently
recording under the newly selected meeting. The 10 attendance tests passed again,
including that race guard. Strict checks and final native exports were rerun for
this change. JSON/BOM, new workspace lock entry and existing React pins passed.
Verification-started previews/emulators were stopped; the user's separate Expo
preview was preserved. No filesystem tree or node_modules move/delete was used.

Next recommended step is native Phase 8-10 acceptance using SCANNER.md, followed
by separately authorized Phase 11 synchronization, dependencies, conflict handling
and server-side deterministic attendance reconciliation. Current records are
pending and cannot yet be uploaded. Do not use real student data in this build.

Final campus-isolation review added one further test and scoped local classification
history to owner AND campus AND student. A same UUID in another campus must not
link unrelated student records or influence local New/Returning feedback. All 11
attendance tests passed, making 71 distinct unit tests verified overall. Affected
package type/lint and Android/iOS exports were rechecked. Classification remains
provisional and campus-local until authorized canonical history is implemented.

Final offline-first review added native-only bounded capture authorization during
a pending background network refresh, preventing that refresh from gating capture.
Added a deferred-transport test for permission during loading, expiry, wrong campus,
known denial and browser exclusion. Canonical calls retain fresh-online checks.
This raises coverage to 72 distinct unit tests (14 auth, 11 attendance). Final root
types/lint/unit/build checks and native exports were rerun for this change.
AUTHENTICATION.md and SECURITY.md document this narrowly scoped policy.

Phase 10 final status: software locally verified. PASS: 72 unit tests, 27 emulator
integration tests, 9 browser regressions, strict TypeScript/lint, web/Functions
builds and final Android/iOS JS exports. Final auth suite independently confirmed
14/14. Physical camera/SQLite/restart/sound/haptics and disconnected native-device
acceptance remain unverified. No attendance upload or paid/live service was enabled.


## Phase 11 - synchronization and reviewed attendance reconciliation

Authorized after Phase 10 by the user's proceed instruction. Read README, this
progress log, REQUIREMENTS, OFFLINE_SYNC, SCANNER, authorization and existing
outbox contracts before changes. The user explicitly approved Require time review
for untrusted capture times. Firebase remains the final backend; only demo local
emulators and synthetic data were used. No billing, paid scheduling or deployment.

### Implemented scope

- Native foreground worker uploads registration and meeting dependencies before
  attendance; duplicate names and competing meeting IDs require explicit existing
  UI review. Stable UUID/digest receipts and durable acknowledgement recover lost
  committed responses. Original outbox payloads and captures are retained.
- Uploads become review observations. Only current correct_attendance roles can
  approve/reject with reason and expected version. Approved times must fit the
  Manila meeting date, not be future, and satisfy historical membership plus
  recorded archive/token/device revocation checks. Closed captures can be reviewed;
  cancelled meetings cannot be confirmed. No automatic clock trust is invented.
- Accepted observations converge transactionally to the deterministic meeting/
  student document. Earliest approved valid time wins; UUID breaks equal-time ties.
  A flat campus mirror and per-student timeline are updated atomically. Audit logs
  preserve full observation/canonical before/after, reviewed time/classification,
  actor/device/reason. No client canonical-write or private-read grant was added.
- Bounded history jobs derive the first valid non-cancelled chronological meeting,
  independent of upload order. Cancellation queues affected students in bounded
  pages. Derived indexes remain pending until reconciled; originals are immutable.
- Bootstrap downloads five scoped streams using a server sequence base. Incremental
  pulls use contiguous transactional sequences, 50 records/page and one lookahead.
  Cache/version changes and checkpoint commit in one SQLite transaction. Expired/
  gapped checkpoints require explicit rebuild, preserving pending/receipt/draft data.
- attendance_local_schema=2 adds delivery, canonical/history caches, sync state and
  issues without rewriting v1 payloads. Owner/campus isolation and monotonic cache
  versions apply. Downloaded canonical data informs duplicate checks and history.
  Summary merges confirmed cached students with own pending observations once.
- More > Synchronization separates pending upload, awaiting time review, accepted
  and rejected observation counts, last completed download and actionable issues.
  Manual sync/retry/rebuild and 2-60 second persisted retry coexist with native
  foreground scheduling (60-second caught-up polling). Browser has online leader
  review only, without a fake native queue. In-flight work can commit after a
  background/scope transition; subsequent steps stop and stable replay recovers.
- Known online denial still locks access without deleting queues. Valid native
  camera capture remains independent of network refresh; sync does not gate it.

### Verification and corrections

- First new emulator run passed canonical convergence, but two fixtures reused a
  name and hit the real duplicate-name warning. Isolated synthetic names instead
  of bypassing that feature. Corrected run passed all 31 tests.
- Added actual concurrent approvals and full before/after audit assertions. Final
  emulator suite PASS: 32/32, no skips (81.6 s). Includes delayed closed-meeting
  capture before registration upload, historical classification, cancellation
  reindexing, private pull scope, contiguous cursors and explicit bootstrap reset.
- New sync unit tests cover checkpoint rollback/reopen, identity-checked monotonic
  delivery, immutable original outbox, bounded retry, dependency order and lost
  committed responses, downloaded history/duplicate checks, and v1 byte-preserving
  migration. Sync package PASS: 6 tests, strict type/lint. Overall final count is 78
  including the 72 existing tests; final full checks follow below.
- Browser checks PASS: 11 total. New time-review UI 2/2 (58.3 s), navigation/theme/
  recovery 5/5 (11.4 s), meetings 2/2 (14.4 s), students 2/2 (22.4 s). Review uses real
  Auth/callables and checks downloaded canonical Time In. Visually inspected the
  narrow successful review screen; synthetic screenshot under ignored .artifacts.
- Web build PASS: 132 modules. Functions build PASS before successful integration.
  New route types regenerated through Expo. Early quoted-copy syntax error was
  fixed and strict checks rerun. Existing React/Firebase/native pins preserved.
- Fixed worker overlap lock timing, completed-checkpoint timestamps, blocked
  dependency recovery, foreground/scope guards and explicit rebuild state. Saved
  observations do not disappear from provisional counts between a delivery receipt
  and its canonical download page. Server and client steps remain separate and
  locally reviewable; no physical native behavior is inferred from these checks.

### Modified files

New packages/sync-client package, src/{index,store}.ts and tests/sync.test.ts;
packages/shared/src/domain/synchronization.ts, scanner.ts and src/index.ts;
packages/attendance-client/src/index.ts and auth-client/src/index.ts; new Functions
synchronization.ts/history-jobs.ts, index.ts, meetings.ts, emulator tests and
firestore.indexes.json. Native src/sync (store/context/providers/screen), app sync
route/root/More, scanner screen and local-summary hooks; new browser sync tests/
config; root/mobile/Functions manifests and lockfile. README and affected docs:
SYNCHRONIZATION, REQUIREMENTS, ARCHITECTURE, DATABASE, OFFLINE_SYNC, SECURITY,
MOBILE_UI, FIREBASE_DEVELOPMENT, SHARED_DOMAIN, SCANNER, AUTHENTICATION and this log.
AGENTS requirements, existing QR sticker layout and original data were preserved.

Known limits: no OS background service, immediate connectivity-event guarantee,
real-device network/process-kill/clock/fault acceptance, production cost/index/load
validation or encryption. All untrusted times need the approved human review.
Review currently uses a precise UTC ISO timestamp input; a friendlier admin time
picker is later UI work. Derived history can remain pending when no foreground
worker runs. No hard delete, receipt pruning or broader void/restore correction
workflow is added. Existing 18 dependency advisories remain unresolved. No forced
fix, live data, cloud deployment or paid-resource activation. Physical Phase 8-11
acceptance remains open. See SYNCHRONIZATION.md for policy and recovery details.

Next software phase is Phase 12 web administration, separately authorized after
reviewing current progress; native multi-device acceptance remains required before
real use. Reports/import/export and release hardening remain later roadmap work.

### Phase 11 final recovery review

Added own-observation status bootstrap as a fifth stage: rebuilding after an older
review decision must not leave an observation stuck awaiting review. Server query
is actor-scoped and returns status DTOs only. Emulator tests explicitly verify
rejected-status recovery and privacy; all 32 tests passed again (68.7 s). The worker
test verifies that stage is requested. Native status hydrates from SQLite before
network attempts; unknown storage is displayed as unknown, not zero. Home now shows
last completed download. Native connections configure a 5-second SQLite busy
timeout for bounded writer contention; device performance is not claimed verified.
Modified native connection files also include students/queue.ts and meetings/store.ts.
Final strict/unit/build/export results follow.

### Phase 11 final verification status

PASS: 78 unit tests (including 6 sync tests), 32 Firebase emulator integration
tests, 11 browser checks, strict TypeScript and lint across all ten workspaces,
web build (132 modules), Functions build and final Android/iOS JS exports
(1654/1493 modules). Expo install --check reported dependencies up to date.
UTF-8/BOM JSON, sync workspace lock and preserved React pins passed. Own-status
bootstrap, offline hydration and bounded native contention settings are included
in the final exports. Verification task ports 8087/8080/9099/5001 were checked not
listening; the pre-existing user preview was left untouched.

Phase 11 software is locally verified within SYNCHRONIZATION.md boundaries.
No physical-device convergence, background OS execution, production security/load
or live deployment is claimed. No paid services or billing upgrades were enabled.

## Phase 12 - Web administration (2026-12-04)

Implemented the next authorized software milestone: the online web administration
workspace. See WEB_ADMINISTRATION.md for run instructions, available screens,
authorization/recovery contracts, read bounds and remaining acceptance.

Completed:
- Responsive role-aware navigation, verified account/campus header and system/light/
  dark appearance; Tailwind is integrated with the existing Vite 8 framework pins.
- Real latest-five meeting aggregates/trends and uploaded awaiting-review counts;
  New/Returning remain unknown during history recalculation. Offline device queue
  counts/readiness are explicitly unavailable from web.
- Student name/grade/membership/status filters, name sorting, bounded cursor pages,
  registration/edit/archive/classification/history and up-to-100 cross-page QR
  selections. Existing duplicate acknowledgement and version rules are preserved.
- Existing meeting creation/title/lifecycle commands, bounded date/status queries,
  selected-meeting canonical records and whole-meeting statistics. Record filters
  use bounded source scanning with honest empty-page/next-cursor behavior.
- Existing compact sticker renderer in an authorization-checked sandboxed iframe;
  QR replacement, 25 x 30 mm default and 30 x 35 mm alternative are preserved.
- Mandatory time review with a validated Manila picker and reason/membership/version.
- Administrator campus management, serving-one account creation/roles/assignments/
  disablement, pending setup recovery, other-account device revocation and redacted
  audit viewing. Leaders receive campus-scoped directory access only.
- Recoverable Auth/Firestore provisioning: pending profiles inactive, compact server
  claims, attempt lease, immutable stage/completion audits and no stored password.
  Server transactions recheck current authorization independently of Security Rules.

Modified/added implementation files:
- apps/web/src/{App,Account,auth,ui,Workspace,Students,Meetings,Administration,
  Stickers}.tsx; App.css, index.css, time.ts, types.ts.
- apps/web/package.json, vite.config.ts, playwright.config.ts, tsconfig.test.json,
  tests/admin.e2e.ts and tests/time.test.ts; root package-lock.json.
- packages/shared/src/domain/web-administration.ts and index.ts; student-management.ts
  adds descending sorting; packages/auth-client/src/index.ts and session.test.ts add
  current-authorized endpoints and guarded web display during refresh.
- firebase/functions/src/{administration,serving-ones,index,students}.ts,
  tests/emulator.test.ts and firebase/firestore.indexes.json.
- AGENTS.md, README.md, WEB_ADMINISTRATION.md, REQUIREMENTS.md, ARCHITECTURE.md,
  DATABASE.md, SECURITY.md, AUTHENTICATION.md, FIREBASE_DEVELOPMENT.md,
  SYNCHRONIZATION.md and this progress log.

Verification:
- PASS: all 81 unit tests (78 existing plus two web contract/time tests and one
  web refresh-display test).
- PASS: all 38 Firebase Emulator Suite integration tests (32 existing plus six
  administration security/version/recovery/aggregate/privacy cases), 77.2 seconds.
- PASS: four new selected Edge browser workflows: administrative data/QR/meeting/
  audit/theme flow, account/campus provisioning, narrow Serving One scope/sign-out,
  and mandatory Manila time review. The existing web sign-in/refresh/sign-out/
  bad-password regression also passed. Tests used synthetic emulator data only.
- PASS: strict TypeScript and lint across all ten workspaces, including web tests;
  final Vite build (143 modules) and Functions build. Inspected desktop dark and
  390-pixel light screenshots; narrow browser document does not overflow.
- Framework pins preserved: root/native React 19.3.0, web React 19.3.1, Expo 58.1.1,
  React Native 0.88.1. A separate npm audit still reports 18 advisories (17 moderate,
  one high); no forced upgrades/fixes were applied. An install-time zero-advisory
  summary was not treated as authoritative over the separate audit.

During verification, fixed a navigation/query race and explicit select accessible
labels. The Vite preview needed a full restart after installing its new styling
plugin. The time-review fixture was corrected to carry its registration receipt:
review correctly rejects arrival times without verifiable historical membership.
No authorization/history policy was relaxed to make tests pass.

Known limits: no real student data, native/physical acceptance, production index/
security/load/cost validation, cloud deployment or billing change. No native schema
or capture/outbox migration was introduced. Browser tests do not verify native
multi-device operation. Forward cursor pagination reloads from the first page;
filtered records/directories may legitimately return an empty page with a next
cursor. Full report cross-breakdowns/ranges, Excel import/export, PDF reports and
broader attendance add/time-correction/void/restore remain later roadmap work.
No email delivery, password reset or credential takeover flow is claimed.

Phase 12 software is locally verified within WEB_ADMINISTRATION.md boundaries.
Next recommended software milestone: Phase 13 Excel import and report exports,
only when separately instructed. Physical Phase 8-11 acceptance remains required
before real use. Firebase remains final; no paid services were enabled.

Exploration handoff: the local Vite preview on http://127.0.0.1:8088 and demo
Firebase emulators were left running for review. The pre-existing preview on 8081
was left untouched. Local `.env.local` is ignored and contains only the checked-in
demo-emulator configuration. Changed JSON files passed UTF-8/no-BOM parsing checks.

### Phase 12 sidebar scrolling refinement

Anchored web navigation with a viewport-height sticky sidebar. Page content scrolls
without moving navigation; short desktop viewports allow independent sidebar scrolling.
The existing compact mobile navigation stays sticky at the top with a bounded height.
Modified apps/web/src/App.css only for behavior; no backend/data changes.
Verified actual CSS in Edge at 1440x900, 1000x450 and 390x844: content scrolled while
sidebar top stayed zero, no document horizontal overflow, and short desktop navigation
had independent scrolling. Web strict TypeScript, lint and production build passed.
These layout checks used synthetic DOM content and made no Firebase writes.

## Phase 13 - Excel import and report exports (2026-12-04)

Implemented the next authorized roadmap milestone in the online web workspace.
See IMPORT_REPORTS.md for user steps, complete contracts, query/file bounds and
remaining acceptance. Firebase remains final and emulator-only.

Completed:
- Leader/admin Excel template, local `.xlsx` parsing and preview, required-field/
  membership/campus validation, text contact preservation and formula-object rejection.
- Bounded existing-name checks and in-workbook duplicate warnings; explicit separate-
  student acknowledgement, reviewed create-only commits, saved/skipped/failed results,
  unchanged per-row retries and an Excel results file. No overwrite/merge operation.
- Successful imported students receive the existing permanent opaque QR tokens,
  classification history, atomic receipts/audits/sync changes and bulk sticker selection.
  QR payloads and 25 x 30 mm / 30 x 35 mm geometry are unchanged.
- Reports for selected Campus Meeting, campus week/month/year/custom inclusive Manila
  ranges; current-grade, historical-membership and New/Returning filters. Confirmed
  canonical records only; cancelled/voided records excluded and pending history blocked.
- Both classification dimensions, all four cross cells, attendance entries versus
  unique students, complete source pagination and revision consistency guards.
- Styled, typed Excel summary/detail reports and optional-contact roster exports.
  Excel preparation verifies current online access/revision and appends an immutable
  authorization audit. Explicit download links avoid delayed automatic-download rules.
- Escaped A4 landscape PDF preview using browser Print / Save PDF, repeated table
  headers and Unicode system fonts. Each print request reauthorizes online and checks
  the revision. Its stable listener survives the refresh it triggers.
- Limits: 500 import rows / 2 MB compressed / 8 MB actual expanded ZIP content; 50-row
  server source pages and a 5,000-source-row report/roster cap. Entire overlarge or
  changing reports are rejected, never silently truncated. No unnecessary date/name
  composite was added: the existing automatic index supports this query order.

Modified/added files:
- apps/web/src/ImportStudents.tsx, Reports.tsx, files.ts and file-errors.ts; App.tsx,
  Workspace.tsx, types.ts, ui.tsx and App.css; package.json and vite.config.ts.
- apps/web/tests/files.test.ts and import-reports.e2e.ts; root package-lock.json.
- packages/shared/src/domain/import-reports.ts, domain/web-administration.ts and index.ts;
  packages/auth-client/src/index.ts for authorized callable names.
- firebase/functions/src/import-reports.ts, students.ts and index.ts;
  firebase/functions/tests/emulator.test.ts. Existing Rules default-deny private
  export receipts. Native source, local schemas and persistent outboxes are unchanged.
- AGENTS.md, README.md, IMPORT_REPORTS.md, REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md,
  SECURITY.md, SHARED_DOMAIN.md, WEB_ADMINISTRATION.md, FIREBASE_DEVELOPMENT.md and this log.

Verification:
- PASS: 88 unit tests across the repository (81 prior tests plus seven file/import/
  reporting tests). The final web file suite was repeated after the ZIP patch,
  wording/formatting and download refinements; all nine web tests passed.
- PASS: 42 isolated Firebase Emulator Suite integration tests (38 prior plus four
  import/report/export cases), 108.1 seconds. Covers role/campus denial, create-only
  imports, replay, QR issuance, preserved historical membership, pending history,
  bounded/empty filtered cursor pages, stale revisions, default contact omission,
  immutable export authorization and Rules-denied receipts.
- PASS: eight selected Edge browser checks across final runs: four prior administration
  flows, three Phase 13 import/report/role flows and the existing web authentication
  regression. Actual downloaded Excel files were reopened and inspected. The combined
  seven-flow run had six passes and a preview timing failure; the test now waits for
  the file input to become enabled after template preparation, and that import case
  passed again (19.9 seconds). This is not claimed as one uninterrupted seven-test pass.
- PASS: strict TypeScript and lint across all ten workspaces, including web tests.
  Web and Functions builds passed; final build details follow below.
- PASS: saved template, Summary and Attendance sheets were rendered with the independent
  bundled workbook renderer, totals inspected and images reviewed. Actual five-page
  PDF with 80 synthetic attendance rows was generated, text-checked (including Pena
  with its original accented character) and all five pages visually reviewed. No
  clipping/blank pages found. The browser test stubs the OS print callback only after
  verifying fresh server authorization; native/physical printing is not claimed.
- PASS: framework pins preserved (native/root React 19.3.0, web React 19.3.1, Expo
  58.1.1, React Native 0.88.1); changed JSON was parsed as UTF-8 without BOM.

Fixed during verification: Vite now prebundles file libraries so first use does not
reload and lose a memory-only session. The PDF listener no longer drops an in-flight
authorization reply when context refresh rerenders it. Long Excel preparations hand
off an explicit user-click download rather than relying on a delayed automatic click.
Prepared file URLs are revoked on replacement/unmount; beginning a new preparation
clears the previous link. No authorization/history rule was relaxed for a test.

Local data: before isolated Firebase testing, the running exploration Auth/Firestore
state was exported to ignored `.firebase-emulator-data/phase13-before-verification`.
It was restored after the isolated suite. Browser checks then added only synthetic
students/accounts/attendance/audits. Original local accounts/data were not replaced
with the isolated test fixture. No live Firebase writes, deployments, billing changes,
paid services or email delivery occurred. Vite 8088 and restored demo emulators remain
running for review; the pre-existing preview on 8081 was left untouched.

Known limits and next work:
- Browser preview/retry state is memory-only; leaving stops subsequent import rows,
  but an in-flight committed row remains committed. Reload requires duplicate review
  and does not restore web import operation IDs. Native SQLite outboxes are unaffected.
- PDF saving is the browser print destination, not a direct-download backend service.
  Exported files are not encrypted and cannot be remotely recalled; approved storage,
  consent, retention and sharing acceptance remain required before real data.
- Native file picker/export adapters, physical QR/printing, native multi-device/process-
  kill acceptance, production indexes/cost/load/security and broader attendance
  add/time-correction/void/restore remain open product/release work.
- The lazy-loaded file-library chunk is about 944 kB minified (264 kB gzip), above
  Vite's 500 kB warning threshold. No threshold was raised to suppress that warning.
- Final separate npm audit: 19 advisories (18 moderate, one high), including the
  existing 18 and an ExcelJS transitive UUID advisory. The new ZIP advisory was fixed
  by pinning fflate 0.8.3. No forced downgrade/broad upgrade was applied; this is not
  production security acceptance. ExcelJS's current use does not invoke UUID v3/v5/v6
  buffer APIs, but the advisory remains and must be addressed in hardening.

Phase 13 is locally verified within IMPORT_REPORTS.md boundaries. Next recommended
roadmap phase is Phase 14 security, integration and performance verification, with
remaining product gaps/physical acceptance explicitly tracked before deployment.
Do not proceed without the next user instruction; no paid activation is authorized.

### Phase 13 final artifact handoff

Final web build passed with 151 modules: main JS 422.18 kB (128.29 kB gzip), lazy
file module 943.65 kB (263.86 kB gzip); Functions build and final web strict checks
passed. The large-file-module warning remains visible. Final UTF-8/no-BOM JSON and
framework/fflate pins passed again. The actual viewport PDF preview was separately
captured and reviewed successfully; blank offscreen iframe areas in a full-page
browser screenshot are not treated as a PDF-rendering result. Local preview 8088,
restored demo emulators and the untouched pre-existing 8081 preview are listening.
All requested Phase 13 work is complete within the documented web scope/limits.

### Web button/refresh race repair

The user reported clicks sometimes requiring a tab switch before working. Reproduced
one cause in a deterministic failing test: a web command started during an existing
focus/timer verification hit SessionClient's exclusive-operation busy guard and was
rejected. Tab changes could incidentally finish/restart verification, masking it.

Extracted the web-only session adapter into apps/web/src/session.ts. Concurrent web
verification requests now share the same in-flight result; queued actions await that
result and execute once. Separate commands still verify online independently, and
server authorization remains unchanged. Sign-out waits for existing commands/
verification rather than rejecting as busy. Native SessionClient/offline behavior is
unchanged. useTask uses an immediate ref guard for rapid duplicate clicks and exposes
'Working. Please wait...' while an action is pending.

Files: apps/web/src/{session.ts,auth.tsx,ui.tsx}, tests/session.test.ts,
tests/actions.e2e.ts, WEB_ADMINISTRATION.md, AUTHENTICATION.md and this log.
PASS: 13 web unit tests (including four new coordination/denial/sign-out/order cases),
web strict TypeScript, lint and build (152 modules). Actual Edge focus-refresh test
held the token response, clicked Overview once, verified pending feedback, then
released it and observed exactly one overview request and successful student loading
without leaving/returning to the tab (14.7 seconds). Existing auth regression follows.
No Functions/Rules/native schema changes, student writes, paid services or deployment.
This bug repair does not start Phase 14. Emulator cold starts/network calls can still
take time; feedback now distinguishes a pending operation from an ignored click.

Final button repair verification: existing real-emulator web sign-in, bad-password,
refresh and sign-out regression also passed (19.9 seconds). Both selected browser
checks and all 13 web unit tests passed, with strict types/lint/build successful.


### Phase 14 ? local security, integration and performance verification

Authorized by the user's next-phase instruction. The user separately approved
15-minute web inactivity sign-out; native offline leases/outboxes are unchanged.

Implemented:
- Fixed inactive-campus direct reads in Firestore Rules for every role; retained
  administrator campus metadata management and immutable audit history. Functions
  independently reject inactive getAuthorizedCampus requests.
- Added Hosting framing/permission/no-store headers. An actual HTTP test exposed
  Windows glob normalization breaking matching; changed the header matcher to regex.
- Added web inactivity deadline tests and trusted activity listeners. Expiry unmounts
  the workspace while queued session work/revocation finishes; background refresh
  does not count as activity. Existing committed operations cannot be rolled back.
- Split PDF rendering/type from Excel imports: PDF module 2.93 kB minified / 1.57 kB
  gzip, main 423.71 kB /128.82 kB gzip, Excel 940.87 kB /262.67 kB gzip. The existing
  large Excel chunk warning remains visible.
- Applied scoped dependency patches without framework downgrade. Audit decreased
  from 19 findings (one high) to nine moderate, zero high/critical. Remaining glob,
  Expo-nested minimatch, re2 and parent findings are unresolved release blockers.
- Added npm.cmd run verify:performance: actual synthetic file-backed SQLite benchmark
  validates indexed lookups, duplicate callbacks, account isolation and byte-identical
  pending payloads after reopening. 10,000 students, 251 persisted records/outbox items;
  p95 capture 5.04 ms on desktop Node SQLite only. No phone/SLA/read-cost claim.

Validation:
- PASS: 95 workspace unit tests, strict TypeScript and lint across ten workspaces.
  The web lint warning found during implementation was fixed; final web lint clean.
- PASS: web/Functions builds, Expo dependency compatibility, Android and iOS JavaScript
  exports. These do not demonstrate native camera, SQLite driver or device behavior.
- First isolated Firebase run: 43/44 passed in 176.1 seconds; only the new Hosting
  header check failed. Inactive-campus denial passed for administrator, Campus Serving
  One and Serving One. After fixing regex matching, targeted actual root/index/CSS
  HTTP checks passed for DENY framing, no-store and denied camera permission. This
  is not claimed as an uninterrupted 44/44 run after the fix.
- PASS: changed JSON parsed as UTF-8 without BOM and framework pins preserved:
  native/root React 19.3.0, web React 19.3.1, Expo 58.1.1, RN 0.88.1.

Files changed: firebase/firestore.rules, firebase.json, firebase/functions/src/campuses.ts,
Functions config/emulator tests; apps/web/src/{auth.tsx,idle.ts,files.ts,Reports.tsx,
report-print.ts,report-document.ts} and idle/actions tests; attendance-client benchmark
and package script; root package.json/package-lock.json/.gitignore; AGENTS.md, README.md;
docs/{PHASE14_VERIFICATION,SECURITY,AUTHENTICATION,WEB_ADMINISTRATION,IMPORT_REPORTS,
ARCHITECTURE,DATABASE,REQUIREMENTS,DEVELOPMENT_PROGRESS}.md.

Local exploration data was exported before isolated tests to ignored
.firebase-emulator-data/phase14-before-verification and restored afterward. Browser
checks use synthetic data only. The original Expo 8081 process was not stopped.
No cloud deployment, billing, live Firebase, real student data or paid service was used.

See PHASE14_VERIFICATION.md for release gates. Remaining dependency remediation,
physical QR/print acceptance, native multi-device/process-kill/offline acceptance,
local encryption/backups and production security/cost/index/consent review remain.
Native file adapters and broader attendance corrections are still product gaps.
Next recommended work is a scoped release-gate remediation and physical acceptance
pass; do not infer authorization to deploy or enable paid services.

Phase 14 inactivity browser confirmation: PASS (3.5 seconds, Edge with real local
Auth/Functions). Trusted keyboard activity at minute 14 kept the workspace available
at minute 28; focus/visibility expiry at minute 29 removed it and returned to sign-in.
Earlier simulated-timer runs aborted in-flight network timeouts; final test changes
Date only, preserving real request timers. A second setup retry omitted the manual
overview load; that fixture error was also corrected. No authorization check was relaxed.

Phase 14 final browser results: initial full nine-case Edge run had six passes and
three failures (7.9 minutes). Inactivity test setup was corrected as above and passed.
Account provisioning's missing-heading assertion passed on isolated rerun (5.8 s),
without an application change; the initial failure is retained as intermittent and
its root cause is not claimed resolved. Report/Excel/PDF passed on the final isolated
rerun (10.8 s), including actual workbook reopening and default contact omission.
Instrumentation showed the earlier roster mouse event hit the iframe BODY rather
than the button; the test now explicitly scrolls the roster button fully into view
and asserts viewport visibility before one real click. Temporary event instrumentation
was removed. All nine distinct cases passed across runs, not as one clean full suite.
Final browser logs are ignored .artifacts/phase14/{browser-tests,provision-browser,
idle-browser-final,report-final}.log. Known intermittent full-suite behavior remains
part of acceptance, not hidden behind automatic retries.

Local Phase 14 software work is complete within these stated limits. The overall
release gate remains OPEN/BLOCKED for real data and deployment. Demo Vite 8088 and
restored emulators remain available for review; original Expo 8081 was preserved.


### Phase 14 follow-up - compatible dependency remediation and clean verification

Authorized by the user's "proceed" following the Phase 14 report. Scope is local
release-blocker remediation, not cloud deployment or a new product feature phase.
Read AGENTS.md, README.md and verification/progress documentation before edits.

Changed root package.json and package-lock.json: override glob >=9 <14.0.6 to
14.0.6; explicitly override @expo/fingerprint/minimatch to 11.0.8. The first install
left nested minimatch 10.2.6 in the lock; targeted package-manager update resolved
it to 11.0.8. Installed versions and a fresh audit were inspected. No recursive
node_modules moves/deletes, forced framework downgrade or engine bypass occurred.
Current npm audit: one moderate re2 finding, zero high/critical (previously nine
moderate). Framework pins remain root/native React 19.3.0, web React 19.3.1,
Expo 58.1.1 and React Native 0.88.1.

Remaining re2: installed 1.24.1; patched 1.26.1 requires Node ^22.22.2 || ^24.15.0
|| >=26.0.0. Root development host is 24.11.1. The emulator uses compatible portable
22.23.5, but forcing that dependency would leave ordinary host installation outside
its engine contract. A planned host runtime patch/native rebuild and verification
remain necessary. This pass does not claim every dependency finding resolved.

PASS: 95 unit tests; strict TypeScript and lint across ten workspaces; web build;
Functions build through emulator launcher; Expo install --check; Android and iOS
JavaScript exports; direct Expo createFingerprintAsync produced 49 sources and a
nonempty hash with patched minimatch. Bundle exports remain separate from device
acceptance. Existing large Excel bundle warning remains.
PASS: clean isolated Firebase run 44/44, zero failures, 84.7 seconds, including
inactive-campus denials and actual Hosting headers. This supersedes the earlier
43/44 run plus targeted HTTP checks, without erasing that earlier failure history.

Current synthetic exploration Auth/Firestore state was exported to ignored
.firebase-emulator-data/hardening-before-verification before stopping emulators,
then restored after isolated tests. Original Expo 8081 was not stopped. Logs and
audit evidence: ignored .artifacts/hardening. No live Firebase, student information,
cloud deployment, email delivery, billing upgrade or paid service was used.

Documentation affected: PHASE14_VERIFICATION.md, SECURITY.md and this progress log.
Physical phone/printer availability was requested; no physical acceptance is claimed.
Next work remains runtime/re2 remediation and observed native/print acceptance,
followed by the privacy/production readiness gates already listed in verification.

Follow-up final browser verification: PASS, one uninterrupted full Edge suite 9/9,
zero failures/retries, 2.6 minutes. Covers one-click background-refresh coordination,
approved inactivity expiry, administrator exploration and account/campus provisioning,
scoped Serving One navigation/sign-out, mandatory Time In review, Excel import/QR
selection, actual report/roster workbook reopening, authorized PDF preview/print
handshake, and denied bulk navigation for Serving Ones. No test or application UI
source was changed during this dependency follow-up. This clean run supersedes the
prior targeted-only browser status but does not claim all possible intermittency fixed.

Final modified files: package.json, package-lock.json, docs/PHASE14_VERIFICATION.md,
docs/SECURITY.md and docs/DEVELOPMENT_PROGRESS.md. JSON is valid UTF-8 without BOM.
Demo data restored; Vite 8088 and emulators remain running. One moderate re2 finding
and observed physical/native/privacy/production acceptance remain open. No device
availability/results have been supplied yet; physical checks are not marked complete.


### Phase 14 runtime/re2 remediation

Authorized by the user's next "proceed". Read AGENTS.md, README.md and current
progress/runtime blocker documentation first. Completed the remaining compatible
runtime/native dependency change locally; physical acceptance is not inferred.

- Added checksum-verified Windows x64 development Node 24.23.0 setup under ignored
  .tools, a dev-npm.cmd launcher with child-only PATH, a .node-version pin, and a
  >=24.15.0 <25 development engine requirement. System Node 24.11.1 was not changed.
- Pinned re2 1.27.2 and refreshed the root lockfile. Fresh npm audit reports zero
  known vulnerabilities (previously one moderate). No forced framework downgrade.
- Added rebuild:firebase-native to build/download only re2 for the separate Firebase
  Node 22 ABI, plus four runtime/native unit cases. Native RE2 is actually required
  to load via Superstatic, including Unicode/empty-global-match/invalid-pattern checks.
- The emulator launcher still runs CLI and Functions on Node 22.23.5 and now rejects
  old development Node or a missing/wrong-ABI native RE2 before startup. Added a
  validated --import path for existing exports under .firebase-emulator-data.
- An initial CLI-on-24 attempt passed functional tests but logs revealed Functions
  also used Node 24; PATH alone was insufficient. That approach was discarded, native
  RE2 rebuilt for 22 and the complete suite rerun. The accepted run explicitly logged
  "Using node@22 from host". No Functions runtime setting was changed.
- Initial PowerShell ZIP extraction omitted npm metadata; verified archive extraction
  with Windows tar restored the complete runtime. Setup was corrected and its rerun
  passed. No recursive node_modules move/delete or persistent policy change occurred.

PASS: final complete unit suite 99 tests; four runtime/native cases included.
PASS: strict TypeScript and lint across all ten workspaces; web/Functions builds;
Expo install --check; Android/iOS JavaScript exports under Node 24.23.
PASS: clean correct-runtime Firebase integration suite 44/44, zero failures,
79.4 seconds, with Node 22 confirmed from the log. The earlier Node 24 attempt is
not used as Functions-22 evidence. PASS: native Node 22 RE2 preflight/rebuild,
old development Node rejection, wrapper PATH isolation and npm failure exit-code
propagation, setup rerun, preserved framework versions and valid BOM-free JSON.
Frameworks remain React native/root 19.3.0, React web 19.3.1, Expo 58.1.1, RN 0.88.1.
The large lazy Excel module warning remains visible. Audit is not a security warranty.

Saved current exploration data before testing to ignored
.firebase-emulator-data/runtime-before-verification; restored it after isolated tests.
Web preview 8088 was restarted on Node 24.23. The pre-existing user Expo 8081 process
was preserved on its original runtime; no native/device behavior is claimed from it.
No real student data, live Firebase, cloud deployment, billing upgrade, paid service
or email delivery was used. Pending SQLite records/schemas and approved requirements
are unchanged. Physical/printer availability and observed acceptance remain pending.

Modified files: package.json, package-lock.json, .node-version, AGENTS.md, README.md;
scripts/{setup-development-runtime.mjs,dev-npm.cmd,development-runtime.mjs,
rebuild-firebase-native.mjs,emulators.mjs,tests/runtime.test.mjs};
docs/{DEVELOPMENT_RUNTIME,FIREBASE_DEVELOPMENT,SECURITY,PHASE14_VERIFICATION,
DEVELOPMENT_PROGRESS}.md. Evidence is under ignored .artifacts/runtime.

Runtime pass final browser result: PASS, one uninterrupted full Edge suite 9/9,
zero failures/retries, 2.7 minutes. Web preview runs Node 24.23; restored Firebase
CLI/Functions run Node 22.23.5. Accounts/campus provisioning, scoped roles, approved
15-minute idle expiry, one-click refresh coordination, mandatory Time In review,
import/QR selection, real Excel report/roster downloads and authorized PDF handshake
all passed. No UI/domain feature implementation was changed in this runtime pass.

The known npm dependency blocker is closed (zero findings); the remaining gates are
physical QR/print and native multi-device/process-kill/offline acceptance, local-data
protection, privacy/consent and production readiness. No physical observations have
been supplied, so those remain pending. The Excel bundle-size warning remains.
Use scripts/dev-npm.cmd for future developer commands; do not assume the machine-wide
Node runtime was upgraded. Demo Vite 8088 and restored emulators remain available.


### Phase 14 Android backup configuration follow-up

Authorized by the user's "proceed". Read README.md, current progress/security/native
contracts before edits. Scope is one bounded native data-protection milestone;
no deployment, encryption migration or unperformed device acceptance is implied.
The user subsequently confirmed target families: Tecno Android 14-16, iPhone 13 and
newer, Epson L5290, with Windows web administration retained. Exact device models,
OS builds, driver versions and actual observations remain to be recorded.

Implemented:
- Explicit android.allowBackup=false in app.json plus a last-registered Expo config
  plugin writing app-owned fullBackupContent/dataExtractionRules references.
- Legacy XML and separate cloud/device-transfer XML exclude all nine documented
  app-data domains, including SQLite files, private preferences/SecureStore and
  app-managed external files. SecureStore configureAndroidBackup=false delegates
  policy ownership to the app plugin. Unknown conflicting native rules stop prebuild.
- Added two real Expo mod integration tests: repeated generation, actual manifest
  and resource contents, SecureStore composition, unchanged camera/label attributes,
  and rejected conflicting third-party backup policy. Fixtures are isolated and only
  their verified temporary directories are removed; no node_modules traversal.
- Added LOCAL_DATA_PROTECTION.md and DEVICE_ACCEPTANCE.md, including supplied hardware,
  Epson actual-size calibration, two-phone offline/restart/convergence observations,
  native backup prerequisites and result records. Physical cases remain Not run.

Validation:
- PASS: full unit suite 101 tests (99 prior plus two backup integration cases).
- PASS: strict TypeScript and lint across ten workspaces; final lint has no warnings.
- PASS: Expo install --check and Android/iOS JavaScript exports. These are bundle
  checks only; no APK/IPA compile, install, backup/restore or phone behavior is claimed.
- PASS: complete isolated Expo Android prebuild using copied config/assets/plugins,
  --no-install, --no-clean and a synthetic package identifier inside ignored artifacts.
  SHA-256 checks confirmed the working app.json/package.json stayed unchanged by
  prebuild. First scratch attempt resolved assets from the wrong working directory;
  corrected scratch cwd and reran successfully. The app project was not prebuilt in place.
- PASS: independent Python XML parser inspected the generated manifest (allowBackup
  false and both resource references) and legacy/cloud/device-transfer exclusions.
- PASS: changed JSON parses as UTF-8 without BOM. No packages/dependency versions
  added or changed; no schema/data migration, credential removal or outbox erasure.
  Test outputs/native generation are ignored under .artifacts/mobile-backup.

Limitations/recovery: existing Expo Go/installed apps do not acquire these native
rules from a JavaScript update. New native builds and observed manufacturer/OS tests
are required. iOS backup, Android cross-platform transfer APIs, SQLite encryption,
key recovery, lost-device/privacy/production acceptance and the physical QR/multi-device
session remain open. Excluded unsynchronized data cannot be recovered from OS backup
after device loss/uninstall/reset; synchronize/verify before planned destructive tests.
The implementation does not remove local records or gate capture on connectivity.

Changed files: README.md; apps/mobile/app.json, package.json, plugins/with-private-backup.cjs,
plugins/android/{campuslife_backup_rules,campuslife_data_extraction_rules}.xml,
tests/backup.test.ts; docs/{LOCAL_DATA_PROTECTION,DEVICE_ACCEPTANCE,SECURITY,
AUTHENTICATION,QR_STICKERS,OFFLINE_SYNC,PHASE14_VERIFICATION,DEVELOPMENT_PROGRESS}.md.
No Firebase/Rules/web domain changes, live services, deployment, billing, paid services,
real student data or printing actions occurred. Existing local services were preserved.
Next step is preparing/using native development builds and recording actual results
on the supplied hardware, plus completing the remaining local-data protection review.


### Phase 14 Expo Go private phone lab

Authorized by the user's "proceed"; read current instructions, README and progress.
Inspected native prerequisites: no Android SDK/platform-tools or Java compiler in
standard locations, while the portable Java runtime is a JRE. User clarified they
currently use Expo Go only. Adapted this milestone to Expo Go phone exploration;
no SDK/JDK downloads, license acceptance, native APK/IPA or cloud build is claimed.

Implemented:
- dev:mobile:lab -- --host <assigned-private-IPv4> starts a restricted gateway and a
  separate SDK-58 Expo Go/Metro server on 8089. The original Expo 8081 process remains.
- Only assigned RFC1918 private interface addresses are allowed. Auth password/custom
  token sign-in/refresh and named demo-project callable routes are forwarded to the
  corresponding localhost Auth/Functions. Admin/other-project/unknown paths, owner
  access, unsupported methods and >1 MiB requests are denied. Firestore/hub/admin UI
  stay private; no Firebase binding or firewall configuration was changed.
- Child-only demo environment replaces inherited public/live settings and disables
  dotenv loading, without editing existing environment files. Backend role/campus/
  device checks and persistent SQLite outbox behavior are unchanged. Gateway errors
  preserve denials or return retryable 502; request tokens/payloads are not logged.
- Reproducible connection SVG/HTML is created in ignored .artifacts/expo-go-lab.
  It contains only the Expo Go development URL and is not a student sticker.
- Added emulators:export: fixed demo project/Node 22, DEBUG removed, unique ignored
  exploration-* destination, no overwrite/delete. Root tooling tests/lint are now
  included in full test/lint commands. Corrected one equivalent startsWith lint
  expression in the native rebuild helper; no dependency/schema change.

Observed environment: Wi-Fi IPv4 192.168.1.58. Firebase services were stopped at task
start, so restored the latest saved runtime-before-verification snapshot. Unexported
changes from the stopped session cannot be recovered. A new export was verified at
.firebase-emulator-data/exploration-1796380133353-98ee9b2b after smoke testing. No
existing snapshot was overwritten; active services were not replaced by test fixtures.

Validation:
- PASS: final full unit/tooling suite 107 tests (101 prior plus six gateway cases).
  Covers rejected private/public/unassigned addresses and routes, denied owner/admin
  methods, body limit, preserved response/auth/body, cookie/CORS stripping, removal of
  inherited live configuration, and unavailable-upstream retry/health behavior.
- PASS: repository strict TypeScript and lint; root tooling lint clean; BOM-free JSON.
- PASS: real demo SessionClient through 192.168.1.58 gateway: password bootstrap,
  device enrollment, scoped student read, token refresh and sign-out. No tokens logged.
- PASS: Android/iOS SDK-58 Expo launch manifests and Metro bundles from the LAN URL
  (8,651,481 and 7,941,702 bytes in this run). These are not phone/native build results.
- USER-REPORTED PASS: on a phone browser, the lab health URL returned JSON containing
  demo-campuslife. Exact phone model/OS was not specified. Expo Go app sign-in/campus
  confirmation was requested separately and is pending; camera/offline/multi-device,
  printing and native backup tests remain Not run.
- Inspected actual listeners: underlying Firebase Auth/Functions/Firestore on loopback;
  only gateway Auth/Functions on 192.168.1.58; original Metro 8081 and new Metro 8089
  present. Expo Metro's normal LAN server is separate from Firebase bindings.

Changed files: package.json; scripts/{expo-go-lab.mjs,expo-go-lab-support.mjs,
tests/expo-go-lab.test.mjs,emulators.mjs,rebuild-firebase-native.mjs};
apps/mobile/.env.example comments; README.md;
docs/{EXPO_GO_LAB,DEVICE_ACCEPTANCE,SECURITY,AUTHENTICATION,PHASE14_VERIFICATION,
DEVELOPMENT_PROGRESS}.md. No application UI/domain/schema/dependency changes.
Evidence is ignored under .artifacts/expo-go-lab. No live Firebase, public tunnel,
cloud deployment, paid service, billing change, printing or real student data used.

Current connection: exp://192.168.1.58:8089, with QR in connect.html. Next step is
user-observed Expo Go sign-in and cache preparation, then the documented Tecno/iPhone
QR/offline/process-kill/convergence session and Epson L5290 calibration. Native backup
rules still require native builds and cannot be accepted inside Expo Go. The task
prepared a working local path; it does not declare physical/release acceptance.


### Expo Go CLI/Fast Refresh connection error follow-up

User supplied an Android stack from Expo HMRClient.enable: Cannot connect to Expo
CLI at 192.168.1.58:8089. Inspected actual listeners/source: Metro remained active,
and the error originated in the HMR connection-error path after bundle download.
Computer-side /hot and /message WebSocket handshakes succeeded both on localhost
and the Wi-Fi interface, including tested Origin headers; the phone-specific
WebSocket failure was not reproduced and its underlying network cause is unproven.

Changed the phone lab default to official Expo --no-dev --minify preview mode so
feature exploration does not require Fast Refresh. --dev-tools explicitly retains
the development path for future socket diagnosis. Added a tooling regression check
for both modes and documented close/reopen/reload semantics. Existing environment,
gateway routing, native backup rules, SQLite/outboxes and server authorization were
not changed. Restarted only the separate 8089 lab; original 8081/emulators preserved.

Preview manifest/bundle verification and final check results follow below. Phone
confirmation is still required; no phone fix or physical acceptance is declared
merely from desktop HTTP/WebSocket/bundle checks. No app-data reset is recommended.
Files: scripts/expo-go-lab.mjs, expo-go-lab-support.mjs,
scripts/tests/expo-go-lab.test.mjs, docs/EXPO_GO_LAB.md and this progress log.

HMR follow-up verification: PASS full unit suite 108 tests, repository/tooling lint
and mobile strict TypeScript. Restarted 8089 using --no-dev --minify. Actual Android
and iOS launch URLs report dev=false, hot=false, minify=true; both preview bundles
returned HTTP 200 (6,448,147 /5,841,028 bytes). Inspected bundle headers confirm
__DEV__=false; the failing "Cannot connect to Expo CLI." HMR error text is absent
from both. No app authentication/source feature is gated on __DEV__. These checks
verify the mitigation served by Metro, not the phone result. Asked user to fully
close/reopen Expo Go without clearing data and report the resulting screen.

User-reported result on 2026-12-04: the project can now be opened after the Expo
preview-mode change. This confirms app opening on the reporting phone only; exact
model/OS was not specified. Sign-in/campus visibility, QR scanning, offline persistence,
multi-device convergence, printing and native backup acceptance remain unconfirmed.

User reported "done" after the Epson QR preparation/printing instructions. Record
the printing step as user-reported completed; exact print settings, measured
25 x 30 mm dimensions, legibility and camera scan results are not yet confirmed.


### Mobile load/refresh coordination and workflow usability

User reported slow refresh/load execution and unfriendly UI across several screens.
Read repository instructions, README/progress and mobile/security/phase contracts.
Scope is one focused bug/UX milestone, preserving the approved design, terminology,
SQLite outboxes, untrusted-time review, role/campus/device authorization and QR sizes.

Reproduced the load-during-refresh error in a deterministic failing mobile test:
the base exclusive verification guard rejected an overlapping load. Added the native
MobileSessionClient adapter: coalesced verification, ordered online commands, safe
local credential-write ordering and lifecycle epochs cancelling queued old-account
commands. Local ticks skip network/lifecycle work and do not wait on it. Background
verification cannot overlap an active callable and resurrect a grant after denial.
The base grant predicate is protected for reuse; its actual stored-grant/clock/lease/
role/campus logic is unchanged. Cached permission checks during loading use that exact
predicate, not a copied UI grant. Every online command still verifies and every
Function independently checks current authorization. No refresh TTL bypass was added.

Implemented UI:
- Visible busy/spinner states and immediate duplicate-tap guards for loads, saves and
  cache preparation. Existing rows remain visible while refreshing. No simulated
  progress or success is shown.
- Students: first online page loads once per scoped workspace; compact name/filter
  controls; collapsible filters and Manage student actions; QR tools only when selected.
  New/offline registration can be opened without waiting for a network list load.
- Meetings: local prepared records first on native, once-only initial online load,
  optional filters/options, local meeting selection independent of network list work,
  selected-meeting Continue to Scan, corrected outdated scanning guidance.
- Scan: numbered setup steps, actual cached QR-record count, direct meeting selection,
  busy preparation feedback, collapsed setup controls during scanning and 280 px preview.
  Capture/outbox transactions and continuous-scan feedback semantics are unchanged.
- Home: readiness labels derived from known records/selection, primary Scan action when
  selected and corrected stale Phase 5 guidance. No fake connectivity/readiness is inferred.

Verification details/final counts follow below. The old failing regression is saved in
ignored .artifacts/mobile-ux/session-before.log. Actual phone FPS/camera/perceived
latency are not claimed from browser/unit/bundle tests. Emulator cold calls can still
be slow. No packages, paid services, deployment, Firebase billing or canonical schema
changes were introduced. All new test registrations/meetings are explicitly synthetic.
Existing emulator data was retained; no isolated Firebase fixture reset was run.

Modified files: packages/auth-client/src/index.ts (predicate visibility only),
packages/shared/src/{index.ts,constants/mobile-copy.ts,domain/meeting-management.ts,
domain/scanner.ts}; apps/mobile/src/{auth/mobile-session.ts,auth/auth-provider.tsx,
components/ui.tsx,students/student-screen.tsx,meetings/meeting-screen.tsx,
scanner/scanner-screen.tsx,sync/sync-screen.tsx,app/(tabs)/index.tsx};
apps/mobile/{package.json,playwright.loading.config.ts,tests/session.test.ts,
tests/loading.e2e.ts,tests/students.e2e.ts,tests/meetings.e2e.ts,tests/qr.e2e.ts};
docs/{MOBILE_UI,AUTHENTICATION,SCANNER,STUDENT_MANAGEMENT,CAMPUS_MEETINGS,
DEVELOPMENT_PROGRESS}.md. Test menu interactions were updated to the final UI flow.

Final mobile UX verification:
- PASS: 116 full unit/tooling tests (108 prior plus eight mobile session cases).
  Tests include held refresh, held local credential write, denied refresh, bounded
  role/campus/expiry checks, non-blocking local tick, old-account queue cancellation,
  independent command verification and denial/background-write non-resurrection.
- PASS: repository strict TypeScript and lint; final mobile-only checks after the last
  presentation adjustment passed. No lint warnings were retained.
- PASS: eight distinct Edge mobile-width cases across final selected runs: two
  student create/edit/classification/history/archive/duplicate/role cases, two meeting
  lifecycle/role cases, two QR reprint/replace/bulk/role cases, one automatic-load/
  single-tap-held-foreground-refresh/filter/width regression, one auth bad-password/
  campus/refresh/sign-out regression. This is selected runs, not one unified suite.
  Loading regression final 6.6 s; auth final 5.7 s. Saved portrait screenshot was
  visually inspected; first student is visible sooner with compact search controls.
  These are browser results, not native camera, frame-rate or on-phone latency evidence.
- PASS: final Android and iOS minified preview bundles HTTP 200 with dev=false from
  the running phone lab (6,463,392 /5,856,273 bytes). No native APK/IPA/device behavior
  is implied by bundle compilation. Phone reload/feedback was requested separately.

Stopped only temporary UI QA Metro 8087 after verification to free resources. Original
8081, phone lab 8089 and local emulators remain. Saved a new unique local emulator
export after synthetic UI verification; no existing snapshots overwritten. No schema,
QR payload, student classification policy, Time In review or offline outbox change.
Known limits remain emulator/network cold-call waits, unmeasured physical performance,
Expo Go/native backup limitations and the existing physical/privacy/release gates.
The update is ready for user evaluation, not claimed universally user-friendly or
instant on every phone. Reload the same Expo Go project without clearing its data.


## December 4, 2026 - Mobile green redesign

Implemented the user's attached written mobile redesign, retaining the existing
Expo/React Native/TypeScript stack and routes. No reference image was attached.
The new mobile visual specification supersedes the previous palette and More tab
label; Settings still uses /more and appearance remains /settings. No dependency
was added. Local system fonts avoid font downloads and remain Expo Go compatible.

Changes: centralized green/light/dark tokens, shadows, consistent typography,
16 px cards, 14 px buttons, branded header/account shortcut, mint active tabs,
gradient/statistic cards, campus selector restricted to current assignments,
filter chips, initials avatars, synchronization indicator and floating Add action.
Home has local-time greeting and real shortcuts opening the existing forms.
Students retains search submission, advanced filters, all CRUD/history/QR actions
and offline drafts. Meetings adds All/Upcoming/Active/Past views of loaded records,
preserving pagination, offline setup, selection, sharing and audited lifecycle.
Native Scan adds a green frame, reduced-motion-aware line, post-commit feedback,
flashlight and front/back switching. Capture/outbox transactions are unchanged.

No schema, Security Rules, authentication behavior, Firebase project/configuration,
QR payload, historical snapshot, Time In review or 25 x 30 mm sticker change.
Attendance remains Present/Time In; Time Out is explicitly unsupported. Meeting
start/end schedules, notifications and complete registration totals are unavailable.
No fake controls, dates, registration denominators or progress percentages were
introduced. Local meeting counts remain provisional and device-scoped. Session
online/offline is labeled as the last authorization result, not live reachability.
Excel/PDF/import functionality remains in web administration.

Modified/created source files:
- apps/mobile/src/theme/{tokens.ts,fonts.ts}
- apps/mobile/src/components/{screen.tsx,tab-bar.tsx,ui.tsx,icon.tsx,design.tsx,scanner-frame.tsx}
- apps/mobile/src/app/(tabs)/{index.tsx,more.tsx}
- apps/mobile/src/{students/student-screen.tsx,meetings/meeting-screen.tsx,scanner/scanner-screen.tsx}
- packages/shared/src/{index.ts,constants/mobile-redesign.ts}
- apps/mobile/tests/{theme.test.ts,mobile.e2e.ts,meetings.e2e.ts,sync.e2e.ts,redesign.e2e.ts}
- apps/mobile/playwright.redesign.config.ts
- docs/{MOBILE_REDESIGN,MOBILE_UI,REQUIREMENTS,SCANNER,STUDENT_MANAGEMENT,CAMPUS_MEETINGS,DEVELOPMENT_PROGRESS}.md

The first verification run was interrupted when local tools stopped responding.
On resume, pending typography/documentation changes were inspected rather than
assumed saved. Corrected the ScrollView ref to React ComponentRef for the installed
React Native API. Restored the latest existing demo emulator export without reset.
Final exact validation results and remaining acceptance gates follow below.

Final verification on resumed connection:
- PASS: all 116 unit/tooling tests; explicit final root test exit code 0. Coverage
  includes SQLite atomic capture/outbox rollback/reopen, duplicate/campus checks,
  dependency-ordered sync retries and session races. Expanded theme assertions
  cover mint text and gradient endpoints at 4.5:1. Logs under ignored
  .artifacts/mobile-redesign/unit-tests.log.
- PASS: full strict TypeScript after the ref fix (root exit code 0) and repository
  lint across tooling/all workspaces. No new dependency or native rebuild needed.
- PASS: 20 final Edge mobile-width cases across sequential selected suites:
  7 redesign cases (320/390/768 px in light/dark plus scoped campus/real shortcuts),
  5 navigation/theme/keyboard/recovery, 2 student CRUD/history/duplicate/roles,
  2 meeting lifecycle/roles, 2 QR reprint/replace/bulk/roles, 1 held-refresh load,
  and 1 mobile sign-in/failure/campus/refresh/sign-out. No isolated Firebase fixture
  reset was run. New test records were synthetic. Final loading case 5.9 s and
  auth case 14.8 s are browser test durations, not native response-time promises.
- PASS: actual Android/iOS Expo Go preview manifests and bundles HTTP 200 with
  dev=false, 6,507,698 / 5,900,575 bytes respectively. Compilation only, not native
  camera execution or device acceptance. Saved metadata in ignored artifacts.
- Visually inspected light/dark dashboard and student workflow captures. Confirmed
  computed browser tab font is system-ui/sans-serif. Screenshots remain local.

Restored Expo Go lab at exp://192.168.1.58:8089 with the existing demo-only gateway.
Open .artifacts/expo-go-lab/connect.html for its connection QR. Reload the project;
preview mode intentionally has no Fast Refresh. Do not clear app data or outboxes.

Known limits/next step: physical Tecno/iPhone continuous camera scans, flashlight/
front-camera behavior, sound/haptics, reduced-motion settings, airplane-mode capture,
restart persistence, multiple disconnected scanners and Epson L5290 actual-size
25 x 30 mm printing still need acceptance. Emulator cold calls remained noticeable;
no universal latency/FPS or production-ready claim is made. Complete registration
statistics/progress, Time Out, notifications and configured schedules are not new
features in this UI milestone. Production privacy/native backup/release gates remain.

Saved a new unique emulator snapshot after verification:
.firebase-emulator-data/exploration-1796391115232-832c1b2b (export succeeded).
Stopped only the identified temporary QA Metro on 8087. Demo emulators and phone
lab 8089 remain available; gateway health returned demo-campuslife/synthetic-lab.


## Phone preview follow-up - old design / native SQLite report

User reported ExpoSQLite missing from an Android runtime and then an old-looking
layout after opening the project. User identifies Expo Go as version 58. Expo
install --check passed; npm ls shows one Expo 58.1.1 runtime, one modules-core
58.2.1 and SQLite 58.0.18, matching bundledNativeModules. Both running 8081/8089
manifests advertise SDK 58. Port 8081 is development; approved 8089 is preview.
Actual Android bundle from 8089 contains the new welcome/banner/statistic copy.
No platform-specific Home override exists. These checks do not establish which
bundle the phone rendered or resolve the native module failure on the device.

Added explicit --clear to the lab launcher for optional Metro cache regeneration,
retaining the same address/preview defaults. This clears generated server cache,
not SQLite/app data. All 12 tooling tests and tooling lint pass. Restarted only the
verified 8089 lab process using --clear; the separate 8081 process was preserved.
Files: scripts/expo-go-lab.mjs, scripts/expo-go-lab-support.mjs,
scripts/tests/expo-go-lab.test.mjs and this progress record. Phone confirmation
is still required; no native fix or fresh UI rendering is claimed from bundle text.


## December 4, 2026 - Visual design review refinements

Reviewed all four mobile screen presentations against the approved written green
specification. No actual reference image was attached, so exact image comparison
is unverified. Found routine outlined surfaces/buttons, inconsistent field radii/
fonts, mismatched navigation icon sizing, oversized banner spacing and dark shadows.

Implemented shared borderless cards/quiet secondary actions, retained meaningful
input/focus/status boundaries, 48 px buttons, smaller coherent banner/statistic
hierarchy, responsive 16/20 px padding, uniform 22 px navigation icons, consistent
form typography/radii and shadow-free dark cards. Normalized gradient coordinates;
flashlight state now visibly reflects its existing boolean state. Preserved business
logic, SQLite, auth/security, routes, data boundaries and all existing operations.
No dependencies or palette/attendance/schema policy changes.

Modified: apps/mobile/src/components/{ui,screen,tab-bar,design}.tsx,
apps/mobile/src/app/(tabs)/index.tsx,
apps/mobile/src/{students/student-screen,meetings/meeting-screen,scanner/scanner-screen}.tsx,
docs/{MOBILE_REDESIGN,DEVELOPMENT_PROGRESS}.md.

Initial validation: mobile strict TypeScript, lint and all 13 mobile unit tests
passed, including theme contrast and session safety. Final browser/bundle results
follow below. Device-specific acceptance and the earlier phone-native SQLite report
remain unverified by these desktop checks.

Final refinement validation:
- PASS: mobile TypeScript, mobile lint and 13 mobile unit tests (contrast/session/backup).
- PASS: 16 Edge browser cases across selected suites: 7 responsive redesign checks
  at 320/390/768 px in light/dark with scoped campus/real shortcuts; 5 navigation,
  appearance, keyboard and recovery checks; 2 student CRUD/history/role/duplicate
  checks; 2 audited meeting lifecycle/role checks. Existing business workflows pass.
- PASS: Android/iOS preview bundle fetches HTTP 200, dev=false, respectively
  6,508,188 / 5,901,065 bytes. This is compilation, not on-device rendering evidence.
- Visually inspected updated light dashboard and narrow dark dashboard screenshots.
  Captures remain under ignored .artifacts/mobile-redesign. No image-reference
  pixel comparison or native camera/FPS claim is made.

Next: verify these refinements on the user's phone, including the unresolved report
of an older-looking UI/native SQLite failure. Physical scan/offline/multi-device and
actual-size printing acceptance remain pending. Reload the existing 8089 preview
without clearing Expo Go data. No backend/billing/deployment changes were made.

Stopped temporary 8087 QA preview after validation; retained the 8089 phone lab and
demo emulators. Requested a new unique emulator snapshot to preserve test state.


## December 4, 2026 - Development SVG warning and disabled web sign-in

Reproduced the complete console message behind the user's WebShape stack:
React received false for non-boolean DOM attribute accessible. Decorative
GradientCard SVG now uses aria-hidden/focusable on web and accessible=false only
on native. Preserved pointer-events:none and all gradient/data/auth behavior.
Added development-mode Playwright coverage; production React suppresses this
warning, explaining why earlier preview-only error checks did not identify it.

Separately reproduced 8081 Sign in disabled despite both populated fields. Browser
showed the missing-emulator-configuration message. Neither apps/mobile/.env nor
.env.local existed. Copied the existing demo-only .env.example to ignored .env
without overwriting a file, and restarted only the identified 8081 Expo process
with the supported runtime and --clear. It now loads the emulator variables.
.env uses localhost for computer/browser; phones must use the separate 8089 lab,
which injects the LAN gateway address. No live service, credentials, security rules,
DB schema or authentication policy/code was changed. No phone storage was reset.

Files: apps/mobile/src/components/design.tsx,
apps/mobile/{playwright.svg.config.ts,tests/svg.e2e.ts}, local ignored .env,
and this progress document. Final regression results follow below.

Final development regression: both browser cases passed (25.8 s): zero console/
page errors while rendering/toggling theme/navigating through the decorative SVG,
and enabled demo Serving One sign-in, successful emulator authorization and sign-out.
Earlier SVG-only case also passed before configuration recovery. Mobile TypeScript
and lint results are checked after these test edits. No actual phone sign-in, native
SQLite availability or native camera acceptance is inferred from this browser result.


## Phone UI mismatch diagnostic - development mode comparison

User supplied an Expo Go screenshot confirming the earlier gold/More layout, then
reported that 8081 shows the new design while 8089 still shows the old one. Prior
server bundle checks alone did not establish what the phone was executing. Changed
only the running 8089 lab to explicit --dev-tools --clear, matching 8081 development
mode while retaining the demo LAN gateway, same project/address and SQLite data.
Both manifests now advertise SDK 58 and dev=true. This is a diagnostic runtime
change, not proof that preview mode caused the mismatch. Phone confirmation is
still required. No app storage, outboxes, schema, permissions or billing changed.
Restart command: scripts/dev-npm.cmd run dev:mobile:lab -- --host 192.168.1.58 --dev-tools --clear
Earlier HMR connection problems remain a possible device/network limitation; do
not treat another bundle compile as physical acceptance.


## December 4, 2026 - Actual uploaded UI reference implementation

User confirmed that the development-mode 8089 phone lab now displays the current
UI and that they are already signed in. Those are user-reported UI/login outcomes,
not acceptance of scanning, restart persistence or multiple offline devices.
User subsequently supplied the actual four-screen green reference image and asked
to clone its interface. It supersedes the earlier text-only visual approximation.
An intermediate edit batch was not executed when automatic approval review hit
its usage limit. Resumed only after user requested continuation; inspected saved
state and retried the normal approval path successfully, without bypassing review.

Implemented: fixed shared header with circular book mark/two-tone brand/profile;
compact green welcome waves and campus silhouette; slim authorized campus picker;
compact tinted 2x2 statistic tiles; rounded gradient primary actions; full mint
active tabs; compact students with circular initials, QR selection and circular
floating Add; compact meeting cards; responsive square scan frame with center icon
and flashlight/camera-switch overlays over the real camera preview. Kept current
search submission, permissions, forms, histories, replacement/printing, meeting
lifecycles, offline caches/capture/outboxes and synchronization. Readiness details
remain accessible via Home disclosure. No fake notifications, denominators,
schedules, QR records or sample people were introduced. No dependencies added.

Visual inspection caught decorative gradient layering hiding icon-only controls;
corrected with a foreground layer, then reran responsive checks. Gradient IDs use
useId to avoid collisions across multiple cards/buttons. Dark gradient endpoint
is tokenized separately to preserve readable primary button text.

Modified: apps/mobile/src/components/{screen,ui,design,icon,tab-bar,scanner-frame}.tsx,
apps/mobile/src/{app/(tabs)/index,students/student-screen,meetings/meeting-screen,
scanner/scanner-screen}.tsx, apps/mobile/src/theme/tokens.ts,
packages/shared/src/constants/mobile-redesign.ts,
apps/mobile/{playwright.svg.config.ts,tests/redesign.e2e.ts,tests/svg.e2e.ts,tests/theme.test.ts},
docs/{MOBILE_REDESIGN,DEVELOPMENT_PROGRESS}.md.

Verification results and device limitations follow below.

Final reference-match validation:
- PASS: mobile strict TypeScript, zero-warning mobile lint and all 13 mobile unit
  tests. Token contrast now checks both primary-action gradient endpoints.
- PASS: 20 distinct selected browser regressions across runs: 7 responsive/shortcut
  checks, 5 navigation/theme/keyboard/recovery, 2 student CRUD/history/role/duplicate,
  2 meeting lifecycle/role, 2 QR reprint/replace/bulk/role, 1 held-refresh search and
  1 development-mode SVG accessibility/console check. Responsive cases reran after
  the foreground layering correction. A further fixed-header/form-scroll assertion
  was added to the shortcut case and passes. Its initial ambiguous header selector
  was corrected using per-screen header test IDs; no failing assertion was waived.
- PASS: final Android/iOS bundles HTTP 200, dev=true, 8,727,054 / 8,017,275 bytes.
  Bundle compilation does not establish native camera, FPS or physical acceptance.
- Visually inspected final light dashboard, narrow dark dashboard, expanded student
  actions and compact Synthetic-only student rows. Corrected hidden button icons
  during that inspection. Artifacts remain ignored/local, not production seeds.

Restored latest saved demo state before workflow tests; no isolated Firebase fixture
reset or real student seed. The 8089 phone lab is running with --dev-tools because
that is the mode the user confirmed displays current UI. Do not clear Expo Go data.
Current reference UI still needs on-phone visual acceptance, especially native scan
control overlays/frame. Mandatory Time In review and all prior physical/security/
privacy/backup/printing/release gates remain. No notification implementation, fake
registered totals, percentages, schedules, cloud deployment or billing change.

Saved unique snapshot exploration-1796397676074-1dbe3928 successfully. Stopped
only temporary QA Metro 8087; phone lab 8089 and demo emulators remain available.


## December 4, 2026 - Meetings wireframe follow-up

User requested the Meetings page specifically match the supplied wireframe.
Implemented the concise Meetings heading/subtitle, Create New Meeting gradient
button, Upcoming/Active/Past segmented control and compact tappable calendar/
status/date cards with chevrons and mint active surfaces. Upcoming is the default.
Closed/cancelled status badges are neutral. Real view filtering uses canonical
status and Manila date; after saving an action, the affected meeting stays visible
in its corresponding view. Active count is scoped to loaded records.

Moved campus selection, manual load/cache controls, date/status filters, All loaded
meetings, selection clearing and native offline setup/import into Meeting tools.
The card disclosure retains select/share/edit/close/reopen/cancel and selected
Continue to Scan. Existing role checks, reason/version validation, canonical
commands, selection authorization, SQLite/outboxes and pagination remain intact.
Current selected-meeting local summary may display its actual total; no complete
campus denominator, percentage or progress is invented. Cards explicitly show
Schedule not set because the schema contains no start/end schedule.

Files: apps/mobile/src/meetings/{meeting-screen.tsx,presentation.ts},
apps/mobile/src/components/icon.tsx, packages/shared/src/constants/mobile-redesign.ts,
apps/mobile/{package.json,playwright.meeting-layout.config.ts},
apps/mobile/tests/{meeting-presentation.test.ts,meeting-layout.e2e.ts,meetings.e2e.ts,
redesign.e2e.ts,mobile.e2e.ts},
docs/{CAMPUS_MEETINGS,MOBILE_REDESIGN,DEVELOPMENT_PROGRESS}.md.
No dependencies, schema, auth/security, billing or deployment changes.

Validation: 15 mobile unit tests pass (including two display/date cases), mobile
TypeScript and lint pass. Real emulator lifecycle/role cases (2), responsive/
shortcut cases (7), navigation/theme/recovery (5) and read-only wireframe cases (2)
pass: 16 distinct browser regressions across selected suites. Wireframe fixtures
are Synthetic-only intercepted list responses, never canonical writes; actual
lifecycle tests separately exercise Functions. The first wireframe test exposed
missing web aria-selected; fixed the component and retained the assertion. Added
visible keyboard focus. Final light 390 px and dark 320 px snapshots were visually
inspected. Native bundle results and remaining acceptance limits follow below.

Final native bundle fetches: Android/iOS HTTP 200, dev=true, 8,732,289 / 8,022,510
bytes respectively. Compilation only; current Meetings layout still needs phone
visual acceptance. Native offline setup/selection and all physical scanner/restart/
printing/privacy gates remain. Saved a unique emulator export after Synthetic
workflow checks; no prior snapshot overwritten. No phone data was cleared.


## December 4, 2026 - Gradient blending refinement

User reported poorly mixed gradients on the device. Replaced two-stop primary
button gradients with vertical, hue-consistent three-stop blends. Added hero
midpoints, removed abrupt decorative circles, reduced wave/building opacity and
replaced pale dark-mode action endpoints with closer fresh greens. Tokenized
all stops; contrast checks cover midpoints as well as endpoints. Preserved existing
foreground layering/unique SVG IDs and all interaction/data/business logic.

Files: apps/mobile/src/{theme/tokens.ts,components/ui.tsx,components/design.tsx},
apps/mobile/tests/theme.test.ts, docs/{MOBILE_REDESIGN,DEVELOPMENT_PROGRESS}.md.
Mobile TypeScript, lint and 15 unit tests pass. Final visual/bundle checks follow.
No dependencies, schema, authentication, offline store or backend changes.

Final checks: 8 browser cases passed (6 responsive light/dark dashboard cases and
2 read-only Meetings layout cases). Visually inspected the light Create button
and dark Home blend. Android/iOS development bundles returned HTTP 200 with
8,732,410 / 8,022,631 bytes. These are desktop/bundle checks, not device color or
banding acceptance. Phone lab 8089 remains in the confirmed development mode;
reload there to evaluate actual gradients. No phone data was cleared.


## December 4, 2026 - Android gradient bounds correction

User supplied a native screenshot showing a clear rectangular gradient cutoff on
Home cards and the Scan button, with solid strips on the right/bottom. The prior
color-stop refinement did not address this geometry problem. Replaced percentage
SVG viewport/Rect sizes inside padded containers with measured outer onLayout
width/height and explicit numeric dimensions. Added a shared bounds hook with
finite/positive-size validation and unchanged-size state reuse. Secondary buttons
do not install unnecessary layout listeners. Decorative backgrounds remain clipped,
noninteractive and behind the existing foreground. No dimensions are hardcoded to
a phone model and orientation/font-scale changes trigger new measurements.

Files: apps/mobile/src/components/{use-gradient-bounds.ts,design.tsx,ui.tsx},
apps/mobile/{playwright.gradient.config.ts,tests/gradient-bounds.e2e.ts},
docs/{DEVELOPMENT_PROGRESS,MOBILE_REDESIGN}.md. No data, schema, auth, outbox,
QR, dependencies or backend changes. Mobile TypeScript/lint and all 15 unit tests
pass. New browser tests assert numeric full-container SVG coverage while resizing
390/320/768 px in both light and dark modes; both cases passed. Final layout and
native bundle results follow. This geometry correction requires phone confirmation;
web bounds checks cannot prove Android's final rasterization.

Final verification: 8 browser cases passed (2 measured-bounds/resize plus 6 responsive
light/dark layouts); Android/iOS development bundle requests returned HTTP 200.
Native rasterization remains unverified until the user reloads the phone. The
8089 development lab and emulator data remain intact; only temporary QA 8087 was
stopped after verification. No SQLite/Expo Go storage reset was performed.


## Popup feedback and simpler meeting/scanner UX

User requested popups instead of bare action text and a less complex relationship
between Meetings and Scan. Implemented one root-level themed FeedbackProvider and
focus-scoped ActionFeedback. Dismissible, accessible floating popups now present
action results/errors in students/forms, meetings/forms/setup sharing, account,
QR replacement/preview and synchronization/review. Normal action messages persist
until dismissed/replaced; scan feedback times out without blocking the camera.
Manual sync results use actual current worker messages; background sync does not
spam popups. Popups never create/confirm/alter records. Inactive mounted screens
are hidden from accessibility to prevent duplicate offscreen controls.

Open meeting cards have Scan Attendance directly. It awaits the existing authorized
selection/persistence before navigating; Select-only/admin controls remain. Scan
without selection offers one chooser opening Active meetings. Selected Scan shows
meeting/campus/date, explicit Start and Change meeting. Zero-cache preparation and
explicit additional-page controls remain; help/sync/cache details are folded under
Offline preparation. Capture is not gated on network or a positive cache count;
existing provisional registration scanning and atomic SQLite/outbox logic remain.
Successful capture popups include actual name/Time In after commit, without a
blocking success confirmation. Web shows real selection/session context but still
explicitly does not offer native camera/offline capture.

No Firebase/auth/schema/Rules, attendance/time-review, QR payload/sticker, SQLite,
outbox or synchronization-policy changes. No dependencies added. No storage reset.

Files: apps/mobile/src/components/{action-feedback.tsx,icon.tsx,screen.tsx},
apps/mobile/src/app/{_layout.tsx,account.tsx,qr.tsx},
apps/mobile/src/{students/student-screen.tsx,meetings/meeting-screen.tsx,
scanner/scanner-screen.tsx,scanner/scanner-screen.web.tsx,sync/sync-screen.tsx,
qr/replace-panel.tsx,qr/print-preview.tsx},
packages/shared/src/constants/mobile-redesign.ts,
apps/mobile/{playwright.feedback.config.ts,tests/feedback.e2e.ts},
docs/{MOBILE_UI,CAMPUS_MEETINGS,SCANNER,DEVELOPMENT_PROGRESS}.md.

Verification uncovered a QR value import removed during cleanup; restored it and
rebuilt the isolated QA bundle before repeating QR workflows successfully. The new
direct-flow test exposed inactive mounted tab controls in accessibility; fixed the
screen focus metadata and retained the assertion. Popup screenshot was visually
inspected. All new registrations/meetings were Synthetic; UI meeting fixtures were
read-only intercepted lists. Final exact counts/results follow below.

Final validation: PASS all 119 repository unit/tooling tests (including SQLite
atomicity/outbox/restart/idempotent-sync tests), full repository TypeScript and
lint (explicit root exit codes 0). PASS 25 distinct selected browser cases across
runs: students 2, meetings 2, QR 2, mobile auth 1, held-refresh loading 1, new popup/
direct-scan 1, navigation/theme/recovery 5, responsive/shortcuts 7, meeting layout 2,
gradient bounds 2. QR cases were repeated successfully after the import fix and
fresh QA rebuild; no failing assertion was waived. New popup/direct-flow coverage
checks nonblocking input, dismissal, persisted browser selection and Active picker.
Read-only fixtures do not establish native SQLite/camera behavior. The browser
fallback remains explicitly native-only for capture.

Critical scanner storage/authorization/camera errors remain until dismissed;
noncritical scan feedback auto-dismisses. Existing provisional offline meeting
setups also expose direct Scan Attendance after authorized selection. Background
sync status is not converted into unsolicited repeated popups.

Current phone UI, popup sizing/announcements, camera/feedback and offline/multiple-
device behavior still need physical acceptance. The earlier native-only gates,
mandatory Time In review, privacy/native backup/printing/release gates remain.
No real data seeds, cloud deployment or paid services were introduced.

Saved unique emulator snapshot exploration-1796401336279-ecca39b2 successfully.
The 8089 development lab remains available; no Expo Go/SQLite data was cleared.
Native Android/iOS compilation passed with the new popup and scanner components.
Speech-announcement failures are isolated so the visual popup remains available.
Stopped only temporary QA preview 8087 after validation. Reload 8089 on the phone
and check popup placement, direct selection/start and continuous offline scans.
