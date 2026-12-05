# Phase 6 authentication and bounded authorization

## Enhancement Phase 2

Administrator (`super_admin`) and Serving One (`volunteer`) are the two permanent roles. A legacy `campus_leader` claim no longer grants access. The former demo campus serving one signs in with the same email as a Serving One after conversion. Students have no accounts.

Serving Ones may register and edit student details, import students, generate stickers, record attendance, create meetings online and use reports within assigned active campuses. Changing student classification, archiving, replacing a QR token, editing/closing/reopening meetings, time review and account management currently require an Administrator. The server distinguishes creation from management. Meeting-specific leadership is enhancement Phase 4.

The client remembers a campus ID per account. On sign-in or restart it restores that campus only when included in the current grant. Otherwise it selects the first available campus, or shows no campus if there are no assignments. Selection alone confers no authorization. Native devices use SecureStore and browsers store the preference separately from memory-only credentials. Remote revocation takes effect on online verification. The existing 24-hour offline limit applies while disconnected.

To convert an older demo export, run these commands from the root with the local emulators running:

```powershell
.\scripts\dev-npm.cmd run audit:enhancement
.\scripts\dev-npm.cmd run emulators:export
.\scripts\dev-npm.cmd run migrate:serving-ones
.\scripts\dev-npm.cmd run audit:enhancement
```

The migration uses the demo administrator, existing UIDs, current assignments and the version-checked account operation. It writes an audit record and updates claims. Interrupted migration operations may resume. Complete unrelated pending account setup in administration before retrying. Resolve inconsistent Auth/profile status before conversion. Converted users sign in again. Historical audit roles remain recorded as originally written.

## Earlier authentication implementation

Implemented locally against demo-campuslife only. Students have no accounts.
Mobile: More → Serving One Account. Web: Serving One Account panel on the existing
foundation page. This is not the Phase 12 administration dashboard.

## Local setup

Copy apps/mobile/.env.example to apps/mobile/.env and apps/web/.env.example to
apps/web/.env. Keep the demo project, emulator flag, all three ports and region.
Missing/invalid configuration disables sign-in; there is no live Firebase fallback.
Restart Expo/Vite after environment changes. Configuration is public, not authority.

```powershell
npm.cmd run build:web
npm.cmd run emulators:start
```

In another terminal, run npm.cmd run seed:firebase. Synthetic accounts are:

| Email | Display role |
|---|---|
| demo-administrator@example.invalid | System Administrator |
| demo-campus-serving-one@example.invalid | Campus Serving One |
| demo-serving-one@example.invalid | Serving One, KNHS |
| demo-other-campus@example.invalid | Serving One, SNHS |

All use public emulator-only password LocalDemoOnly-2026!. No student seeds.
Reseeding resets demo profiles/claims and fixture assignments, so it is a development
reset, not account administration. Stop/restart emulators loses their in-memory data.

Run npm.cmd run dev:mobile -- --web --localhost --port 8087 and, separately,
npm.cmd run dev:web -- --host 127.0.0.1 --port 8088 --strictPort for browser checks.
Emulators bind loopback; this setup is not directly reachable from a physical phone.
Do not expose emulators publicly or replace backend environment guards. Physical
device connectivity and SecureStore lifecycle testing remain pending.

## Identity, roles and device sessions

The new @campuslife/auth-client workspace uses Firebase's documented Auth REST
API and callable HTTP protocol. It does not initialize an SDK with live defaults.
Email/password sign-in is a bootstrap identity, not device authorization.
enrollSession requires a recent password sign-in, current active profile and matching
role/version claims. The server generates a new UUID device record and a Firebase
custom token with compact role/version/device claims. These are per-session custom
token claims; global user claims never contain a rotating device ID. Two devices
can sign in to one account independently. Custom-token sessions cannot self-enroll
additional devices. There is no client role chooser, signup or claim-setting code.

refreshSession rechecks the Firebase user (disabled/revoked authentication), current
profile, role/version and token-bound device. It transactionally reads current active
campus assignments/campuses and returns a validated grant. Revoked devices cannot
renew. An expired but unrevoked device can renew online after all checks succeed.
Authorization-version changes require a fresh password sign-in. More than 100
assignments/campuses fails explicitly rather than silently truncating access.
Single-field active queries and ID reads are bounded; no new composite index needed.

revokeSession revokes only the current device. Security events are server-created
in security_audit with actor/device/time, without tokens or passwords. Default-deny
Rules prevent client access or edits to this collection. Existing Rules and campus
Functions retain independent role/campus/device checks; callable entry points also
check current Firebase user status/revocation. Cached UI state never grants a server
write. canAccess evaluates shared role/campus policy and expiry at action time;
future feature entry points must use it as well as server enforcement.

## Persistence and offline policy

Initial implemented policy is 24 hours from successful server verification, stricter
than the proposed maximum of seven days. This is explicitly a policy choice for the
local milestone; extending it requires deliberate policy/code/test changes. Each
verification returns server issue/expiry times and a current role/campus snapshot.
It does not download student data or prepare a meeting. No attendance capability
is claimed by an authorization grant alone.

On Android/iOS, Expo SecureStore stores only refresh credentials, grant and clock
evidence. Passwords, ID tokens and custom tokens are never persisted. Chunked writes
use two banks and one commit pointer, accommodating native payload limits; cleanup
failure cannot reopen a tombstoned session. No unencrypted storage fallback exists.
Browser sessions use memory only, with no offline authorization or localStorage.
Reloading the browser signs out. SQLite remains reserved for the offline domain
database/outbox in later phases; auth never opens, clears or migrates it.

On native restart, the client first attempts online refresh. Only a transport failure
can fall back to a still-valid SecureStore grant. A known denial clears entitlement.
Clock rollback relative to persisted high-water evidence locks access. Elapsed local
time bounds the server duration conservatively, starting before the verification
request. Forward clock jumps may lock early; online verification recovers. Foreground
and active one-minute checks refresh evidence. Action-time checks enforce expiry
without relying on timer scheduling. Offline revocation is not instantaneous.

This is device-storage trust, not a signed transferable entitlement or a defense
against a compromised runtime, rooted device or restored/tampered system clock and
storage together. Clock checks cannot supply a hardware trusted clock. Native
backup/reinstall/lock/biometric behavior and actual SecureStore errors need device QA.
SQLite encryption, App Check, production IAM/JWT verification, enrollment rate limits,
device approval and account administration remain release/owning-phase work.

Sign-out attempts server revocation, then durably removes local credentials even
when offline. Offline sign-out cannot revoke an already copied server token; the
cached offline grant bounds offline access. A copied refresh credential can still
renew online until server revocation; offline sign-out is not remote credential
revocation. Storage failure locks the UI and reports a
generic failure; no guaranteed deletion is claimed when the OS refuses writes.
No pending attendance/outbox data is deleted by any auth path. Actual outbox recovery
tests belong to the later SQLite milestone because no outbox exists yet.

## Checks

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:firebase
```

test:firebase starts/stops its own emulators; never run it beside emulators:start.
For browser checks use already-running emulators with seeds and the two previews:

```powershell
npm.cmd run test:mobile:web
npm.cmd run test:auth:web
```

These use isolated headless Edge on Windows, not native devices. Tests cover pure
policy/state/storage failures, real Auth/custom-token refresh and Rules/Functions,
two-device isolation, assignment changes, stale versions, revocation and browser
forms. Exact final results and failures are in DEVELOPMENT_PROGRESS.md. No paid
services, production login, deployment or billing changes are part of this phase.

References:
- https://firebase.google.com/docs/reference/rest/auth
- https://firebase.google.com/docs/functions/callable-reference
- https://firebase.google.com/docs/auth/admin/create-custom-tokens
- https://firebase.google.com/docs/auth/admin/manage-sessions
- https://docs.expo.dev/versions/latest/sdk/securestore/

Phase 7 adds authenticated student calls. authorizedCall refreshes online evidence
before canonical requests, while Functions independently recheck it transactionally.
A 401/403 command response invalidates cached entitlement even if the prior refresh
succeeded. Validation/version conflicts do not delete pending drafts. SQLite
registration drafts now exist and are outside all auth cleanup paths; offline
namespace/encryption/device limitations are in STUDENT_MANAGEMENT.md.

Phase 8 QR calls use the same current-identity and online canonical-request boundary.
Owned print caches/drafts can be rendered under the bounded native grant. UI export
actions check current UID, selected campus and generate_qr_stickers permission;
standalone exported artifacts cannot be revoked when a session later expires.

Phase 10 adds a native-only canRecordOfflineAttendance check. A still-valid bounded
grant can authorize local capture while a background network refresh is pending;
expiry, rollback, wrong campus and known denial still fail closed. Initial loading
without a saved grant authorizes nothing. General canAccess and canonical calls
retain their prior online/refresh behavior. Capture does not await network refresh.

Phase 11 refreshes current authorization for each server operation; known denial
locks further work without deleting native pending queues. Owner/campus scope and
foreground checks prevent subsequent stages after a scope/lifecycle change. Local
capture continues to use its native bounded-grant check independently of network.
See SYNCHRONIZATION.md.

Phase 12 web administration is documented in WEB_ADMINISTRATION.md. It uses the same
emulator-only session verification and server-side review policy. Its Manila time
picker replaces raw UTC entry on web only; the native review input is unchanged.
No browser data cache or offline entitlement is added. Account creation and role/
campus assignment management are now available to another authorized System
Administrator through the web interface, including inactive pending setup recovery.

The web-only session adapter now coalesces overlapping verification requests. A
command clicked during a focus/timer refresh waits for the same result; known denial
still locks the session and prevents the command. Separate commands retain their
online refresh and server checks. Sign-out waits for current work. Native client
exclusivity, bounded offline grant and SQLite capture policies are unchanged.

## Approved web inactivity policy

Web sessions sign out after 15 minutes without trusted pointer, keyboard, wheel
or touch activity. Background verification does not extend this window. Expiry is
checked on a timer and on focus/visibility return; the workspace hides immediately
while sign-out waits for existing work and attempts revocation. Existing committed
operations remain committed. This policy does not alter native offline leases or
erase SQLite/outbox records. See PHASE14_VERIFICATION.md for acceptance limits.

Android native backup configuration now excludes all private preferences, including
SecureStore, under the app-owned policy; configureAndroidBackup=false delegates the
SecureStore plugin to it. No credential schema or sign-out semantics changed. See
LOCAL_DATA_PROTECTION.md for native-build/device limitations.

For phone exploration with Expo Go, use EXPO_GO_LAB.md instead of changing emulator
server bindings or adding a live backend. The lab child receives explicit demo-only
configuration; the normal environment files and offline-grant policy are unchanged.

## Mobile refresh/action coordination

MobileSessionClient is the mobile-only adapter over the existing SessionClient.
It coalesces verification, serializes online commands and coordinates restore/sign-in/
sign-out with local credential writes. Background verification waits for an active
callable so it cannot overwrite a command denial. Account lifecycle epochs cancel
queued old-account work; already-started server operations retain their normal result.

The base stored-grant permission predicate is protected for reuse by this adapter;
its role/campus/clock/lease logic is unchanged. Only native UI permission checks during
loading also use that exact predicate. Server identity/current profile/assignment/
device checks remain mandatory for every command; stale claims are not permanent
permission. Local tick skips in-flight network/lifecycle work and never waits for it,
so scan persistence is not gated on connectivity. Known denial/expiry closes access.
Regression tests cover these races, local-write ordering, role/campus/expiry denial,
sign-out queue cancellation and non-blocking local capture ticks.
