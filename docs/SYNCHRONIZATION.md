# Phase 11 synchronization

Firebase remains final. This implementation is demo-emulator-only and uses synthetic
data. It creates no cloud project, deployment, paid scheduler or billing change.
Physical multi-device acceptance and production security/cost review remain open.

## Approved time-review policy

On 2026-12-04 the user explicitly chose **Require time review** for Phase 10's
untrusted device times. Upload does not confirm attendance. It preserves an
observation with status review until a Campus Serving One or System Administrator
approves a verified Time In and classification with a reason, or rejects it.
There are no invented automatic clock tolerances or receipt-time substitutions.

An approved time must be within the target meeting's Manila calendar date and
not in the future. Closed meetings allow explicitly reviewed pre-closure captures;
cancelled meetings do not allow confirmation. Archive/token/device revocation
evidence rejects times on or after the recorded archive/revocation. Original raw
device time, origin device, snapshots, upload time and decision are retained.

Historical membership is checked against server classification_history effective
time/version. A verified offline registration receipt can establish the initial
classification for a reviewed capture before its server upload; the reviewer
cannot invent a different classification. Snapshot changes after capture do not
rewrite original observations. Accepted/rejected decisions are terminal through
this review API; broader correction/void/restore workflows remain later work.

## Upload and canonical reconciliation

- Foreground native worker sends registration dependencies before provisional
  meeting dependencies, then attendance. Duplicate-name acknowledgement and
  competing meeting IDs need existing explicit Students/Meetings review. No
  automatic merging or silent alias adoption occurs.
- Upload validates strict schema, actor/device ownership and campus/date/slot
  dependencies. Every callable verifies current Auth, and Functions independently
  check current role/claims version/profile/assignment/device and active campus.
  Old capture evidence never grants current permission. Revoked access retains
  local data for reauthentication or controlled recovery.
- Stable operation UUID and normalized payload digest protect immutable receipts.
  Reused IDs with different input fail. Lost responses replay the original result.
  Only a validated receipt committed in SQLite acknowledges local delivery.
- Original attendance_outbox payloads and local observations are never deleted.
  Delivery means uploaded for review, not confirmed. Later pull changes update
  review/accepted/rejected status monotonically. Rejected observations remain
  recoverable and are excluded from local gathered counts.
- Canonical path is campuses/{campus}/meetings/{canonicalMeeting}/attendance/{student}.
  Accepted observations compete transactionally: earliest approved valid time wins;
  equal times use observation UUID for deterministic tie-breaking. One path remains,
  and every independent reviewed observation is retained. Canonical UUID stays
  stable once created. Time/membership changes increment canonical version.
- Immutable review audits include complete observation and canonical before/after,
  approved time/classification, actor, device and reason. Direct client canonical
  writes and private observation/receipt/metadata reads remain denied by Rules.

## History reconciliation

The server keeps a flat canonical_attendance mirror for bounded campus bootstrap,
and a per-student chronological meeting index. These are written with canonical
attendance, receipts, audit and change sequence in the same transaction.

New acceptance schedules a versioned history job. Cancellation schedules a bounded
meeting job that marks affected students pending and schedules their history jobs.
One job request reads at most 50 timeline/attendance records plus one lookahead,
advances its cursor transactionally, and finds the first non-cancelled valid meeting.
Concurrent acceptance/cancellation resets affected cursors through versioned writes.
history_metadata.firstMeetingId derives New One/Returning One independently of
upload order. No unbounded history scan runs inside a transaction.

The foreground worker processes at most ten job pages per cycle. Jobs use ordinary
authorized emulator callables, not paid background scheduling. When no device runs
the worker, jobs can remain pending. History flags remain provisional until jobs
and downloads catch up. Canonical membership snapshots remain historical; derived
classification indexes can be recalculated without rewriting original captures.
Consumers must join current meeting status and history metadata, rather than treat
the capture-time meetingStatus field as proof the meeting is still valid.

## Download and checkpoints

First/rebuild download pages through students, meetings, canonical attendance,
history metadata and own observation statuses (50 per request, document-ID cursors). A server sequence base is
captured before paging; incremental replay after that base catches changes during
bootstrap. Monotonic versions prevent later pages/replays from rolling caches back.
Inactive students remain available for cache invalidation; there is no hard-delete
or automatic retention/pruning feature in this phase.

Incremental pull uses transaction-assigned campus sequences, 50 per page and one
lookahead. Current entity snapshots are returned, not obsolete event payloads.
Contiguous sequences prevent timestamp/late-commit cursor gaps. Each cache page
and its checkpoint commit in one SQLite transaction. Interrupted download repeats
the last unapplied page. Own observation statuses are returned; other actors'
private observations are omitted from serving-one downloads.

Expired/gapped checkpoints stop with a visible rebuild issue. Explicit rebuilding
clears only downloaded canonical/history mirrors and checkpoint state, preserving
original outboxes, captures, receipts, drafts and meeting aliases. Bootstrap then
replays current data. No pending record is erased to resolve a synchronization error.

## Native lifecycle and UI

More > Synchronization shows pending upload, uploaded awaiting review, accepted and
rejected observation counts, last completed download and actionable blocked causes.
Manual sync/retry and explicit cache rebuild coexist with automatic foreground retry.
Review UI is available to leaders/admins on native and browser preview; browser
preview never pretends to own a native SQLite outbox.

The native timer wakes every ten seconds, respects persisted backoff (2-60 seconds)
and uses a 60-second idle interval after catching up. Work is bounded to 20 items per
upload stage and 20 download pages per cycle. An in-flight operation can finish
after backgrounding, but further stages stop; stable receipts recover on foreground.
There is no OS background execution or immediate connectivity-event guarantee.
Current access is refreshed online before server operations. Local camera capture
continues independently under a valid bounded grant while refresh is in flight.

SQLite attendance_local_schema=2 adds attendance_delivery, remote_attendance,
remote_history, sync_state and sync_issues. Migration preserves v1 payload bytes and
IDs. Student schema 2 and meeting schema 1 are unchanged. Native workers use a
serialized connection with atomic checkpoints; owner/campus isolation applies to
caches, receipts and errors. A single-client lock prevents overlapping cycles.

Scanner lookup uses downloaded canonical attendance to prevent known duplicates.
Downloaded earlier history informs provisional local classification. Summary merges
downloaded confirmed records with this device's pending observations by student,
without double counting aliases. Own review/accepted/rejected counts cover the signed-in actor in the selected
campus, including their other uploaded devices. Pending-upload counts are local.
Original recent records retain raw snapshots and
show current delivery status. Pending observation totals from disconnected devices
cannot be inferred, and partially downloaded totals remain explicitly provisional.

## Verification and limits

Run test, typecheck, lint, build:web, build:functions and test:firebase at root.
With demo emulators seeded and mobile preview at port 8087, run test:sync:web and
existing navigation/meeting/student browser checks. Export Android/iOS JavaScript
and inspect native dependencies from apps/mobile. Tests include lost committed
responses, dependency order, migration, checkpoint rollback/reopen, concurrent
approvals, role/campus denial, historical membership, cancellation and bootstrap.

Physical phone storage faults, process kill mid-sync, network flapping, clock changes,
camera interaction during upload and two disconnected native devices still require
acceptance. SQLite and OS caches remain unencrypted, production load/read cost and
index readiness are unverified, and the existing 18 dependency advisories remain.
Use synthetic data only. No deployment, paid resources or real student data are
approved by these desktop checks. Phase 12 is the separate web administration phase.

Reference: official [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)
and [query cursors](https://firebase.google.com/docs/firestore/query-data/query-cursors).

Recovery bootstrap explicitly includes own observation statuses, so decisions made
before its sequence base are not missed. Counts hydrate locally before any
network attempt; unavailable storage shows unknown values instead of invented zero.
Native connections configure a 5-second SQLite busy timeout to bound transient
writer contention. Physical capture/sync contention still needs device testing.

Phase 12 uses existing synchronization/review callables from an online web workspace.
Uploaded times still require the approved human review; a Manila time picker validates
and converts the chosen meeting-day time to UTC. Browser summaries cannot see offline
device queues and do not infer their pending totals. See WEB_ADMINISTRATION.md.
