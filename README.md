# CampusLife

Gathering together in life.

An offline-first Campus Meeting Attendance System for church campus work.
This development build includes mobile navigation, emulator-only authentication
and student, QR sticker, Campus Meeting management, offline capture/synchronization
and an online web administration workspace. It is not ready for real student information or deployment
and claims no official affiliation with
Living Stream Ministry.

## Development

The [enhancement specification](docs/ENHANCEMENT_SPECIFICATION.md) defines the new ten-phase roadmap. See the [repository audit](docs/ENHANCEMENT_AUDIT.md) for the starting build and read-only inventory command. Enhancement Phase 2 now implements [two permanent roles and remembered campus selection](docs/AUTHENTICATION.md#enhancement-phase-2).

Development requires Node >=24.15.0 <25; the verified Windows workspace runtime is
Node 24.23.0 with npm 11.21.3. Firebase CLI and Functions retain their separate Node 22 runtime.
The portable launcher avoids changing your system Node, PATH or PowerShell policy.

From the repository root on Windows x64:

```powershell
node scripts/setup-development-runtime.mjs
.\scripts\dev-npm.cmd install --ignore-scripts
.\scripts\dev-npm.cmd run rebuild:firebase-native
.\scripts\dev-npm.cmd run dev:web
.\scripts\dev-npm.cmd run dev:mobile
.\scripts\dev-npm.cmd test
.\scripts\dev-npm.cmd run typecheck
.\scripts\dev-npm.cmd run lint
.\scripts\dev-npm.cmd run build:web
```

Set up the separate Firebase Node 22/Java runtime first if absent; see
[Firebase development](docs/FIREBASE_DEVELOPMENT.md).
Run development setup once. It downloads the pinned official Node archive, verifies its published
SHA-256 and extracts under ignored `.tools`. `dev-npm.cmd` changes PATH only for the
child process and propagates npm's exit code. On other platforms install supported
Node 24 and npm, then adapt the separate Firebase Node 22 setup; that workflow is not verified here.
Use the dedicated rebuild command after dependency installation: `re2` must match
the Firebase Node 22 ABI, rather than the web/mobile development runtime.
See [runtime verification](docs/DEVELOPMENT_RUNTIME.md).

Open the Vite URL for web. Scan the Expo development QR using a compatible
Expo Go on the same network. Windows cannot run the iOS simulator; use a physical
iPhone or later EAS builds. Android emulation requires Android Studio, Java and
SDK configuration. Native capabilities may eventually require development builds.
Run only one development command per terminal.

The root lockfile is authoritative; install from the root, not separately inside
workspaces. Native libraries must be added using Expo install. From the root with the portable
runtime use `.\scripts\dev-npm.cmd exec --workspace=@campuslife/mobile -- expo install`
and the same command with `--check` to verify compatibility.

## Layout

- apps/mobile: Expo Router / React Native / TypeScript
- apps/web: React / Vite / TypeScript
- packages/shared: validated types, terminology and tested cross-platform domain rules
- firebase: local Rules, indexes, Functions workspace, emulators and synthetic seeds
- docs: requirements, proposed design, security decisions and progress

See [requirements](docs/REQUIREMENTS.md), [architecture](docs/ARCHITECTURE.md),
[database / ERD](docs/DATABASE.md), [offline design](docs/OFFLINE_SYNC.md),
[security](docs/SECURITY.md) and [progress](docs/DEVELOPMENT_PROGRESS.md).

If Git reports dubious ownership, consult docs/DEVELOPMENT_PROGRESS.md for the
specific sandbox ownership issue and the optional repository trust command.

For a clean mobile restart, stop the running Expo terminal with Ctrl+C, then run:

```powershell
.\scripts\dev-npm.cmd run dev:mobile -- --clear
```

Scan the QR printed by this new server. Keep package.json files UTF-8 without a
byte-order mark; some workspace tools use strict JSON parsing.

Firebase is the final backend: Auth, Firestore, Security Rules, Custom Claims,
Cloud Functions, Hosting and Local Emulator Suite. SQLite remains the mobile
offline store. See [the backend decision](docs/BACKEND_DECISION.md). Phase 6 connects mobile/web sign-in to local emulators via Firebase Auth REST and
callable Functions. See [authentication setup](docs/AUTHENTICATION.md); missing
configuration disables sign-in. Native credentials use SecureStore; browsers use memory.
No billing upgrade or paid service is authorized.

Phase 3 is implemented in the shared package; see [shared contracts](docs/SHARED_DOMAIN.md).
These rules do not yet provide storage, authentication, scanning, sync or printing.

Phase 4 local backend commands and limits are in [Firebase development](docs/FIREBASE_DEVELOPMENT.md).
Run .\scripts\dev-npm.cmd run build:web before .\scripts\dev-npm.cmd run emulators:start. Run .\scripts\dev-npm.cmd run
seed:firebase in a second terminal for synthetic campuses/serving ones. The separate
.\scripts\dev-npm.cmd run test:firebase command starts and stops a separate test suite on isolated ports. It resets only the test database. No Firebase login, cloud project or billing is needed.

Phase 5 adds the mobile navigation/design system and live System/Light/Dark appearance.
Start it with .\scripts\dev-npm.cmd run dev:mobile -- --clear. Theme choice is session-only; data
actions are explicitly unavailable until their feature phases. See
[mobile UI and browser checks](docs/MOBILE_UI.md). The full Vite administration dashboard remains Phase 12; Phase 6 adds its
account panel only.

Phase 6 adds real local serving-one sign-in, per-device sessions, role/campus evidence
and a 24-hour native offline grant. Follow [authentication](docs/AUTHENTICATION.md)
before testing accounts; Phase 7 student capabilities are described below.

Phase 7 enables Campus Students: search/filter, add, edit, archive and reasoned
classification history. Native registration uses a durable SQLite registration
queue with explicit online submission; the browser preview is online-only. See
[student management](docs/STUDENT_MANAGEMENT.md) for scope, setup and limitations.
No real student data, attendance scanner or full sync is authorized by this build.

Phase 8 adds permanent QR rendering, individual PNG export and A4 sticker sheets
(default 25 x 30 mm, alternative 30 x 35 mm). Reprints retain tokens; authorized
replacement revokes the prior registry mapping. Native offline QR storage and
print/share adapters are implemented; physical print/phone acceptance remains
pending. See [QR stickers](docs/QR_STICKERS.md) for setup, tests and limitations.

## Phase 9 Campus Meetings

Meeting management, native provisional setup/outbox, setup QR sharing and explicit
canonical conflict resolution are implemented locally. See
[Campus Meetings](docs/CAMPUS_MEETINGS.md) for contracts and device limitations, and
[development progress](docs/DEVELOPMENT_PROGRESS.md) for verified results.
Run `.\scripts\dev-npm.cmd run test:meetings:web` with the seeded demo emulators and mobile
web preview on port 8087. No attendance scanner or full sync worker is included.

## Phase 10 native scanner

The native app now implements continuous QR capture, local SQLite attendance and
an atomic persistent outbox, with manual scanner-cache preparation and provisional
local counts/records. See [scanner contracts and device acceptance](docs/SCANNER.md).
No attendance upload or full synchronization exists yet. Use synthetic data only.

## Phase 11 synchronization

Native foreground dependency-ordered synchronization, durable retry/checkpoints,
server attendance reconciliation and online leader time review are implemented.
Untrusted observations require time review before confirmation, as explicitly
approved by the user. See [synchronization](docs/SYNCHRONIZATION.md) for contracts,
setup and remaining physical/production limits. Use synthetic demo data only.

## Explore the Phase 12 web workspace

See [WEB_ADMINISTRATION.md](docs/WEB_ADMINISTRATION.md) for emulator-only setup,
synthetic account sign-in, available screens and current limits. System Administrators
can now create and manage serving-one accounts in the web workspace. Students have
no accounts. Excel import/export and PDF reporting remain Phase 13.

## Phase 13 import and reports

The online web workspace now includes leader/administrator Excel Import and Meeting
Reports. See [IMPORT_REPORTS.md](docs/IMPORT_REPORTS.md) for template/preview/duplicate
handling, report periods/classifications, Excel downloads, browser Print / Save PDF,
security, limits and remaining device acceptance. These operations use only the demo
emulators and synthetic data. Native SQLite capture/outboxes and QR sizes are preserved.

Phase 14 local hardening adds active-campus read checks, approved 15-minute web
inactivity sign-out and a reproducible synthetic SQLite benchmark:
`.\scripts\dev-npm.cmd run verify:performance`. See [verification and release gates](docs/PHASE14_VERIFICATION.md).
Real student data, production deployment and physical/native acceptance remain blocked.

Future native Android builds now include app-wide backup exclusions. See
[local data protection](docs/LOCAL_DATA_PROTECTION.md) and the supplied
[Tecno/iPhone/Epson acceptance targets](docs/DEVICE_ACCEPTANCE.md).
Configuration verification does not establish physical-device acceptance.

For the current Expo Go-only phone setup, see [Expo Go lab](docs/EXPO_GO_LAB.md).
It uses a separate port and a restricted private-interface gateway to the existing
localhost demo emulators. Native backup and physical acceptance remain pending.
