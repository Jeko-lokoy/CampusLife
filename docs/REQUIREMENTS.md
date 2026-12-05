# Requirements baseline

The [December 2026 consolidated specification](ENHANCEMENT_SPECIFICATION.md) supersedes conflicting requirements below, including the permanent roles, classifications, meeting lifecycle, attendance reporting and mobile design. The previous roadmap below describes the baseline. The [enhancement audit](ENHANCEMENT_AUDIT.md) distinguishes implemented behavior from the new requirements.

Mobile visual update: the December 4, 2026 green redesign specification supersedes
the earlier mobile colors and More tab label below. See MOBILE_REDESIGN.md. This
changes presentation only; Present/Time In policy, backend, offline authorization,
QR dimensions and history requirements remain. Unsupported Time Out/schedules
and unavailable registration totals are identified rather than invented.


Scope: CampusLife supports weekly approximately 20-minute Campus Meetings, initially
KNHS (30+) and SNHS (120+), with additional campuses later. Phase 1–2 delivers
documentation and runnable foundations only. The original master request is kept
in MASTER_REQUEST.txt for the full product acceptance requirements. Its backend
and web-hosting choices are superseded by BACKEND_DECISION.md. Firebase is final
unless the user explicitly requests another change.

## Approved product requirements

- Students: UUID, full name, campus, grade/year, optional string contact number,
  classification, permanent opaque QR token, active status and timestamps.
  Offline registration, possible duplicate detection without automatic merging,
  search/filter/edit/archive and validated Excel preview/import are required.
- Student Saint / Gospel Friend classification is independent of New One /
  Returning One attendance classification. Only leaders/admins may change student
  classification; history and meeting snapshots must be preserved.
- Attendance is Present only. No absent, late, excused, time-out or penalties.
  New/returning is derived from valid history in chronological meeting order and
  recalculated after corrections; offline results may be provisional.
- Meetings: UUID, campus, title, Manila calendar date, open/closed/cancelled,
  creator and timestamps. One per campus/day, shared canonical identifier,
  controlled offline setup, and registered-campus attendance only.
- QR: cryptographically random compact CL1 token without personal information.
  Reprints retain tokens; replacement revokes old tokens. Stickers show only QR
  and name, black on white, no logo or classification. Default 25×30 mm; alternate
  30×35 mm, four-module quiet zone, 6–7 pt name, A4 bulk sheets and actual-size
  printing. Real scanning tests must establish reliability.
- Mobile scanner: continuous camera lookup locally; validate payload, student,
  campus, status, meeting and duplicate; save attendance/outbox atomically before
  success feedback. Show name, both classifications, time, provisional status,
  sound/haptics; handle every documented failure without manual success confirmation.
- Offline: initial online login/download; bounded secure authorization; cached
  students, meetings, local summaries, restart persistence and persistent outbox.
  Readiness shows last sync, cache size, prepared meeting, pending count and network.
- Sync: persistent UUID operations, dependency ordering, retries, incremental pull,
  checkpoints, idempotency, conflict visibility and interrupted-sync recovery.
  Deterministic Firestore attendance paths and server transactions prevent duplicate
  meeting/student records. Keep SQLite UNIQUE(meeting_id, student_id) locally and
  the earliest valid time policy with clock evidence.
  Disconnected devices cannot detect one another's duplicates or combined counts.
- Corrections: add/time correction/void/restore require reason, actor, time and
  before/after audit. Never silently overwrite historical records.
- Admin web: campus-scoped search, sorting, pagination, filters, bulk selection,
  student/meeting management, serving ones, reports, audit and settings by role.
  Excel import/export, PDF reports and proper QR printing are later work.
- Reports: campus/meeting/week/month/year/custom range, grade and both dimensions.
  Each dimension sums to Total Gathered. Include four cross-classification cells;
  distinguish attendance entries from unique students across multiple meetings.
- UX: peaceful forest green #244D43, secondary #438B72, gold #E6D3A1,
  light #F4F7F5, dark #121C19 / #22312B; accessible responsive light/dark/system
  themes, empty/error/loading states. Mobile Home/Students/Scan/Meetings/More.
- Security: Firestore Security Rules, Custom Claims, current role/campus/device
  checks in Rules and Functions, secure credentials, local protection,
  consent, retention, export controls, revocable accounts/devices and audit.
- Testing: permissions, registration/classification, QR, offline/restart,
  concurrent/repeated/interrupted sync, wrong campus/clocks, meeting duplicates,
  corrections, imports/reports/print and themes; Android and iOS physical testing.

## Original role model

Enhancement Phase 2 replaced the matrix below with Administrator and Serving One. Current permissions, campus preference behavior and migration instructions are in [Authentication](AUTHENTICATION.md#enhancement-phase-2).

| Internal role | Scope and permission |
|---|---|
| super_admin | All campuses, accounts, assignments, settings, audit and corrections |
| campus_leader | Assigned campuses; students, meetings, corrections with reason, classification approval, reports, stickers and serving-one coordination |
| volunteer | Assigned campuses; registration, scanning, permitted records, stickers and synchronization |

Students do not have accounts. UI permission checks do not replace backend enforcement.

## Roadmap

1. Requirements / architecture; 2. Environment / monorepo; 3. Shared domain,
validation and terminology; 4. Firebase emulators / Firestore model / Rules / Functions / synthetic seeds; 5. Mobile design/navigation;
6. Auth / offline authorization; 7. Students; 8. QR / stickers; 9. Meetings;
10. SQLite / scanner; 11. Sync; 12. Web admin; 13. Import / exports;
14. Security / integration / performance; 15. Deployment.

## Final backend and development policy

Firebase Authentication, Cloud Firestore, Firestore Security Rules, Firebase
Authentication Custom Claims, Cloud Functions for Firebase, Firebase Hosting and
Firebase Local Emulator Suite are the approved backend/deployment technologies.
Firebase Hosting replaces the previous web hosting choice. EAS remains for mobile.

Expo SQLite remains the primary mobile database and transactional outbox even when
online. Offline registration, continuous scanning and multiple disconnected devices
remain mandatory. Firestore SDK persistence does not replace these requirements.
Server transactions use deterministic document IDs/paths and stable operation IDs
to reconcile duplicate attendance and repeated/interrupted synchronization safely.
Use campus/date meeting reservations, UUID logical entities, audit, effective student
classification history and historical attendance snapshots. No foreign-key/UNIQUE
constraint is assumed in Firestore; enforce equivalent invariants in trusted code.

Authorize by role and current campus assignment using Authentication, Custom Claims,
Security Rules and independently validated Cloud Functions. Protect minors' records,
contacts and religious classification; no public student access. Use efficient
campus-scoped queries, cursor pagination, intentional indexes and derived summaries
to minimize unnecessary reads without unsupported cost/performance guarantees.

Use the Local Emulator Suite and synthetic records during development. No paid
services, billing linkage or plan upgrades without explicit user approval. Production
Functions currently require Blaze; local emulation is the approved development path.
Do not deploy paid functionality or silently switch services to avoid this boundary.
All non-backend product requirements, technology choices and staged testing remain.

Phases 1-8 local implementations and the mobile repair are established; the user reported the foundation
mobile screen working before Phase 3. Shared types, Zod validation and pure rules
are implemented and tested; see SHARED_DOMAIN.md for input bounds and contracts.
Phase 4 adds local Rules/indexes, synthetic seeds and authorized campus Functions.
See FIREBASE_DEVELOPMENT.md for exact implemented scope; no student/meeting/attendance
mutation workflows, mobile persistence, scanning, sync or deployed security are claimed.
Phase 5 implements five mobile navigation shells, reusable themed components,
System/Light/Dark session appearance and explicit unavailable/unknown states. No
real student data, registration, scanner or synchronization is connected. See
MOBILE_UI.md for verified scope and manual-device checks. Phase 6 adds emulator-only
serving-one sign-in, per-device sessions and a conservative 24-hour native offline
grant. Browser sessions are memory-only and online. See AUTHENTICATION.md for the
explicit policy, security boundary and device QA limits. Phase 7 now implements
student CRUD without hard deletion, classification history, bounded search/filter
and a native SQLite registration queue. Server-effective classification changes
are online-only; historical backdating/recalculation remain future work. See
STUDENT_MANAGEMENT.md for exact scope and verification. Phase 8 adds real QR
rendering, stable reprints, authorized token replacement, scoped native print caches
and compact A4 sheets/individual PNG exports. Physical 25 ? 30 mm sticker acceptance
and phone print/share testing remain pending; see QR_STICKERS.md. Phase 9 Campus
Meetings is the next software phase. Attendance workflows remain unimplemented.

## Phase 9 implementation scope

Campus Meetings now have emulator-only creation, title/lifecycle changes,
assigned-campus bounded queries, native prepared snapshots and persistent
provisional setup/outbox with explicit canonical resolution. See CAMPUS_MEETINGS.md.
No attendance capture or automatic synchronization is included. Device acceptance
and Phase 8 physical 25 x 30 mm sticker acceptance remain pending.

## Phase 10 implementation scope

Native continuous QR scanning, SQLite attendance/outbox, manual scanner-cache pages,
local records and provisional summaries are implemented. SCANNER.md defines exact
boundaries. Device acceptance remains pending; full synchronization is Phase 11.

## Phase 11 time policy and scope

The user approved mandatory Campus Serving One time review for untrusted captures.
Uploads preserve pending observations; approval checks time/history and converges
on deterministic canonical attendance. Native foreground retries, dependency order,
incremental pull/bootstrap, atomic checkpoints and bounded history jobs are locally
implemented. See SYNCHRONIZATION.md. Physical acceptance remains open; Phase 12 online web administration is now locally
verified within WEB_ADMINISTRATION.md boundaries.

## Phase 12 web administration

The web application now exposes the online administrative workspace described in
[WEB_ADMINISTRATION.md](WEB_ADMINISTRATION.md). Firebase is still final and demo
emulator-only. Existing native SQLite capture, atomic outboxes, mandatory time review,
terminology and QR sticker dimensions are preserved. Excel/report exports remain
Phase 13. Full range reports and broader attendance corrections are not claimed.

## Phase 13 implementation scope

The online web workspace now has validated create-only Excel student import, explicit
duplicate review, per-row results and successful-student QR selection. It also has
confirmed campus/meeting/week/month/year/custom-range reports, both independent
classification dimensions, four cross cells, entry/unique counts, Excel reports,
optional-contact roster exports and browser Print / Save PDF. Current authorization,
bounded pages, campus revision checks and export audits apply. See IMPORT_REPORTS.md
for limits and pending acceptance; no native file adapters or broader manual attendance
corrections are claimed. Firebase and offline mobile requirements remain unchanged.

## Phase 14 approved web session policy

The user approved automatic web sign-out after 15 minutes of inactivity. Background
refresh does not count as activity. Hide the workspace at expiry, preserve mobile
offline authorization and every unsynchronized SQLite record. See AUTHENTICATION.md
and PHASE14_VERIFICATION.md for implementation and acceptance boundaries.
