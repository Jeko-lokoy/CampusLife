# Mobile interface and workflows

## Action feedback and meeting-to-scan flow

Action messages now use a shared, dismissible floating popup above screen content,
with error styling and accessibility announcements. It does not trap focus or
block forms/navigation. Background sync status is kept as status; manual sync
results use the popup. Inactive mounted screens are hidden from accessibility.

Open meeting cards expose Scan Attendance directly. Selection is authorized and
persisted before navigation. The Scan tab without a meeting offers one clear
chooser that opens the Active meeting view. Once selected, Scan shows meeting,
campus/date, Start and Change meeting; advanced cache details are under Offline
preparation. No implicit meeting creation/selection or network-dependent capture.
Successful captures show a nonmodal, short-lived name/Time In popup only after
SQLite commit. Camera scanning continues without an acknowledgment dialog.

## Current green redesign

See [MOBILE_REDESIGN.md](MOBILE_REDESIGN.md) for the approved December 4 redesign,
reusable components, actual data boundaries, unsupported features and validation.
It supersedes the historical palette and More label below; `/more` remains the
Settings tab route. Existing offline/authentication workflows remain unchanged.


## Current loading/usability follow-up

The user reported slow refresh/load execution and confusing UI across several phone
screens. This update fixes a reproduced session-contention rejection and simplifies
Home, Students, Meetings and Scan within the approved design/terminology.

- Students and Meetings make one first-page online load per mounted account/campus
  workspace after the session becomes online. Subsequent refresh/search is explicit;
  background permission checks do not repeatedly reload the list. Existing rows stay
  visible during refresh. Native Meetings first reads its local prepared records.
- Buttons can show a spinner, busy state and pending label immediately. Immediate
  refs prevent duplicate load/save/preparation taps. These are genuine operation
  states, not artificial progress, success delays or timing/performance guarantees.
- Student name search remains visible; advanced grade/classification/status filters
  are behind Filters. Secondary edits/history/archive/token replacement are under
  Manage student. QR batch actions appear after selecting students. Existing role
  checks, duplicate acknowledgment, reason requirements and mutation IDs remain.
- Meetings uses optional filters and Meeting options. A selected open meeting exposes
  Continue to Scan. Selecting prepared meetings is a local action independent of
  online list loading. Offline registration can also be opened while a list loads.
- Native Scan has numbered meeting/student/camera steps, an actual local QR-cache
  count, visible preparation feedback and direct meeting navigation. Preparation
  controls collapse during active scanning to bring camera/feedback closer together.
  Native camera dimensions/behavior still require phone acceptance.
- Home readiness labels reflect known session/meeting/device records instead of
  always saying Not prepared. A selected meeting makes Scan the primary next step.
  No camera readiness, complete cache, live connectivity or confirmed count is
  inferred from incomplete state. Stale statements saying scanning is unavailable
  have been corrected where rendered in these workflows.

The mobile session adapter coalesces verification and coordinates command/lifecycle
operations. Current bounded stored-grant checks remain usable while refreshing, so
buttons do not flicker disabled solely because of background verification. Every
online command still verifies and is independently authorized by Functions. Known
denial/expiry/wrong campus/role stays denied; queued old-account commands cannot run
after an account lifecycle change. A local capture tick never waits for network
verification or a callable response. SQLite/outbox atomic capture is unchanged.

Browser tests exercise mobile-width UI only; no native FPS, camera or device latency
claim follows. Desktop tests cover explicit network hold/denial/write races. First
emulator cold calls and actual network waits may still take time. Phone usability
and timing feedback are still required. See DEVELOPMENT_PROGRESS.md for exact results.
Reload the Expo Go project (same lab QR) to receive these changes; preview mode does
not use Fast Refresh. Do not clear app data or pending outboxes.

## Historical Phase 5 foundation


Implemented routes:

| Route | Current behavior |
|---|---|
| / | Home greeting, gathering summary layout and explicit preparation status |
| /students | Phase 7 campus-scoped student search, registration, edits, archive and classification history |
| /scan | Preparation requirements and disabled scanner action |
| /meetings | Campus Meetings empty state, preparation guidance and disabled creation action |
| /more | Appearance/About links and clearly unavailable future tools |
| /settings | Live System / Light / Dark appearance controls |
| /about | CampusLife purpose, version and independent-affiliation information |
| unmatched route | Recovery page with a working return to Home |

The five base tabs use Expo Router's SDK 58 JavaScript tabs and a custom measured
tab bar. Scan is visually prominent, not operational. Header/back navigation,
active tab state, keyboard focus and disabled states are explicit. Navigation uses
the installed SDK's emitter/navigateToTab contract and root anchor setting.

## Design system

Theme tokens are in apps/mobile/src/theme/tokens.ts. The palette follows the
approved forest green, warm gold and light/dark surfaces. Contrast-safe mint is
used for actions on dark surfaces. System fonts need no network download. Local
SVG line icons use Expo-matched react-native-svg 15.16.0; these are UI symbols,
not QR generation. There is no logo on a generated QR sticker because this phase
does not generate stickers at all; the approved print specifications are unchanged.

Reusable components provide Screen/header/back navigation, text/headings, cards,
badges, buttons, empty/loading states, menu rows, information cards and key/value
rows. Safe-area padding and scrolling protect content from the bottom navigation.
Content is capped at 680 px on larger displays. Pressable targets are at least
48 px for header controls and 52 px for action buttons; tab items are larger.
Text retains platform font scaling. No decorative animation is introduced.

Visible terminology and mobile copy are centralized in shared constants, including
packages/shared/src/constants/mobile-copy.ts. Greetings are neutral. No user gender,
campus assignment or role is inferred. Administrative menu items are not exposed
without an actual authorization integration. Five navigation shells do not grant
access to backend data or replace Firestore/Functions authorization.

## Real behavior versus future functionality

Theme changes update all screens, navigation colors and status-bar appearance for
the current app session. System mode reacts to device appearance changes. Preference
persistence is not implemented: restarting/reloading returns to System, and the
Appearance screen explicitly explains that limit. No saved preference is claimed.

There are no sample students, membership records, invented meeting statistics or
mock sync success states. Unknown counts display an em dash with an explanatory
accessible label. Connection is Not checked; downloads/sync are not prepared.
Future registration, meeting creation, scanning and tool actions are disabled and
marked unavailable. No camera permission is requested. Phase 6 now adds real local
authentication and native SecureStore credentials through AUTHENTICATION.md. SQLite
attendance/outbox, real attendance readiness monitoring and sync remain unimplemented.

Loading and generic error/retry components are provided; exceptions are not echoed
into product error messages. Unknown-route recovery is browser-tested. A forced
render-crash/retry scenario has not been manually tested. Native launcher/splash
artwork remains from the scaffold and is not a finalized release asset.

## Verification and local preview

```powershell
npm.cmd run dev:mobile -- --clear
```

Use a compatible Expo Go and scan the new development QR on the same network.
Physical-device behavior must still be checked; native bundle success is not proof
of camera, persistence, device accessibility or on-device navigation correctness.

For repeatable browser checks, start the mobile preview in one terminal:

```powershell
npm.cmd run dev:mobile -- --web --localhost --port 8087
```

In another terminal:

```powershell
npm.cmd run test:mobile:web
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
```

Browser tests use Playwright 1.65.2 and installed headless Microsoft Edge on Windows,
with fresh isolated browser contexts rather than a user's profile. On other systems,
the configuration uses Playwright Chromium, which must be installed separately;
those platforms are not verified. No browser test is part of the production bundle.
The mobile browser preview uses Expo web output `single` (client rendering), rather
than the scaffold's server output. The separate Vite administration app is unchanged.
Tests wait for mounted client navigation before interacting with controls. Run
browser checks separately from native exports to avoid competing Metro builds.

Five browser tests cover all tabs, disabled data actions, About/back navigation,
live/per-session theme choice, system appearance changes, 320 px layout/keyboard
interaction and unknown-route recovery. Theme unit tests check resolution and actual
palette text/background pairs at 4.5:1. This is a token contrast check, not a claim of
complete WCAG conformance. Browser screenshots in .artifacts/phase5 are ignored
diagnostic artifacts, not native-device screenshots.

Before release, manually check Android/iOS safe areas and hardware back, large text,
VoiceOver/TalkBack, touch targets, system bars, tablet layouts and physical usability.
Phase 6 adds Serving One Account at /account, accessible through More, plus live
session status on Home. Browser credentials stay in memory; native offline grants
are bounded to 24 hours. See AUTHENTICATION.md. Phase 7 student management is next.

Reference: https://docs.expo.dev/router/advanced/tabs/

Phase 7 supersedes the unavailable Students action described in the Phase 5 history
above. Serving One Account now gates Campus Students. Registration, search/filter,
leader edits/archive and classification history are live against local emulators;
native registration persists in SQLite first. Scan/Meetings/future tools remain
unavailable. See STUDENT_MANAGEMENT.md for browser/native distinctions.

Phase 8 activates More ? QR Stickers and /qr. Campus Students supports explicit
QR selection, individual/bulk preview and leader/admin reasoned replacement. Native
pending drafts can show provisional codes; browser generation stays online-only.
Print documents remain black/white in both app themes. Browser/native print/share
boundaries, long-name blocking and pending physical checks are in QR_STICKERS.md.

## Phase 9 Meetings tab

The disabled Meetings scaffold above is superseded by the authenticated meeting
workspace: online create/edit/close/reopen/cancel, status/date filtering, bounded
pages, setup QR/text sharing and selected meeting display on Home. Native-only
prepared snapshots, provisional setup/paste import and explicit canonical linking
use SQLite under a valid grant. Browser selection is memory-only. Attendance
statistics remain unavailable; scanner actions remain disabled. See CAMPUS_MEETINGS.md.

Phase 10 supersedes the disabled native Scan scaffold with continuous capture,
manual cache preparation, permission/error controls, post-commit feedback, local
records and provisional counts. Browser scanning remains disabled and explicitly
native-only. Home reads actual local cache/pending counts and summaries on focus.
SCANNER.md distinguishes desktop verification from pending physical acceptance.

Phase 11 enables More > Synchronization with separate upload/review/accepted/
rejected counts, retry/rebuild controls and bounded online time review. Native
foreground work preserves camera capture independence; downloaded counts and
statuses refresh on completed downloads. Browser review is online-only without
fake device storage. See SYNCHRONIZATION.md for recovery and physical limits.
