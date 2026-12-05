# Phase 14 local verification

Scope: synthetic data, demo-campuslife emulators and local desktop checks only.
Firebase remains final. Cloud deployment and billing guards remain enabled.

## Changes

- Firestore campus data reads now require an active campus for every role.
  Administrators retain campus metadata management and historical audit access.
  getAuthorizedCampus independently rejects inactive campuses in Functions.
- Hosting denies framing and unused camera/microphone/location permissions;
  responses use no-store. These headers do not encrypt previously downloaded files.
- Approved web inactivity timeout: 15 minutes. Trusted pointer, keyboard, wheel
  and touch activity extend the window; token refresh does not. Focus/visibility
  checks catch suspended tabs, and clock rollback expires the window. At expiry,
  the workspace unmounts immediately while existing session work/revocation finishes.
  Already committed server operations cannot be cancelled by sign-out. Browser
  credentials remain memory-only. Mobile authorization and SQLite data are unchanged.
- PDF preparation imports report-print.ts independently of ExcelJS. The Excel
  module still exceeds Vite's default size warning; the warning is retained.
- Scoped dependency patches address tar, UUID and OpenTelemetry dependencies.
  The initial audit had nine moderate findings; subsequent runtime/re2 remediation
  leaves zero known npm audit vulnerabilities. Physical/native/privacy/production
  acceptance remains open.
  No forced framework downgrade or unsupported Node engine override was used.

## Reproducible SQLite experiment

Run npm.cmd run verify:performance. It uses a synthetic file-backed desktop Node
SQLite database, 10,000 cached students, 250 distinct captures and 20 concurrent
callbacks for one additional student. Assertions require 251 attendance/outbox
records, 19 duplicate callbacks, indexed token lookup, account isolation and
byte-identical pending payloads after closing/reopening. Temporary DB files are
removed only by exact filename after close. Report: .artifacts/phase14/sqlite-performance.json.

Observed on Windows Node 24.11.1 / SQLite 3.50.4: capture p50 3.24 ms, p95 5.04 ms,
maximum 56.92 ms; initial cache 2.89 seconds; summary 18.55 ms. These are one local
run, not phone/camera measurements, a production SLA or a Firestore cost estimate.

## Release gates

Do not use real student data or deploy based on this phase. Still required:
physical 25 x 30 mm sticker/scan acceptance; native multiple-device offline,
process-kill, reconnect and account-switch acceptance; database encryption/backup
and lost-device acceptance; ongoing dependency maintenance; production Rules,
IAM, App Check, indexes, load/read-cost and retention/consent review. Broader
attendance add/time-correction/void/restore and native file adapters remain product
gaps. Human review of untrusted device Time In remains mandatory.

Verification results are recorded in DEVELOPMENT_PROGRESS.md. Emulator tests
exercise server convergence; desktop SQLite/browser/bundle checks do not prove
native device behavior. The next step is resolving release gates with explicit
scope and physical testing, not enabling paid services.

Hosting header matching uses a regex because the installed Windows emulator glob
normalizer produced backslashes and failed matching. Actual root/index/CSS responses
were checked after this correction. Regex headers are supported by the
[Firebase Hosting configuration contract](https://firebase.google.com/docs/hosting/full-config#headers).

## Next physical acceptance session

Use only synthetic students and demo emulators. Record phone model, OS, build,
network changes and actual results. Keep an emulator export before starting.

1. Print the default 25 x 30 mm sticker at actual size, measure it, verify a large
   QR with small name beneath, and test repeated scans under typical room lighting.
2. On two phones cache the same campus/student/meeting, then disconnect both.
   Scan the same student repeatedly and on both devices. Each local database must
   retain one capture/outbox for that student/meeting; both devices may hold their
   own observation while disconnected.
3. Force-close/reopen each app before reconnecting. Verify original IDs/payloads
   persist. Reconnect in both orders and interrupt/retry an upload. Pending records
   must not vanish, and server replay must not create extra observations.
4. Confirm untrusted Time In remains pending until an authorized Campus Serving One
   reviews it. After review and synchronization, verify one canonical attendance,
   correct historical membership and a matching immutable audit trail.
5. Revoke one device, remove an assignment and deactivate a campus in separate
   scenarios. Check online denial, bounded offline behavior and preserved pending
   records. Sign out/switch accounts and verify isolation without deleting outboxes.

A failed or unperformed step stays open. Do not substitute the desktop benchmark
or browser preview for these observations.

## Current observed test status

99 unit tests, workspace strict types/lint, web/Functions builds, Expo compatibility
and Android/iOS JavaScript exports passed. The final correct-runtime Firebase run
passed 44/44 (79.4 seconds) on Node 22.23.5. The final uninterrupted Edge browser
suite passed 9/9 (2.7 minutes), with web preview/tooling on Node 24.23 and Firebase
CLI/Functions on Node 22.23.5. Current npm audit reports zero known vulnerabilities.
Earlier failures and corrections remain in DEVELOPMENT_PROGRESS.md. These local
results do not establish physical-device, privacy or production acceptance.

## Follow-up dependency remediation (previous pass)

The subsequent local hardening pass supersedes the earlier audit/test counts above:
glob is overridden to 14.0.6 and @expo/fingerprint's minimatch to 11.0.8. Updating
the stale nested lock entry was necessary; installed versions and the final audit
were checked. Framework pins remain unchanged. Current npm audit: one moderate
finding, re2 1.24.1; zero high/critical findings. This does not constitute security
acceptance or prove that every unaudited dependency is safe.

The patched re2 1.26.1 package declares Node ^22.22.2 || ^24.15.0 || >=26.0.0.
The Firebase launcher uses portable Node 22.23.5, but the current root development
runtime is Node 24.11.1. An override would make ordinary host installation unsupported.
That constraint prompted the runtime/re2 pass below. No engine requirement was
bypassed in the earlier pass.

A clean isolated Firebase run passed all 44 tests in 84.7 seconds. Unit tests (95),
strict types, lint, web/Functions builds, Expo install compatibility, Android/iOS JS
exports and actual Expo fingerprint generation passed. Pending native SQLite records,
manual Time In review, sticker dimensions and server schemas were not changed.

Before isolated testing, current exploration data was exported to ignored
.firebase-emulator-data/hardening-before-verification and restored afterward.
Logs/audit/native exports are under ignored .artifacts/hardening. Physical device and
printer availability has been requested; no physical result is recorded without
observations. All original physical/privacy/deployment gates remain open.

## Runtime/re2 closure

The remaining known dependency finding is resolved: re2 1.27.2, current npm audit
zero known vulnerabilities. Development requires Node >=24.15.0 <25; the pinned
Windows portable runtime is 24.23.0 with npm 11.21.3. Setup checks the official Node
archive SHA-256 before extraction. No system Node/PATH/execution policy was changed.

Firebase CLI and Functions both remain on portable Node 22.23.5. The native rebuild
command deliberately targets that ABI, and emulator startup checks that Hosting
loads native RE2 before proceeding. Verification rejected an initial CLI-on-24
approach after Firebase logs showed it also ran Functions on 24; the corrected
Node-22-only Firebase run passed 44/44 in 79.4 seconds. See DEVELOPMENT_RUNTIME.md.

99 final unit tests (95 prior plus four runtime/native checks), strict TypeScript,
lint, builds, Expo compatibility and both native JavaScript exports passed. Native
RE2 Unicode/empty-match/invalid-pattern behavior and actual Hosting native selection
were exercised. Device behavior is still unverified. Saved local emulator data was
exported/restored; the pre-existing Expo 8081 process was left running on its original
runtime. Future developer commands use scripts/dev-npm.cmd. No SQLite data/schema,
Time In review, QR size, role/campus rules or deployment/billing guard changed.

## Android backup configuration and supplied hardware

Future native Android builds now carry explicit app-wide backup exclusions. Real Expo
mod tests and isolated Android prebuild/XML inspection passed. These are configuration
checks; device backup/restore and encryption acceptance remain open. See
LOCAL_DATA_PROTECTION.md. User targets are Tecno Android 14-16, iPhone 13 and newer,
Windows web and Epson L5290; DEVICE_ACCEPTANCE.md records them with physical cases
Not run. No claim covers every model/OS version.

## Expo Go exploration preparation

The user has Expo Go only. EXPO_GO_LAB.md provides private phone connectivity without
claiming native APK/IPA builds. Real desktop-through-LAN authentication and Android/iOS
Metro manifest/bundle checks passed. The user reported the expected phone browser
health response; app sign-in, camera/offline, printer and native backup acceptance
remain separate pending observations. Firebase services remain bound to localhost.
