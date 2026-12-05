# Proposed offline and Firebase synchronization protocol

The attendance synchronization protocol remains design-only. Phase 4 campus
transactions demonstrate receipts/audit/idempotency locally, not attendance upload.
Expo SQLite remains the primary mobile database. Firestore SDK offline
caching is not the attendance store/outbox. Disconnected devices cannot see each
other's duplicates or confirmed combined totals.

1. Initial online Firebase Authentication and trusted authorization check active
   profile, compact Custom Claims/version, campus assignments and device. Download
   assigned-campus students, token revocations, canonical prepared meetings and
   enough valid history/earliest attendance for provisional classifications.
2. Phase 6 implements a conservative 24-hour offline grant, within the proposed
   maximum of seven days, from successful server authorization. See AUTHENTICATION.md
   for explicit policy, trusted storage, clock evidence and remaining device checks.
   Cached Firebase credentials/stale claims do not grant permanent offline access.
   Secure Store persistence must be verified. Expiry blocks new authorized work
   but preserves all unsynchronized records for reauthorization/recovery.
3. Prepare canonical UUID meetings online, reserving campus/Manila date in Firestore.
   Emergency offline creation is leader-controlled: share a versioned setup QR with
   one UUID. Server meeting_slots/{date} transaction resolves competing UUIDs;
   remap SQLite meeting/outbox references atomically and visibly audit conflicts.
   A setup QR does not prove current server authorization.
4. Continuous scan validates payload, local student/token, active status, campus,
   meeting and duplicates. SQLite transaction saves attendance and stable operation
   UUID in outbox before success feedback. No network request gates persistence.
   Offline registration and cryptographic QR generation also persist locally.
5. After connectivity, refresh authorization. Upload students/meetings before
   dependent attendance. Call validated Cloud Functions with operation UUID, device,
   payload version/digest and capture evidence. Use bounded backoff and manual retry.
   Only mark synchronized after committed server result is durably applied locally.
6. Server transaction checks receipt/digest, account/claims version, assignment,
   device, student/token and meeting. Target deterministic path:
   campuses/{campusId}/meetings/{canonicalMeetingId}/attendance/{studentId}.
   Commit attendance/merge, immutable audit, receipt, sync changes and applicable
   summaries together. Reject reused operation IDs with different actor/device or
   payload. Transactions run online on the server, may retry and cannot replace
   the offline scan transaction. Keep callbacks free of external side effects.
7. Same-student scans on multiple devices converge to one document. Earliest trusted
   valid capture wins; retain every observation, raw device clock, offset evidence
   and server receipt. Receipt time alone cannot reconstruct disconnected ordering.
   Flag untrusted clocks; finalize/test thresholds and leader resolution before sync
   implementation. Do not trust client classifications or arbitrary timestamps.
8. Delayed pre-closure scans need a documented capture-window policy; current closed
   state alone must not discard legitimate offline captures. Cancellation, token
   revocation, campus/device removal and inactive students yield visible reviewable
   conflicts. Preserve unsynced records and safe diagnostics without leaking data.
9. Pull campus sync_changes by transaction-assigned monotonic sequence, ascending
   in bounded pages. Canonical mutation and sequence allocation share a transaction
   to avoid timestamp/late-commit cursor gaps. Apply records and checkpoint in one
   SQLite transaction. Reconcile versions without overwriting pending local edits.
   Tombstones convey archive/revocation/void changes. Retry safely after interruptions.
10. Server new/returning derives from chronological valid meeting history, independent
    of student classification. Preserve effective Student Saint/Gospel Friend
    snapshots at meeting time. Historical corrections schedule bounded versioned
    recalculation, with reports marked pending until all affected revisions agree.
    Idempotent summaries must handle retries, trigger redelivery, void/restore and
    merges without double-counting. Do not scan unbounded history in a transaction.

Readiness includes network, last successful sync, student cache count, prepared
meeting, pending count, valid lease and schema/history readiness. Clearly label
local, pending, confirmed, provisional and failed/conflicted records. Retention of
operation receipts/change logs must cover supported offline/retry windows; expired
cursors require explicit full resync. No silent data loss on expiry or sign-out.

Develop with Auth/Firestore/Functions emulators sharing demo-campuslife. A physical
phone connects to the computer's LAN address, not phone-local localhost. Require all
emulator endpoints in development; fail closed rather than use live services.
Offline/multi-device/restart/idempotency testing remains future implementation work.

Reference: https://firebase.google.com/docs/firestore/manage-data/transactions

Phase 4 path helpers validate deterministic attendance and campus/date slot paths.
No attendance ingestion endpoint, SQLite repository/outbox, meeting alias remapping,
clock conflict handling or correction recalculation job is implemented. Do not
infer multi-device attendance correctness from campus transaction tests.

Phase 7 implements only a registration-specific slice: native draft/outbox atomic
SQLite writes before success, account/campus isolation, stable retries and explicit
one-at-a-time online submission. No automatic attendance sync or general incremental
pull is implemented. Reauthentication can submit same-owner drafts under current
authorization; registration receipts bind origin device/payload while audit records
the current submitting device. Captured device/time are not authorization. Sign-out
and expiry preserve draft/result rows. See STUDENT_MANAGEMENT.md.

Phase 8 now persists CSPRNG QR identity inside new atomic registration commands.
Pending offline QR rendering is explicitly provisional until accepted. Existing v1
payloads remain unchanged to protect ambiguous committed receipts; online recovery
and QR retrieval are required for their print identity. Confirmed minimal print
records are cached by UID/campus/student and monotonic version for offline reprints.
Replacement publishes revokedTokenHash in the existing monotonic change feed;
manual online refresh updates selected devices. Automatic revocation pull/global
propagation remains Phase 11, so disconnected caches may contain old codes. No
immediate offline revocation, attendance sync or scanner implementation is claimed.

## Phase 9 implemented meeting preparation

The earlier absence of meeting aliases is superseded by the meeting-specific
SQLite draft/outbox and explicit alias/selection resolution in CAMPUS_MEETINGS.md.
Pending setup identity persists atomically. Upload is explicit and online under
fresh authorization. No attendance ingestion, attendance remapping, automatic
worker or general incremental pull is implemented. Remote closure/revocation
can remain unknown offline; native acceptance is still required.

Phase 10 implements local attendance/outbox capture, superseding the earlier
absence of attendance SQLite storage. No network gates capture. All observations
remain pending; no upload endpoint, receipt application, worker or general pull
is added. Phase 11 must resolve aliases and dependencies and reconcile server-side
through deterministic attendance paths/transactions. See SCANNER.md.

## Phase 11 implemented protocol

The earlier design-only/absence statements are superseded by SYNCHRONIZATION.md.
Native dependency-first upload, explicit untrusted-time review, deterministic
canonical merge, durable bounded retry, bootstrap/incremental pull and atomic
SQLite checkpoints are implemented locally. No automatic clock trust is inferred.
Original records remain after delivery, rejection or rebuild. This is a foreground
worker, not an OS background service. Physical multi-device testing remains open.

Future Android native builds exclude private app data from backup/transfer as detailed
in LOCAL_DATA_PROTECTION.md. Existing local databases/outboxes and sync semantics are
unchanged. Synchronize pending records before planned uninstall/reset; never silently
clear an outbox. Device loss before synchronization remains a recovery risk.
