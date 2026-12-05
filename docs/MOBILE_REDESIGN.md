# Mobile green redesign - December 4, 2026

## Current visual target: uploaded four-screen reference

The user has now supplied the actual Home/Students/Scan/Meetings reference image.
The latest implementation follows that image: fixed book-logo/two-tone wordmark
header, compact wave/campus welcome artwork, slim campus picker, tinted horizontal
statistics, gradient pill actions, circular profile/Add controls, compact student
rows with QR selection, scan overlay controls and full mint selected tabs.
Earlier text-only review notes below are historical, not the current reference.

The notification bell/unread dot is omitted because notifications do not exist.
Appearance remains a working header shortcut. Campus totals/percentages and meeting
schedules are not invented to reproduce sample numbers. Local provisional counts
retain their meaning; readiness, caveats and sync details remain available behind
Device and sync details on Home. Student row tap opens all existing management
operations. QR selection still prepares real stickers through the existing flow.
Search remains explicit (search icon), not an unapproved repeated network request.
Scanner controls only overlay an actual running camera; web shows its native-only
fallback. All roles, offline transactions, QR formats and time review are unchanged.

The original reference is now the visual baseline; this is not a claim of identical
OS chrome, fonts or native behavior on every phone. Header and bottom navigation
stay outside content scrolling. Light/dark layouts preserve minimum touch targets.


The user specification supersedes the earlier mobile palette and fifth-tab label.
The attachment contained text only, with no reference image. Implementation follows
its written palette and layout. Settings retains the existing `/more` route; the
`/settings` route still controls appearance. Web administration is unchanged.

## Implemented presentation

- Central green/light/dark colors, spacing, typography, shadows, 16 px cards and
  14 px buttons. Interactive controls have minimum 48 px targets. Secondary text
  uses stronger slate shades to retain tested 4.5:1 contrast on alternate surfaces.
- Branded header, subtitle, account shortcut, appearance control and active tab styling.
- Reusable gradient/statistic cards, campus selector, filter chips, initials avatars,
  synchronization indicator, scanner frame and post-commit success feedback.
- Home local-time greeting, authorized campus selection, selected-meeting summary,
  real registration/meeting shortcuts and session/worker/pending status.
- Students search, classification chips, optional filters, avatars and floating Add
  action. Registration, edit, archive, classification/history and QR actions remain.
  Classification chips configure the explicit Search action; they do not silently
  issue additional network requests.
- Meetings All/Upcoming/Active/Past views apply to loaded records. Active is open
  on today's Manila date; upcoming is future open; past includes earlier dates and
  closed/cancelled meetings. Existing pagination and lifecycle forms remain.
- Native scanner green frame, reduced-motion-aware scanning line, post-commit fade,
  flashlight and front/back switching. Camera controls still need phone acceptance.
  Animation never gates capture, persistence, success feedback or synchronization.

Local system fonts require no download; no dependencies were added. Existing
SQLite/outboxes, authorization, schemas, Firebase configuration, Security Rules,
permanent QR payloads, historical snapshots, Time In review and sticker sizes are
unchanged. No billing, deployment or live-service change was made.

## Data boundaries and unsupported features

The existing service exposes no complete campus registration total. That statistic
and attendance percentages remain explicitly unavailable; partial QR cache counts
are never substituted. Present Today shows the selected meeting's local summary
only when its Manila date is today. Student Saints/Gospel Friends statistics refer
to the selected meeting, not a complete campus directory. Local/provisional counts
are not combined disconnected-device totals or server-confirmed attendance.

Meeting start/end schedules are not configured in the existing schema. No times,
durations or progress percentages are invented. Attendance remains Present with
Time In. Time Out is unsupported under the approved attendance policy and is
identified in preparation guidance rather than presented as a fake selector.
Notifications are not implemented. Excel import/export and PDF reports remain in
web administration; native controls are not simulated.

Online/offline indicators describe the last authorization result, not a continuous
internet reachability test. Syncing/pending use real worker state. Web does not
simulate native camera, SQLite or offline authorization.

## Run and verify

Use `scripts/dev-npm.cmd` with the documented emulator-only configuration. Start
saved demo emulators, then `dev:mobile:lab -- --host <private-LAN-IP>` for Expo Go.
Open the generated connection page and reload the project without clearing data.
The temporary browser QA preview is separate from the phone profile.

See DEVELOPMENT_PROGRESS.md for exact verification results. Browser layouts and
bundle compilation do not prove physical camera, native FPS, offline persistence,
multiple disconnected phones or Epson actual-size printing acceptance.


If the phone repeatedly opens an older layout, the lab supports a server bundle
cache rebuild: `scripts/dev-npm.cmd run dev:mobile:lab -- --host <private-LAN-IP> --clear`
after stopping that lab. This does not clear Expo Go storage or SQLite. Reopen the
same lab QR after Metro is ready. A persistent mismatch requires inspecting the
phone screenshot/address; server bundle compilation alone cannot verify its UI.


## Visual review refinement

The follow-up review used the approved written green reference specification;
no image was available in the conversation. It is not a pixel-match certification.
The existing green palette and contrast-safe text colors were retained.

Corrected inconsistencies:
- Removed routine card outlines and secondary button outlines. Borders remain on
  inputs, keyboard focus and meaningful active-meeting highlights.
- Secondary actions use quiet alternate surfaces. Primary green actions retain
  stronger emphasis; buttons retain minimum 48 px targets and visible focus.
- Reduced banner padding/type scale and consistent screen gaps for less crowding.
  Horizontal padding is 16 px on narrow phones and 20 px on larger widths, within
  the existing centered maximum-width layout.
- Consistent local system typography now includes form inputs/header subtitle.
  Cards, fields, chips, navigation backgrounds and buttons share established radii.
- Unified navigation icons at 22 px; retained active mint/green state and safe areas.
- Dark cards have no elevation/shadow. Light cards retain only a faint surface shadow.
- Normalized gradient direction, compact statistic hierarchy and avatar proportions.
- Flashlight on-state now has visible primary-button emphasis, using existing state.

These are presentation-only changes. Permissions, routes, filters/search submission,
registration, QR, meeting lifecycle, offline capture/outbox and synchronization logic
are unchanged. Phone visual/camera acceptance remains separate from browser tests.


Web decoration uses DOM-safe aria-hidden/focusable props rather than passing the
native accessible boolean to SVG. Development-mode SVG/sign-in regressions use
playwright.svg.config.ts on 8081; demo emulators and apps/mobile/.env are required.
Computer web previews use localhost emulator endpoints. Phone preview 8089 uses
its injected LAN gateway settings instead; do not use localhost on the phone.


## Meetings wireframe follow-up

Meetings now matches the reference hierarchy with one primary Create New Meeting
button, exactly three segmented views, compact calendar/status/chevron cards,
localized Manila dates and mint active cards. Advanced controls are under Meeting
tools. All loaded meetings is still available there. The Active badge count covers
loaded records, not a complete campus count. Schedules/registration denominators
remain unsupported, so no sample times, percentage or progress bar is fabricated.


## Gradient blending refinement

Primary actions use a vertical three-stop green blend rather than a broad diagonal
jump into a different hue. Hero cards use a forest-to-green midpoint. Dark actions
stay within fresh greens instead of fading to a pale mint. Banner circle bands
were removed and wave/building opacity reduced so artwork does not divide the
color surface. All intermediate colors are theme tokens and meet the existing
4.5:1 text checks. This changes decoration only, not interaction or data.


Native screenshot follow-up: gradient backgrounds now use measured outer-container
width/height for SVG viewports and fill rectangles. Percentage dimensions inside
padded native views had left a solid-color strip. Resizing updates measured bounds;
icons/text remain in the existing foreground layer. Phone confirmation is required
before treating native rendering as accepted; no app data should be cleared.
