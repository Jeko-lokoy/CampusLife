# Phase 3 shared domain contracts

Implemented in packages/shared; exported from @campuslife/shared. These are pure
TypeScript schemas/rules, not Firebase security, storage, scanning or printing.

## Data and validation

Zod schemas are the source of inferred TypeScript types for roles, campuses,
student registration/records, meeting creation/records, raw attendance, history,
classification-change audit data, correction commands and authorization context.
Objects reject unknown fields except the read-only duplicate-warning projection,
which deliberately accepts full student records and discards unrelated fields.
Client registration cannot submit roles, active state, historical snapshots or QR
replacement. Correction commands cannot submit a forged canonical audit actor.
Backend authorization and server-derived audit remain required. The registration
schema represents entered fields; a future offline registration service adds its
cryptographic QR token before persistence/outbox upload. The backend must validate
that separately and reserve token uniqueness transactionally.

Boundary representation decisions (not new product features):

- Entity IDs are validated UUIDs normalized to lowercase. Firebase account UIDs
  are separate nonblank identifiers up to 128 characters without path separators.
- Instants are UTC ISO strings with milliseconds, e.g. 2026-12-03T04:00:00.000Z.
  Adapters must convert Firestore Timestamp and SQLite values at boundaries.
  meetingDate is a real YYYY-MM-DD calendar date. toManilaMeetingDate explicitly
  uses Asia/Manila, independent of the device's local timezone.
- Input bounds: names/titles/campus names 200 characters, grade/year 80, campus code
  30, contact number 40, correction reason 1,000. Required text is trimmed and
  rejects embedded ASCII control characters. These are documented transport bounds
  to revisit deliberately if actual requirements need longer values.
- Contact numbers remain strings, preserving leading zeros and optional +, spaces,
  parentheses/hyphens. No numeric coercion or Philippine-only phone format. Omit
  missing optional contacts; UI/import adapters must deliberately handle blank cells.
- Student classification is required; attendance frequency never changes it.
  Attendance status is Present only. Derived attendance classification/summary
  projections are separate from raw capture input, never inferred from membership.

Use schema.safeParse for user-entered input and map errors without logging PII.
Typed functions still validate runtime inputs; TypeScript types alone are not trust.
Request-size/page limits must be enforced at future backend boundaries before
loading unbounded arrays; these functions are not HTTP request handlers.

## Pure policy

canPerform checks an explicit permission, active profile/device evidence, matching
claim/profile role and authorization version, and valid assigned campus UUID.
System Administrators may use global administration and all valid campuses;
Campus Serving Ones manage assigned campuses; Serving Ones register/scan/read
permitted records/generate stickers/synchronize only in assigned campuses.
Campus actions require an explicit valid campus even for administrators. The
coordination permission is separate from global account management.

This function DOES NOT verify tokens, fetch assignments, enforce an offline lease
or prove device authorization. Later trusted Functions/Rules must load and verify
those facts. Passing attacker-supplied context to it is not authentication.

checkAttendanceEligibility checks active student, campus match, open meeting and
local duplicate evidence for a current capture. It does not save anything or
reserve uniqueness. Do not reuse its current-open requirement to reject delayed
offline uploads; future server replay needs the capture-window policy in OFFLINE_SYNC.md.

## Classification and summaries

classifyAttendance considers prior valid meeting history for the target student,
excluding the current meeting, future meetings, voids and cancelled meetings.
An incomplete history explicitly yields provisional=true. It does not assert
server confirmation. Complete history across relevant campuses is caller-owned.

recalculateAttendanceClassifications computes classifications from the full supplied
canonical history after correction. It returns a new projection and never modifies
records or membership. Manila meeting date orders meetings; normalized meeting UUID
breaks cross-campus same-day ties deterministically. Device capture time is not a
meeting ordering source. Same-campus same-day meetings must already be reconciled
to one UUID by the later repository/backend. Conflicting duplicates throw rather
than silently choosing a stale history version.

summarizeAttendance requires a projection with historical student-classification
snapshots and already-derived attendance classification. It never recalculates New
Ones from a filtered report range. Both dimensions independently sum to Total
Gathered, with four cross cells. Across meetings, totalGathered means attendance
entries and uniqueStudents means distinct students. Duplicate canonical meeting/
student pairs count once; conflicting snapshots/void versions require reconciliation.
Voided/cancelled records are excluded. Input scope and synchronization/provisional
labels remain the caller's responsibility; no combined confirmed count is claimed.

findPossibleDuplicateStudents warns on normalized same-campus full names, excluding
the record itself. Normalization uses NFKC, whitespace folding and lowercase; it
never merges records or claims identity. This is not fuzzy/global person matching.

## QR and stickers

Version CL1 encodes exactly 32 cryptographically random bytes as 43 unpadded,
canonical base64url characters (47 bytes including CL1:). Future Expo Crypto
generation must supply the entropy; validation cannot prove randomness. No generator,
QR image, printing, token lookup, revocation or rotation exists in this phase.
formatQrPayload uses an existing token, so formatting/reprinting does not rotate it.
parseQrPayload rejects malformed formats; a valid shape is neither a known active
student nor proof of identity. It returns only the opaque token.

Constants preserve default 25 x 30 mm sticker / 25 mm QR area, alternative
30 x 35 mm / 30 mm QR area, minimum four-module quiet zone and 6-7 pt name.
No classification, school, contact, grade or decorative logo belongs on stickers.
No QR area reduction for long names. Real QR generation, A4 layout, vector PDF/PNG
and physical scanning/actual-size print testing remain Phase 8.

Display terminology and typed role/classification labels are centralized. Greeting
defaults to Grace to you!; Brother/Sister requires an explicit known preference.

## Verification

Run npm.cmd test, npm.cmd run typecheck and npm.cmd run lint at the root.
Shared source typechecking has no Node/browser ambient types; tsconfig.test.json
adds Node typings only for tests. Tests run via Node's runner and tsx, use synthetic
fixtures, and cover malformed input, permission boundaries, stale evidence, campus/
meeting/duplicate eligibility, correction-sensitive history, summary invariants,
QR validation and Manila date boundaries. Native bundles check compatibility;
they do not establish on-device behavior, persistence or deployed security.

Phase 6 adds validated SessionGrant (up to 100 bounded campus descriptors), a
24-hour maximum implemented grant duration, pure expiry/clock checks and shared
authentication copy. Offline evaluation accepts trusted storage evidence only;
a caller-provided JSON grant is not authentication. Transport/storage orchestration
lives in @campuslife/auth-client rather than this platform-free domain package.

Phase 7 adds strict student mutation/view/query/history contracts in
domain/student-management.ts and centralized student UI copy. Name normalization
now rejects results longer than 400 UTF-16 units for indexed-value safety. Views
omit tokens; classification events include studentVersion and initial baseline.
I/O, SQL and session transport remain in @campuslife/student-client/platform code.

Phase 8 adds qr-print.ts strict print-batch/replacement DTOs, response validation,
centralized copy and a pure 32-byte canonical base64url encoder. CSPRNG entropy is
provided by Expo Crypto/Node crypto, never inferred from token shape. New register
commands optionally carry that system-generated token; omitted legacy fields remain
omitted in canonical serialization to preserve retry digests. Rendering and SQL
remain outside this platform-free domain package.

Phase 9 adds strict meeting command/query/result and CLM1 setup schemas, canonical
URI-encoded setup round trips, lifecycle transition rules and shared meeting UI
terminology. Setup codes are separate from CL1 student tokens. See CAMPUS_MEETINGS.md.

Phase 10 adds scanner DTO/page schemas and scanner UI copy. Local capture reuses
CL1 parsing, validated meeting/student/attendance contracts, chronology-based
classification and independent summary dimensions. Classifications stay provisional
with incomplete local history. See SCANNER.md.

Phase 11 adds strict observation envelopes, review/receipt, bootstrap/pull and
canonical/history contracts. Clock evidence stays untrusted until explicit review.
The sync worker/store use these contracts and monotonically versioned caches.
See SYNCHRONIZATION.md; no web-admin/report phase is implied.

Phase 13 adds strict template/preview/report/roster/export contracts, plain-text
import validation, possible duplicate-name detection, Manila period boundaries and
pure report summaries. Both classification dimensions and all four cross cells are
computed independently; entry counts and unique students remain distinct. XLSX
parsing/rendering and browser file handling stay in apps/web, outside shared/native
code. See IMPORT_REPORTS.md for limits and authorization.
