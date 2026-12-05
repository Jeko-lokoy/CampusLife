# Proposed Firebase Firestore / SQLite model and relationship diagram

Firebase is final unless the user explicitly changes it; see BACKEND_DECISION.md.
Phase 4 implements the local campus/security foundation, initial index declarations
and synthetic emulator seeds. Phase 7 implements student mutation/history services;
meeting/attendance mutations remain planned. The complete model below is not a
claim that every feature is implemented.
Firestore is a document database; this ERD shows logical relationships, not foreign
keys. Keep UUID logical entity IDs except Auth UIDs and deterministic reservation/
attendance keys. Mutable records carry server timestamps, campus scope and version.
Archive students with history rather than deleting them.

```mermaid
erDiagram
  profiles ||--o{ user_campuses : assigned
  campuses ||--o{ user_campuses : authorizes
  campuses ||--o{ students : registers
  campuses ||--o{ meetings : holds
  campuses ||--o{ meeting_slots : reserves_day
  meetings ||--o{ attendance : records
  students ||--o{ attendance : attends
  students ||--o{ classification_history : preserves
  profiles ||--o{ devices : authorizes
  devices ||--o{ processed_sync_operations : submits
  campuses ||--o{ audit_logs : scopes
  campuses ||--o{ sync_changes : publishes
```

## Proposed document paths

| Path | Essential fields / invariant |
|---|---|
| profiles/{authUid} | display name, optional preferred address, active, role, authorizationVersion; server-controlled privilege fields |
| profiles/{authUid}/campuses/{campusUuid} | active assignment/coordination permissions; one per user/campus |
| devices/{deviceUuid} | owner UID, authorizedAt, authorizationExpiresAt, revokedAt |
| campuses/{campusUuid} | name, unique reserved code, active, timestamps |
| campus_codes/{normalizedCode} | server-only unique campus code reservation |
| campuses/{campusUuid}/students/{studentUuid} | fullName, normalizedName, gradeLevel, optional string contactNumber, classification, active, token/version, timestamps |
| qr_tokens/{sha256OfOpaqueToken} | server-only unique student/campus mapping and revoked state |
| campuses/{campusUuid}/students/{studentUuid}/classification_history/{eventUuid} | old/new classification, effectiveAt, actor, reason, recordedAt |
| campuses/{campusUuid}/meeting_slots/{YYYY-MM-DD} | canonical logical meeting UUID for this Manila date |
| campuses/{campusUuid}/meetings/{meetingUuid} | title, campusId, meetingDate, status, capture window, creator, timestamps |
| campuses/{campusUuid}/meetings/{meetingUuid}/attendance/{studentUuid} | logical attendance UUID, student/campus/meeting IDs, meetingDate, classification snapshots, timeIn, observedDeviceTime, receivedAt, device, void state, derived revision |
| campuses/{campusUuid}/processed_sync_operations/{operationUuid} | actor, device, payload digest, committed result, audit reference; server-only |
| campuses/{campusUuid}/audit_logs/{eventUuid} | actor/device, entityId/action, before/after, reason, observation/receipt timestamps; immutable |
| campuses/{campusUuid}/sync_changes/{changeUuid} | increasing campus sequence, entity reference, version/tombstone, committedAt |
| campuses/{campusUuid}/sync_metadata/current | next campus change sequence/schema version; transaction-controlled |
| campuses/{campusUuid}/meeting_summaries/{meetingUuid} | meetingDate, totals, two independent dimensions/four cross cells, revision and recalculation state |

Restrict contacts, membership classification, history and tokens. Firestore cannot
redact fields from allowed document reads: split documents if audiences require
different field access. No publicly readable student or classification documents.
QR printing consumes only authorized name/token data.

## Transactional invariants

Attendance uniqueness is the complete deterministic path: canonical meeting UUID
plus student UUID under the campus. Separate offline attendance UUIDs upload to
one document. Transactionally read operation receipt, current profile/assignment/
device, student, token, meeting and existing attendance before writes. Atomically
merge/create canonical attendance, audit, receipt, sync change and applicable totals.
Duplicate operations must not double-increment counts. Void/restore uses the same
document. Retry callbacks must not emit external side effects or change IDs.

Reserve meeting_slots/{date} and create its UUID meeting in one transaction.
Competing offline UUIDs are explicitly remapped, with audit, to that canonical ID.
Retain cancelled reservations. Remap local/outbox dependencies atomically before
attendance upload. Student registration reserves a unique token hash transactionally;
replacement revokes the old mapping, reserves the new one and records audit.
Possible name duplicates only warn; never merge solely on names.

Functions/shared validation enforce enums, required fields, current authorization,
immutable campus, references, timestamp evidence and correction reasons. Deny
client mutations of canonical data, claims, audit, receipts and summaries. Preserve
effective classification history and meeting-time snapshots. Historical corrections
trigger versioned bounded recalculation jobs; mark affected derived data pending
until revisions are consistent. Never load unbounded history into one transaction.

## Query / index plan

firebase/firestore.indexes.json now declares initial campus student/meeting/attendance/
audit composites and payload exemptions. The query plan below also includes future
shapes that must gain matching Rules/index tests in their feature phase. Nothing is
deployed; emulator query success does not prove production index enforcement.

| Query scope | Planned filters/order |
|---|---|
| Campus students | active, normalizedName, document ID cursor; classification/grade equality variants only when used |
| Campus meetings | optional status equality, meetingDate descending, document ID |
| Meeting attendance | void state, timeIn ascending, document ID; optional classification equality variants |
| Student attendance collection group | campusId + studentId, meetingDate, document ID |
| Campus sync_changes | sequence above persisted cursor, ascending, bounded page |
| Campus audit_logs | entityId/action where used, recordedAt descending, document ID |
| Campus meeting_summaries | meetingDate range, ascending, document ID |

Use scoped paths and limit/startAfter pagination, summaries/aggregations instead
of repeated full-history dashboard reads. Name search initially uses normalized
prefix matching, not an unimplemented full-text service. Collection-group queries
need campus filters and matching Rules. Rules are not query filters. Avoid growing
arrays of all attendance/students/operations, unnecessary listeners and offsets.
Exempt sensitive/unqueried large payloads from unnecessary indexes. Measure reads,
index fanout and concurrency; emulator behavior does not prove production indexes.

Each campus change gets a monotonic sequence allocated in the same transaction as
canonical mutation. This avoids timestamp/checkpoint gaps but can contend on the
campus metadata document: load-test initial campuses and revisit partitioning if
necessary. Retain receipts/change logs beyond supported offline retry windows.
Expired cursors require explicit full resync, never silent omissions.

## Expo SQLite

Tables remain campuses, cached profiles/authorization, students, meetings,
attendance, sync_outbox, sync_state and local_settings, with cached classification
history/revocations as needed. Enable foreign keys; use parameterized queries and
versioned migrations. Keep UNIQUE(meeting_id, student_id), indexed local token
lookup and campus/date meeting uniqueness. Save attendance/outbox atomically.
Track logical UUIDs separately from canonical Firestore paths/meeting alias remaps.
Outbox stores operation UUID, type, dependency IDs, payload version, attempts,
retry/conflict state and last error. Checkpoints are per campus change sequence.
Firestore schema/data transforms must also be versioned in code.

Future emulator seeds: KNHS - Katipunan National High School; SNHS - Sinonoc
National High School. Synthetic students only; no cloud seeds executed.

References:
- https://firebase.google.com/docs/firestore/manage-data/transactions
- https://firebase.google.com/docs/firestore/best-practices
- https://firebase.google.com/docs/firestore/security/rules-fields
- https://firebase.google.com/docs/firestore/query-data/query-cursors

Phase 3 shared DTO schemas and inferred types are implemented in packages/shared.
They are not deployed collection validators or Security Rules. See SHARED_DOMAIN.md
for representations, bounds, canonical-history prerequisites and future adapter work.

Phase 4 implemented paths are profiles/assignments/devices (demo seed facts), campuses,
campus_codes, and campus-creation receipts/audit/change/metadata. createCampusCommand
uses a transaction for current authorization, UUID/code reservation and idempotency.
The receipt is scoped to campus/operation UUID and binds actor/device/payload digest.
New campus creation starts lastSequence=1; later mutations must increment it in the
same transaction. Seeds bootstrap campuses without pretending to be attendance sync.
Server-owned campus domain timestamps are UTC ISO strings conforming to shared types;
commit/audit/device-grant times are native Firestore Timestamp. Logical schema version
is 1 for the implemented change/audit foundation; other collection contracts evolve
with versioned feature implementations. Rules currently deny unscoped collection-group
attendance reads; that future query requires its own authorization/index implementation.

Phase 6 activates devices/{serverGeneratedUuid} enrollment/renewal/revocation for
real local app sessions. Auth custom-token claims bind each session to that UUID;
global account claims contain role/version only. security_audit/{serverUuid} stores
immutable server-created security action, actorUid, deviceId and recordedAt, with no
credential values; client reads/writes remain denied. Native credentials/grants are
SecureStore records, not SQLite rows or student data. Bounded active assignment and
campus queries use automatic single-field indexes. See AUTHENTICATION.md.

Phase 7 implements campus students, private hashed token reservations, immutable
classification_history and student mutation receipts/audit/change sequence writes.
Student view DTOs omit qrToken; normalizedName is a private indexed query field.
Classification events include studentVersion to order events independent of clock
ties; initial registration uses previousClassification=null and kind=registered.
Native registration_schema is represented by student_schema version 1, plus
registration_drafts and registration_outbox in campuslife-students-v1.db, with
UID/campus partitioning, stable operation IDs, FK constraints and parameterized SQL.
No attendance tables or full cache/outbox synchronization are implemented. See
STUDENT_MANAGEMENT.md for schema/recovery/privacy boundaries.

Phase 8 student_schema=2 adds qr_print_cache(owner_uid,campus_id,student_id,payload,
version) with a composite primary key. Migration preserves v1 draft payload bytes,
operation IDs and receipts. New registration commands carry a client-CSPRNG token;
legacy omitted tokens retain the server-generated protocol. Canonical registration
reserves private SHA-256 token mappings atomically. QR replacement marks the old
mapping revoked, creates a new mapping, increments student version and writes
private audit/receipt/change sequence atomically; no classification event is added.
Print caches contain only ID/name/token/version and page by student ID. No new
Firestore composite indexes are needed for bounded document-ID QR retrieval.

## Phase 9 meeting storage

meeting_slots/{Manila-date} reserves one canonical UUID per campus/day, including
cancelled days. Meeting edits require versions; audit/receipt/change feed writes
are atomic. Existing status/meetingDate index supports bounded date/ID cursors.
Native meeting_schema=1 adds prepared_meetings, meeting_drafts, meeting_outbox,
meeting_aliases and meeting_selection, partitioned by owner UID/campus. Existing
student_schema=2 and student/QR tables are preserved. Original setup payloads
remain after explicit canonical resolution. See CAMPUS_MEETINGS.md.

Phase 10 attendance_local_schema=1 adds scan_students, local_attendance and
attendance_outbox to the existing database without modifying student_schema=2 or
meeting_schema=1. Local owner/campus/meeting/student uniqueness, FK outbox linkage,
token/history/alias/draft indexes and original snapshots are preserved. Scanner
cache queries use Firestore document-ID order. See SCANNER.md for envelope details.

Phase 11 attendance_local_schema=2 preserves v1 payload bytes and adds delivery,
remote canonical/history caches, sync state and issues. Server sync_observations
preserve captures; deterministic nested attendance, canonical_attendance mirror,
attendance_students timeline, history_metadata/jobs and meeting_history_jobs support
reviewed reconciliation. effectiveAt DESC/studentVersion DESC classification_history
index is declared. See SYNCHRONIZATION.md; no hard delete or pruning is implemented.

## Phase 12 administrative records

`admin_operations/{operationId}` stores administrator mutation receipts or pending
serving-one setup metadata, digest, desired role/assignments, actor, status and bounded
lease. `admin_audit/{eventId}` contains immutable stage/completion or device-revocation
events. Profile administrationStatus/pendingOperationId track inactive pending setup;
legacy profiles without these fields remain ready. No password is stored. Account
role/version claims are issued only by the server. Campus edits retain campus audit
and sync sequence writes in the transaction. All new collections remain client-denied.

Read models join canonical_attendance, current students and history_metadata in
bounded pages; aggregate counts use indexed Firestore count queries. Index declarations
cover reverse student sorting, meeting/time ordering, historical-first counts and
actor-scoped review counts. No native schema migration is added. See WEB_ADMINISTRATION.md.

## Phase 13 data contracts

`campuses/{campusId}/export_operations/{operationId}` stores actor, request digest,
source sync revision, kind and server time as an idempotent export-authorization
receipt. A matching immutable campus audit event records export kind/date range/
contact flag; no file contents or private tokens are stored there. It is client-denied.
Imports reuse existing student/QR/classification-history/receipt/change transactions,
adding `source=excel_import` to their audit. No overwrite import exists. Report queries
use canonical meetingDate/document-ID order and join bounded current students, current
meetings and derived history metadata. Default automatic meetingDate/document-ID indexing covers that order; no redundant
composite is added.
No native tables or schema version change. See IMPORT_REPORTS.md for consistency bounds.

Phase 14 changes no schema. Firestore campus data read authorization now also
requires the current campus active flag. Administrators can still manage inactive
campus metadata; audit retention is unchanged.
