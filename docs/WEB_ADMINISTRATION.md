# Phase 12 web administration

Enhancement Phase 2 supersedes the role descriptions below. The administrator manages accounts, campuses, assignments and time review. Serving Ones can edit student details, import students, use reports and create meetings within assigned campuses. See [current authorization](AUTHENTICATION.md#enhancement-phase-2).

The Vite/React/strict TypeScript application now supplies an online administration
workspace, with Tailwind and responsive light/dark/system appearance. Use synthetic
data only. Firebase remains emulator-only; no deployment or billing change is made.

## Run and explore

Copy `apps/web/.env.example` to `apps/web/.env.local` and restart Vite. Every endpoint
must point to the demo Local Emulator Suite; absent configuration fails closed.
From separate PowerShell terminals in the repository root:

```powershell
npm.cmd run build:web
npm.cmd run emulators:start
# Once emulators report ready:
npm.cmd run seed:firebase
npm.cmd run dev:web -- --host 127.0.0.1 --port 8088
```

Open http://127.0.0.1:8088. Local synthetic credentials are documented in
FIREBASE_DEVELOPMENT.md and the seed script. System Administrator seed email is
`demo-administrator@example.invalid`; the existing local demo password is
`LocalDemoOnly-2026!`. Students have no accounts. Do not use real student data.

## Implemented scope

- Overview: latest five real meetings, confirmed whole-meeting aggregate totals,
  historical Student Saints/Gospel Friends, derived New Ones/Returning Ones, trend
  bars, and uploaded observations awaiting review. Volunteer review totals are
  actor-scoped. Unknown derived counts remain pending. Cancelled meetings total zero.
- Campus Students: bounded prefix/grade/membership/active filters, ascending or
  descending name sorting, forward cursor pages, register/edit/archive, versioned
  classification changes and history pages. Matching names require explicit review
  and acknowledgement. A maximum of 100 selections survives page/navigation changes
  within the current campus; changing campus/account clears private workspace state.
- Campus Meetings: bounded date/status queries and existing create/title/close/
  reopen/cancel commands, with optimistic versions, reasons and immutable audits.
- Meeting Records: whole-meeting totals, bounded time-ordered source pages and
  filters by current name/grade, historical membership and derived attendance class.
  At most 50 source records are scanned per request. A filtered page can be empty
  and still have a next cursor. Reload starts at the first page. Current grade/name
  filters are explicitly different from historical membership snapshots.
- QR Stickers: selected-student batches use the existing local renderer and opaque
  token format. Default 25 x 30 mm and alternate 30 x 35 mm geometry, small student
  name, A4 layout, PNG and actual-size print controls are retained. A sandboxed
  iframe checks its source and current authorization before print/download.
- Time Review: Campus Serving Ones and administrators approve/reject uploaded,
  untrusted observations using a Manila time picker, membership, reason and version.
  Conversion to UTC is validated outside UI. Existing reviewed-time reconciliation
  remains the only attendance-confirmation policy.
- Campuses: administrator list/create/edit/activate/deactivate; codes remain reserved
  and immutable. Edit operations use versions and replay receipts.
- Serving Ones: leaders see a bounded assigned-campus directory; administrators
  create accounts, edit role/active status/campus assignments, resume interrupted
  setup and revoke another account's device sessions. Self-management requires a
  different administrator. Creation does not send email or save initial passwords.
- Audit Logs: administrators page campus or administration events; QR/contact/
  credential fields are recursively omitted from details. Full immutable originals
  remain server-private. Appearance settings persist only a nonpersonal theme enum.

## Authorization and account recovery

Every callable refreshes the session online and independently rechecks current
profile, claim version, campus assignment and device in the server transaction.
Client visibility is only presentation. New private collections remain default-deny
under Security Rules. No client assigns claims or uses Admin credentials.

Auth and Firestore cannot share one atomic transaction. Provisioning is an explicit
recoverable workflow: stage the desired profile and assignments with `active=false`
and a new authorization version, create/update Auth and compact role/version claims,
then activate the profile only after successful completion. It stores operation
metadata, request digest and immutable stage/completion audit events, not passwords.
A 120-second attempt lease outlives the 60-second callable timeout. Resume a pending
account from Serving Ones; supply the original initial password only if Auth creation
never completed. A failed attempt remains inactive. If Auth already owns the email
under another UID, resolve that conflict through a future authorized recovery process;
this build does not delete or take over existing credentials. Do not repeatedly create
new operations after an uncertain result: reload the directory and resume the pending
one. Losing the administrator session does not discard the pending server operation.

Browser session credentials, grants, form data and QR records stay in memory. Reload
requires sign-in. A valid workspace stays mounted while refresh is in progress, but
online commands queue and known denial/expired grants hide private screens. Native
SQLite persistence/outboxes and offline capture behavior are unchanged.

## Query/read limits and remaining acceptance

Student/meeting pages default to 25 (server maximum 50); directories/devices/audits
use 25; campuses use 50; records scan at most 50 and join at most 50 current student
and history documents. Campus directory filtering scans 25 profiles, so empty pages
may still have a next page. Counts use Firestore aggregation rather than downloading
all records. Aggregate index scan cost is not zero and has not been production-load
validated. The overview is capped at five meetings. New composite indexes are declared
for reverse name filters, meeting/time record order, historical-first counts and
actor-scoped pending review counts. Emulator success does not prove production index
readiness or cost. No unbounded export query is introduced.

Excel import/export, PDF reports, full report cross-breakdowns/range reporting and
broader attendance add/time-correction/void/restore workflows remain later phases.
No remote device offline-queue total can be inferred by this web interface. Physical
printing/scanning, native offline process-kill/multiple-device convergence and live
security/load/deployment acceptance remain open. Do not claim these from browser tests.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build:web
npm.cmd run build:functions
npm.cmd run test:firebase
# With separately running demo emulators and seeded accounts plus Vite on 8088:
npm.cmd run test:browser --workspace=@campuslife/web
npm.cmd run test:auth:web --workspace=@campuslife/mobile -- --grep 'web:'
```

`test:firebase` starts and stops its own suite; never overlap it with an already
running suite. New browser tests create synthetic records and accounts. Screenshots
and traces belong in ignored `.artifacts/phase12` and `test-results` directories.

Phase 13 Excel import and report exports now extend the online workspace. Earlier
Phase 12 statements that these features were future work are superseded by
IMPORT_REPORTS.md. Existing sidebar anchoring, QR geometry, native SQLite capture,
mandatory time review and account management are preserved.

Web action repair: background focus/timer verification now shares an in-flight result
with a clicked command instead of causing an exclusive-operation busy rejection.
Commands remain ordered and current-authorized; sign-out waits for existing work.
Pending actions show Working feedback. Reload the development page after applying
this fix and sign in again if requested. Cold emulator/network work is still asynchronous.

Phase 14 adds the approved 15-minute inactivity sign-out. Background refresh is
not activity. Expiry unmounts the workspace while session cleanup finishes.
See PHASE14_VERIFICATION.md for the local verification scope and release gates.
