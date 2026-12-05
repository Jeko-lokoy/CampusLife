# Phase 10: native SQLite attendance and continuous QR scanner

## Current simplified interface

With no selected meeting, Scan presents one Choose meeting action. Meetings opens
in its Active view; Scan Attendance on an open card selects/persists it and returns
to Scan. With selection, the page shows meeting/campus/date and Start, with Change
meeting before scanning. Camera permissions and explicit Start remain required.

Zero cached QR records shows a preparation shortcut. Pagination remains explicit
and visible when more records are available. Other preparation/help/sync details
are under Offline preparation. No positive cache count is a gate on local capture:
offline provisional registrations remain immediately scannable through existing
store logic. Nothing starts a background network request as a scan prerequisite.

Action/error/scan feedback uses a nonblocking popup. Successful name/Time In
feedback is published after atomic persistence; no success acknowledgment pauses
continuous scanning. Stored result/summary/recent records remain available.

Current presentation: see [MOBILE_REDESIGN.md](MOBILE_REDESIGN.md) for the green
mobile redesign and its tested/untested boundaries. Existing domain and offline
contracts below remain; historical phase descriptions are not a new release claim.

This is a local, synthetic-data development implementation. Physical camera,
SQLite, secure-storage, audio and haptic acceptance remains pending. No attendance
upload endpoint or automatic synchronization worker is implemented in this phase.

## Native workflow

1. Sign in online through the demo emulators and select an assigned campus.
2. Prepare/select an open Campus Meeting, or an authorized provisional setup.
3. In Scan, prepare student cache pages online. Continue through all available
   pages for the campus. Refresh from page one when records change. Preparation
   is explicit and can be partial; it is not a coherent full synchronization.
4. Allow camera permission and start scanning. Only QR barcodes are enabled.
5. Valid student QR callbacks enter a serialized local capture path. SQLite reads
   the current prepared selection, student/token, active/campus state and local
   duplicate key. Current bounded authorization is checked before the writes.
6. Attendance and its persistent outbox operation commit in one transaction before
   success feedback. No network request gates capture. SecureStore tick is local.
7. Success shows student name, Student Saint/Gospel Friend snapshot, provisional
   New One/Returning One, device Time In and Pending upload. Sound and haptics
   run after commit. Feedback/count refresh failure never undoes saved attendance.
8. Scanning continues without a success confirmation. A busy guard serializes
   callbacks; same-payload callbacks have a 1.5-second UI cooldown. SQLite unique
   constraints remain the duplicate barrier. Camera stops on blur/background;
   authorization loss prevents new capture. Camera startup/permission errors are
   visible. Browser preview displays a disabled native-only fallback.

The Scan view exposes local totals and the latest 25 observations, ordered by
device time. Original observations remain after alias resolution. Home reads
local totals, cache count and all pending registration/meeting/attendance operation
counts on focus. Readiness does not pretend to check the network or run a sync.

## Storage and security boundaries

The existing campuslife-students-v1.db retains student_schema=2, meeting_schema=1
and existing drafts/QR caches. attendance_local_schema=1 adds scan_students,
local_attendance and attendance_outbox. Unknown future versions fail closed.
UID/campus partitions, FK constraints, parameterized SQL and serialized BEGIN
IMMEDIATE transactions protect this local application boundary. They do not
encrypt data or isolate an attacker with device/database access.

Local uniqueness is (owner_uid,campus_id,meeting_id,student_id). A record UUID
and operation UUID are persisted with raw device time, device, authorization
issuedAt, student/meeting snapshots, original provisional meeting and any pending
registration dependency. Device time is explicitly untrusted; receivedAt is null.
Outbox schemaVersion=1 is a local envelope, not a deployed server ingestion API.
There is no delete/acknowledge path for pending attendance in this phase.

Indexed cache token lookup is scoped to UID. Current cached canonical versions
supersede old tokens and pending registration drafts, preventing a pending old
token from resurrecting a known replacement. New offline registrations with a
stored QR token are immediately discoverable via an indexed draft lookup; legacy
drafts lacking a token remain unscannable until prepared through an authorized path.
No phone/contact field enters the scanner cache DTO.

scanStudentPageCall independently authorizes record_attendance against current
profile/claims version/campus/device and active campus. It returns 100 students
plus an optional document-ID cursor, using one lookahead read. Inactive records
are included so refresh can invalidate cached active status. Query order uses
the automatic document-ID index; no new Firestore composite index is required.
Clients still cannot write canonical attendance. Admin SDK authorization is checked
inside the read transaction; the callable identity boundary checks current Auth.

Meeting aliases prevent recapture under a resolved provisional identifier and
combine local counts without deleting observations. Cancelled canonical aliases
are excluded from local classification history. Summary deduplication uses the
earliest apparent local device time/record-ID order; this is not trusted global
chronology or a canonical reconciliation decision.

## Explicit limitations and Phase 11 requirements

- Cached membership, active state, meeting status and token revocation can be stale
  offline. Local snapshots and counts are provisional and belong to this device.
- All New One/Returning One feedback is provisional: only local history is present.
  Later earlier-meeting arrivals/corrections are not retroactively recomputed here.
- Two disconnected devices can each record the same student. Tests demonstrate
  independent durable observations, not cross-device uniqueness or convergence.
- Phase 11 must upload dependencies first, resolve aliases, validate current access,
  apply capture-window/clock policy, merge through deterministic Firestore paths and
  server transactions, preserve observations/audit, and durably apply receipts.
- Unencrypted SQLite, OS backup protection, retention and physical 25 x 30 mm
  sticker/camera acceptance remain release blockers. Use synthetic data only.
- Native plugin/permission changes require a compatible native runtime. No physical
  phone, OS camera permission, vibration, sound, battery or throughput result is
  inferred from desktop unit tests, browser tests or JavaScript exports.

## Verification and device acceptance

Run root test, typecheck, lint, build:web, build:functions and test:firebase.
Run Expo install --check and Android/iOS exports from apps/mobile. Browser checks
cover navigation and existing workflows, never native camera/SQLite execution.

On intended Android/iOS phones, verify permission grant/denial/settings, continuous
real CL1 scans, invalid/setup QR rejection, unknown/wrong-campus/inactive/duplicate
feedback, atomic storage-failure recovery, background/tab camera stop, expired
grant blocking, silent-mode feedback, app kill/restart, offline registration and
two disconnected devices. Reopen local records/counts after restart. Measure actual
stickers, test low light/focus and record throughput; no performance target is
claimed achieved without those measurements.

APIs checked against official [Expo Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/)
and [Expo Audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) documentation and
the installed SDK TypeScript declarations. Microphone recording and background
audio are disabled. The feedback WAV is a generated local asset without network use.

Local classification history is scoped by owner, campus and student together;
same-ID records in another campus are never joined. Capture also checks that
SQLite selection still matches the meeting shown when the callback started.

Phase 10 adds a native-only canRecordOfflineAttendance check. A still-valid bounded
grant can authorize local capture while a background network refresh is pending;
expiry, rollback, wrong campus and known denial still fail closed. Initial loading
without a saved grant authorizes nothing. General canAccess and canonical calls
retain their prior online/refresh behavior. Capture does not await network refresh.

Phase 11 supersedes the earlier absence of upload/sync. Original scanner captures
remain immutable and pending until uploaded/reviewed. Schema 2 adds receipt and
canonical cache tables without rewriting v1 observations. Downloaded records feed
duplicate checks/history/counts. See SYNCHRONIZATION.md for the user-approved time
review policy, foreground worker and still-pending physical acceptance.

## Current usability follow-up

The native screen now groups preparation into meeting, student QR records and camera
steps. It displays actual cached QR-record counts and a busy preparation indicator,
with direct meeting navigation. While scanning, completed preparation controls are
collapsed and the camera preview is 280 px high. Saved/duplicate/error feedback and
provisional counts/review notices remain. These layout changes require phone feedback;
browser/Metro checks do not verify camera behavior. The atomic local capture path,
permanent QR payload, deduplication and approved untrusted-time review are unchanged.
