# Physical acceptance - supplied hardware targets

The user supplied these targets on 2026-12-04. Availability/target names are not test
results. Exact device identifiers and observed outcomes must be filled in during the
session; no phone, printer, backup/restore or multi-device test has passed yet.

| Target | User-supplied range | Details still to record | Status |
|---|---|---|---|
| Android | Tecno, Android 14-16 | Exact model, Android version/build, camera and app build | Not run |
| iPhone | iPhone 13 and newer | Exact model, iOS version/build and app build | Not run |
| Windows web | Windows administration | Windows/Edge version, local demo environment | Existing local browser checks passed; physical print pending |
| Printer | Epson L5290 | Driver/version, paper/stock, print settings and measured output | Not run |

These ranges define acceptance targets, not universal support for every model/OS.
The installed SDK/dependencies and native build determine OS compatibility; phone
hardware alone does not establish an iOS version. Additional models/versions require
additional observed results. There is no native Windows mobile app claim.

## Before testing

Use only synthetic students with opaque permanent QR payloads. Record the exact
build and use the demo Firebase environment. Phone connectivity to the current local
emulators must be established and verified first; loopback addresses on the computer
are not automatically reachable from a phone. A reviewed local lab connection or
USB setup is a prerequisite, not a cloud/paid-service fallback. This milestone did
not change emulator network binding or firewall configuration.

QR/camera/offline behavior can initially be explored in compatible Expo Go, but the
Android backup rules require a newly built native app. Expo Go does not prove those
rules. Native builds, iOS backup protection and actual device execution remain pending.
Keep an emulator export and never erase an existing pending outbox for a test.

## Epson L5290 / Windows print calibration

1. Select synthetic students in CampusLife's QR sticker UI and prepare the default
   A4 sheet (25 mm wide by 30 mm high stickers, large QR with small name beneath).
2. In the installed Windows/PDF print workflow choose Epson L5290 and actual size /
   100% scale. Disable fit-to-page and browser headers/footers. Record the actual
   driver settings. Start with a calibration sheet before consuming label stock;
   use only media supported by the printer and its manufacturer instructions.
3. Measure printed sticker width/height, verify the white QR quiet zone and name
   legibility, and scan labels near the sheet center and corners. Record dimensions
   and results rather than assuming the PDF's dimensions survived the driver.
4. Test repeated scans with a Tecno phone and an iPhone. Record lighting/distance
   and failures. Validate the optional 30 x 35 mm format separately if used.

## Two-device offline and convergence session

Prepare the same campus/student/meeting cache on two actual phones. Disconnect both,
scan the same sticker repeatedly and on both phones, then force-close/reopen apps.
Record local attendance/outbox counts and original IDs. Reconnect in both orders,
interrupt/retry delivery and confirm no pending record is silently lost. Untrusted
Time In must remain pending until an authorized Campus Serving One reviews it.
After review/sync verify one canonical attendance and preserved historical membership
with audit records. Test account isolation and device revocation separately.

## Backup/restore session

Only use a disposable native test installation and synthetic data. Record Android
cloud-backup and device-to-device outcomes separately on available Tecno OS versions.
Confirm the installed manifest/rule resources match LOCAL_DATA_PROTECTION.md first.
Do not uninstall/reset a device containing unverified pending records. A release
cannot claim backup exclusion from prebuild output or a desktop bundle alone.
iOS backup/keychain/reinstall handling is a separate open acceptance item.

## Result record

For each case record date, tester, model/OS, build, setup, expected/actual result,
pass/fail/not-run, evidence location and follow-up. Leave unperformed cases Not run.
A failed or missing physical test keeps its release gate open. Report actual results
back into DEVELOPMENT_PROGRESS.md; never turn the target list into a pass declaration.

## Expo Go lab session

The user confirmed that their current setup is Expo Go only. EXPO_GO_LAB.md now
provides a private-interface gateway and separate Metro 8089 workflow, without an
Android SDK/JDK or iOS native build. A phone browser returned JSON containing
"demo-campuslife" according to the user: phone-to-gateway health connectivity is a
user-reported pass. Exact phone model/OS was not specified. Expo Go app sign-in,
camera/offline/multi-device and printer results remain pending; this observation
must not be used to mark the broader matrix passed.

User-reported result on 2026-12-04: the project can now be opened after the Expo
preview-mode change. This confirms app opening on the reporting phone only; exact
model/OS was not specified. Sign-in/campus visibility, QR scanning, offline persistence,
multi-device convergence, printing and native backup acceptance remain unconfirmed.

User reported "done" after the Epson QR preparation/printing instructions. Record
the printing step as user-reported completed; exact print settings, measured
25 x 30 mm dimensions, legibility and camera scan results are not yet confirmed.
