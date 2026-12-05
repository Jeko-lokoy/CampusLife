# Phase 7 student management

## Enhancement Phase 3

New registrations require an explicit Brother or Sister choice alongside Student
Saint or Gospel Friend. An authorized Serving One or Administrator can update
Brother/Sister under **Edit details**. The ordinary student edit audit records
the before and after values. The separate membership classification workflow
retains its own permission and history.

Older student rows that lack the field display **Unspecified** in student details
and the web roster. The Brother/Sister filter combines with membership, campus
scope, grade, status and name search. For Unspecified, a page can contain fewer
matches than its read limit. Continue with **Load next page** when available.

Existing SQLite rows and Firestore records are read as stored. A pending native
registration saved before the upgrade can still be opened, printed and scanned
using its existing token. To submit it, select Brother or Sister under its
pending record in Students and choose **Submit saved registration**. This adds
the field to the queued command with its original IDs and token. A retry of a
registration the server already committed returns its original receipt. Use
**Edit details** on the saved student if that receipt still shows Unspecified.

The Firestore indexes cover explicit Brother and Sister queries. The revised
Functions parser validates registration and edit commands. Direct client
writes remain denied by Firestore Rules. QR print payloads contain the existing
name and opaque token. Attendance reads retain the stored Time In, membership
snapshot and review history.

Current presentation: see [MOBILE_REDESIGN.md](MOBILE_REDESIGN.md) for the green
mobile redesign and its tested/untested boundaries. Existing domain and offline
contracts below remain; historical phase descriptions are not a new release claim.

This milestone enables Campus Students on mobile, including its browser preview.
Use demo-campuslife and synthetic records only. The Vite account foundation remains
unchanged; the full web administration dashboard belongs to Phase 12. Follow
AUTHENTICATION.md for environment setup, emulator startup and serving-one accounts.

## Current workflow

Sign in, select an authorized campus in Serving One Account, then open Students.
Serving Ones can register students and read permitted campus records/history.
Campus Serving Ones and System Administrators can also edit details, archive and
change classification with a reason. UI checks supplement independent server checks.
Students have no accounts. There is no campus transfer or permanent deletion action.

Search is normalized name-prefix matching, not full-text search. Filters include
active/archived, explicit Student Saint/Gospel Friend and exact grade/year text.
Pages default to 25, maximum 50, with normalized-name/document-ID cursors so identical
names do not disappear at page boundaries. Combined filter indexes are declared in
firebase/firestore.indexes.json; production index enforcement is not emulated.
Names normalize using NFKC, collapsed whitespace and lower case. Normalized names
are bounded to 400 UTF-16 units to stay below Firestore's indexed-value byte limit.

Registration requires full name, grade/year, explicit classification and optional
string contact number. Same-campus normalized-name matches (including archived
records) produce a warning requiring explicit separate-record confirmation. No
automatic merge, uniqueness-by-name, gender or membership inference is performed.
Duplicate match reads are bounded; counts over ten are marked truncated in the API.

Edits/classification/archive use expectedVersion. A concurrent winner increments
the version; a stale edit is rejected, never silently overwrites it. Retry uses the
same operation ID/payload. Fields freeze after first submission until success or
explicit Cancel, so an uncertain response cannot accidentally change the payload.
Browser operation IDs remain only in memory; reload/cancel does not undo a server
commit. Search/review after losing a browser response before creating a new record.

Archiving retains the student, token, classification history and audit. It prevents
further edits in this milestone. Restore/transfer and historical backdating are not
implemented. Classification changes take effect at server-generated transaction time. Initial
classification and each change record actor, reason, effective/recorded time and
student version; history is paged in descending student-version order (25 per page).
Versions disambiguate events even when clocks share a millisecond. Existing meeting
attendance snapshots are never rewritten by these commands. Historical corrections
and recalculation remain separate future work.

## Offline registration and its boundary

Native registration always commits a draft and registration outbox row together in
Expo SQLite before reporting local success. It never waits for a network request.
The draft is explicitly pending, not a server-confirmed student or scannable record.
The database is campuslife-students-v1.db with versioned student_schema,
registration_drafts and registration_outbox tables; no attendance tables are added.

The app owns one connection, enables WAL/foreign keys and serializes all operations.
BEGIN IMMEDIATE / COMMIT / ROLLBACK keep each draft/outbox write atomic, and all data
parameters are bound. This deliberately avoids Expo's exclusive-transaction helper
creating another connection without the original connection's foreign-key PRAGMA.
Identical local saves are idempotent. Unknown future schema versions fail closed.

Pending rows are partitioned by Auth UID/campus, with stable student/operation IDs,
origin device and observed clock evidence. Up to 100 pending rows are shown at once;
submitting them reveals remaining rows. Draft name checks cover saved registrations
only, not a complete downloaded campus directory. Browser preview registration is
online only; it does not use a fake SQLite/in-memory offline substitute.

Use Submit saved registration when online. It refreshes authorization and submits
one explicit registration, not the full Phase 11 sync engine. A network interruption
leaves the same operation pending; retry gets the committed receipt. A server duplicate
warning is persisted for explicit separate-record approval. Only a validated matching
server response durably completes the local outbox row. Completed drafts/results
are retained; no automatic retention cleanup is implemented.

Sign-out/expiry never deletes registration data. Another account cannot list those
drafts through the repository. After signing back into the same account, currently
authorized submission may use a new session: the server validates that the original
capture device belongs to that UID and records both origin and submitting device.
The old device/capture time does not grant authority; the current account, role,
campus and device must independently be authorized. Registration receipts bind UID,
origin device and payload, preserving retries across reauthentication. Existing
student edits/classification/archive remain online-only and session-bound.

This is a limited student-registration queue, not attendance sync, cache download,
automatic retry/backoff, conflict resolution or multi-device reconciliation. No
attendance scanning, meeting creation, Excel/PDF export or sticker rendering exists.

## Server integrity and privacy

studentCommandCall, listStudentsCall and classificationHistoryCall require a current
Firebase user and transactional current profile/role/version/assignment/device
evidence. Client canonical writes remain denied by unchanged Firestore Rules.
Inactive campuses are refused. Strict commands reject extra privilege, campus,
history, QR or classification-edit fields. Student campus is immutable.

Registration reserves a 32-byte cryptographically random opaque token and its
SHA-256 private registry mapping atomically. It is retained across edits/archive
and idempotent retries. The public student DTO, UI, receipt and audit do not expose
the token. This is identity allocation needed by student creation; QR generation,
replacement and printing remain Phase 8. Pending offline drafts receive their
canonical token only on submission; no offline printable QR is claimed yet.
Approved 25 × 30 mm sticker specifications are unchanged.

Each mutation atomically writes the student, private receipt, immutable audit,
monotonic campus change sequence and applicable classification event. No Firestore
arrays grow without bounds. Contacts/tokens remain excluded from ordinary indexes;
no public access or student data seeds are added. History and religious membership
information remain private to authorized serving ones.

SQLite is not encrypted by default. This build does not claim local database
encryption, backup exclusion, physical-device isolation, rooted-device resistance,
retention compliance or production readiness. Account namespaces are an application
boundary, not encryption. Real student data remains prohibited until device/local
protection and release security review. SecureStore protects credentials separately.

## Verification

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:firebase
```

For browser workflow checks, start seeded emulators (not test:firebase at the same
time) and the configured mobile preview on 8087, then run:

```powershell
npm.cmd run test:students:web
npm.cmd run test:mobile:web
```

SQLite tests run the same repository/SQL/serialization against Node's SQLite engine,
including reopen, rollback, concurrent retries, account/campus isolation and receipt
identity. They are not Expo native device tests. Emulator tests cover permissions,
duplicate warnings, idempotency, classification history, version conflicts,
archiving and stable filtered pagination. Exact final results and failed intermediate
checks are recorded in DEVELOPMENT_PROGRESS.md. Phone restart/storage/lock/backup,
offline reconnect and two-device recovery still require device QA.

References:
- https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/
- https://firebase.google.com/docs/firestore/query-data/query-cursors
- https://firebase.google.com/docs/firestore/manage-data/transactions

Phase 8 supersedes the token-allocation and unavailable-print limitations above for
new registrations: new drafts retain a client-CSPRNG token before local commit,
render it provisionally offline, and reserve the same mapping on submission. Legacy
v1 drafts are not rewritten and need online recovery/QR retrieval. QR rendering,
reprints, replacement and print caches are now implemented; see QR_STICKERS.md.
No attendance or full sync capability was added by that change.

Mobile usability: the first online student page loads automatically once per scoped
workspace. Name search stays visible, additional filters are collapsible and secondary
record actions are under Manage student. QR batch tools appear after selecting records.
Offline registration remains available independently of online list loading. See
MOBILE_UI.md; no search-result or registration schema/security contract changed.
