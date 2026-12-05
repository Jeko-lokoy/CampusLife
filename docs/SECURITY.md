# Firebase security and privacy design

Phase 4 implements emulator-tested Firestore Rules and authorized campus Functions.
Phase 6 adds local mobile/web sign-in, server-generated per-device sessions and native
SecureStore credential persistence with a 24-hour offline grant. Production enrollment,
local database encryption and device verification remain pending. Do not enter real
student data. See BACKEND_DECISION.md and AUTHENTICATION.md.

## Authorization

Enhancement Phase 2 accepts only Administrator and Serving One in active profiles and claims. Account changes require the administrator callable. Meeting creation is a separate permission from closing or reopening a meeting. Legacy role values remain valid historical audit evidence only. See [the current role policy](AUTHENTICATION.md#enhancement-phase-2).

Serving ones use Firebase Authentication. Set compact role and authorization-version
Custom Claims from trusted Admin code only, within Firebase's size limit. Do not
store student data or growing campus lists in claims. Refresh tokens after changes;
compare claims/version with current active profile/campus assignment documents in
Rules and Functions. Stale privileged claims cannot override online deactivation,
revocation or assignment removal. Students have no accounts or public directories.

Deny-by-default Firestore Security Rules limit role/campus reads and query shapes.
Rules are not filters: queries must prove campus restrictions. Canonical domain
writes, snapshots, audit, receipts, summaries and history are server-only. Clients
cannot change roles, claims, assignments, authorization expiry or device revocation.
Unknown collections remain denied. Test both allowed and adversarial access.

Cloud Functions Admin SDK bypasses Rules, so each command independently validates
identity, current active account, claims/version, campus, device, role and input.
Use least-privilege server identities, trusted timestamps and transactionally
protected deterministic paths. Only campus leaders/admins may correct attendance
with a reason or change classification. Serving ones register/scan assigned campuses
only. Never trust client-submitted roles, snapshots, expiry or classifications.

Firestore reads whole documents; it cannot redact fields in an allowed read. Split
differently restricted fields before granting broader access. Keep membership,
contact, token mappings, history, audit and exports private. Stickers show only name
and opaque QR. Minimize cached data, logs, error details and report disclosure.

## Local protection and secrets

Public Firebase app config identifies a project; it does not authorize access.
Never bundle Admin SDK credentials, service-account keys or credential files.
Backend uses managed identities/appropriate secret storage. Commit placeholders
only; never log authentication tokens or personal student data. Authorize/audit
exports and document retention, safe sharing, device loss and deletion procedures.

Secure Store protects credentials, not the entire SQLite database. SQLite is not
encrypted by default. Evaluate SQLCipher/native build compatibility, device locks,
backup exclusions and recovery/key lifecycle before sensitive offline use. Verify
Expo-compatible Firebase Auth persistence rather than assume browser storage works
or meets the secure credential requirement. Never silently erase pending outbox
records on sign-out, expiry or conflict. Device revocation cannot reach a fully
offline phone immediately; bounded offline leases limit that exposure.

QR codes can be copied; serving ones verify identity visually. Replacement revokes
old tokens transactionally and syncs revocations. Membership changes are explicit,
authorized, effective-dated and audited; attendance frequency never changes them.

## Emulators and billing

Use demo-campuslife consistently across Auth/Firestore/Functions/Hosting emulators,
with synthetic data. Future development clients must require emulator endpoints
and fail closed if any are absent. No production fallback. Emulation alone does not
verify production IAM, index enforcement, quotas or deployment configuration.
Test Rules and Functions separately for wrong campus, stale claims, inactive accounts,
revoked devices, malicious payloads, retries and missing authentication.

No paid services, billing linkage, plan upgrades or paid deployment without explicit
user approval. Production Cloud Functions currently require Blaze; local emulation
does not require upgrading. Hosting approval is separate from billing approval.
Do not promise the full production system runs on Spark. The local launcher uses verified portable Node 22 and Java 21 runtimes.
See FIREBASE_DEVELOPMENT.md for setup, test coverage and release boundaries.

## Philippine privacy review

Retain local organizational/legal review before deployment: lawful basis/notices,
sensitive religious information, minors and guardian procedures, controller/processor
duties, access/correction, retention/deletion, cloud location/transfers, breach response
and applicable registrations/agreements. These are review topics, not a compliance
conclusion. The Act's definitions and sections 11-13, 16, 20 and 21 inform the review;
Firebase does not remove these duties. https://privacy.gov.ph/data-privacy-act/

References:
- https://firebase.google.com/docs/auth/admin/custom-claims
- https://firebase.google.com/docs/firestore/security/get-started
- https://firebase.google.com/docs/firestore/security/rules-query
- https://firebase.google.com/docs/firestore/security/rules-fields
- https://firebase.google.com/docs/functions/get-started

Phase 4 enforcement: functions/seed initialization refuses non-demo projects and
missing/non-loopback emulator endpoints. Hosting/Functions predeploy hooks fail.
Rules require current profile role/version, active campus assignment (except global
administrator), token-bound device owner, unrevoked status and unexpired grant.
Lists are bounded to 100; all direct client canonical writes and private token/receipt/
metadata reads are denied. Unknown paths default-deny. Functions independently read
current authorization in their transactions. Phase 4 originally exposed campus-context and administrative campus creation.
Phase 6 adds session commands and current Firebase identity checks; production JWT
verification/App Check/IAM and full feature authorization remain release work.
Demo fixed device documents are service/Rules fixtures, not global account claims.
No live fallback or billing change.

Phase 6 supersedes the fixed-device enrollment limitation above: seed global claims
now contain role/version only. Fixed device documents remain solely Rules/service
fixtures; actual apps enroll distinct server-generated devices using custom tokens.
Malformed bearer requests now fail UNAUTHENTICATED at the identity boundary.
Native offline grants trust SecureStore and expire within 24 hours; they cannot
detect remote revocation while disconnected. Known online denial removes cached
entitlement; future data actions must check canAccess at action time and enforce
server authorization independently. No SQLite/outbox is opened or erased by auth.
See AUTHENTICATION.md for storage-failure, clock and production limits.

Phase 7 student commands enforce current role/campus/device plus active campus,
immutable campus, strict inputs and optimistic versions. Membership changes require
leader/admin authorization and a reason; server-time/versioned history and audit
are immutable to clients. Canonical direct writes remain denied; Rules preserved.
Native registration SQLite is unencrypted and synthetic-data-only. UID/campus query
partitioning does not claim cryptographic device isolation. No real student data
until encryption/backup/device/release review. See STUDENT_MANAGEMENT.md.

Phase 8 getQrBatchCall independently checks print permission, current campus/device
access, active student and unrevoked mapping. replaceQrCall requires leader/admin,
reason and expectedVersion, with current transaction authorization and immutable
audit/retry receipt. Print-only DTOs exclude contact/grade/classification; payloads
remain opaque identifiers. Local HTML escapes names, blocks remote resources and
checks owner/campus/grant for export actions. SQLite print caches and OS cache PDF/PNG
files are not encrypted or remotely revocable; retention/backup/sharing safeguards
remain release work. Pending drafts and stale offline caches are explicitly labelled.
See QR_STICKERS.md. Firestore Rules and deployment/billing blocks are preserved.

## Phase 9 meeting authorization

Meeting Functions independently check current profile/claims version, campus,
device and active campus. Management requires leader/admin permissions; readers
remain campus scoped. Reason/version guards protect changes; cancelled dates
remain reserved. Setup codes disclose UUIDs/date/title but confer no authority.
Local unencrypted caches and offline status staleness remain release limits.
See CAMPUS_MEETINGS.md; direct writes, billing and deployment guards are unchanged.

Phase 10 scanner DTOs exclude contact numbers; current scan permission and campus/
device checks gate preparation. Native capture checks the bounded grant before
writing and preserves raw untrusted time/snapshots. Cache revocation can be stale
offline. SQLite remains unencrypted and synthetic-data-only. Camera permission is
requested explicitly; microphone and background audio are disabled. See SCANNER.md.

Phase 10 adds a native-only canRecordOfflineAttendance check. A still-valid bounded
grant can authorize local capture while a background network refresh is pending;
expiry, rollback, wrong campus and known denial still fail closed. Initial loading
without a saved grant authorizes nothing. General canAccess and canonical calls
retain their prior online/refresh behavior. Capture does not await network refresh.

Phase 11 uploads require current synchronize access and origin ownership; only
correct_attendance roles may approve/reject times with version/reason guards.
Review audits preserve complete before/after decisions and canonical changes.
Historical membership, archive/token/device revocation and campus/meeting date are
rechecked server-side. Private new collections retain Rules default deny; Functions
independently authorize Admin SDK access. See SYNCHRONIZATION.md.

## Phase 12 administration

Serving-one provisioning/role changes require current global manage_serving_ones
permission; campus leaders receive assigned-campus directory DTOs only. The server
never accepts caller-selected claims. Provisioning stages an inactive profile before
Auth changes, then reauthorizes and activates it after Auth/claims success. Failures
remain inactive and resumable with a bounded lease. Another administrator must manage
the caller's own account. Device revocation is separately audited and replay-safe.
Audit DTOs redact token/contact/credential details; server originals remain private.
Every admin endpoint independently authorizes Admin SDK operations. Browser memory
and refresh presentation do not grant offline web access. Existing deployment/billing
guards remain enabled. See WEB_ADMINISTRATION.md for recovery and limits.

## Phase 13 import/export controls

Bulk import requires current edit_student and only creates registrations. Reports,
rosters and each export/print authorization require generate_reports in the selected
campus, checked independently by Functions. Current campus/profile/claim/device
restrictions and source revision checks prevent stale or cross-campus exports. New
export receipts remain Rules default-denied. Uploaded Excel files are local-only,
bounded by compressed and streaming expanded sizes; formulas and nontext cell objects
are rejected, not executed. Exports write strings rather than spreadsheet formulas,
omit QR/account secrets, and omit contacts by default. Export authorization is audited;
local file retention/encryption and native file adapters remain outside this milestone.
See IMPORT_REPORTS.md for data handling, read limits and unverified production behavior.

Phase 13 tests saved workbook totals, typed Manila dates/times, string contacts,
formula-object rejection and bounded ZIP expansion, plus server report/import/export
scope and revision guards. The ZIP dependency is pinned to its advisory-patched
0.8.3 release. Current audit results, remaining transitive issues and the large
lazy-loaded file-library chunk belong in Phase 14 hardening; no forced dependency
downgrade or live security/cost readiness is implied by local verification.

## Phase 14 hardening

Campus data reads require current active campus status in Rules and Functions.
Administrators retain campus metadata management and audit access. Hosting uses
DENY framing, no-store and denies unused browser permissions. The approved web
inactivity window is 15 minutes; expiry hides the workspace while sign-out finishes.
Pending mobile SQLite records are preserved. No known npm audit findings remain after the runtime/re2 patch pass;
real-data/deployment acceptance is still blocked. See PHASE14_VERIFICATION.md.

### Current dependency audit status

The runtime/re2 pass resolved the previous remaining finding. Current npm audit:
zero known vulnerabilities. re2 1.27.2 is rebuilt and tested for the Firebase Node
22 ABI; native Hosting RE2 is required before emulator startup. Web/mobile tooling
uses the supported workspace-local Node 24.23 runtime. See DEVELOPMENT_RUNTIME.md
for setup/rebuild commands and DEVELOPMENT_PROGRESS.md for evidence. Audit status
does not replace privacy, physical/native, production or real-data acceptance.

## Android backup configuration follow-up

Future native Android builds explicitly disable backup and provide app-wide legacy,
cloud and device-transfer exclusion rules, including SQLite and SecureStore data.
See LOCAL_DATA_PROTECTION.md for generated-configuration evidence, recovery tradeoffs
and limits. SQLite remains unencrypted; iOS backup and actual Android restore/device
behavior remain unverified. No pending records are erased and no real-data approval
is implied. Hardware targets are recorded in DEVICE_ACCEPTANCE.md.

## Optional private Expo Go lab

EXPO_GO_LAB.md describes an explicit private-interface gateway for the Expo Go test
session. Underlying Auth/Functions/Firestore/hub bindings remain localhost; only
allowlisted app Auth/callable routes are proxied on the selected assigned RFC1918
IPv4. No admin/Firestore proxy, live fallback, public tunnel or firewall change is
implemented. This is synthetic-data-only emulator tooling, not production network
security. Existing role/campus/device validation stays in Functions. Native backup
rules and SQLite encryption do not become active inside Expo Go.
