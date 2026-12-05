# Expo Go physical exploration lab

The user currently uses Expo Go, without an installed Android SDK/JDK. This milestone
prepares local Android/iPhone exploration without a native build, paid service, EAS
build, cloud backend, public tunnel or firewall-rule change. It does not apply the
native Android backup rules to Expo Go. Native backup/restore, encryption and APK/IPA
acceptance remain pending.

## Start on this Windows computer

Use compatible Expo Go for SDK 58 and the same trusted Wi-Fi on computer and phone.
The detected Wi-Fi address for this session is 192.168.1.58; it may change with DHCP.
The import path below is the latest snapshot saved on this computer during this pass;
use your own latest printed export path in later sessions.

```powershell
# Terminal 1, if local emulators are not already running:
.\scripts\dev-npm.cmd run emulators:start -- --import .firebase-emulator-data/exploration-1796380133353-98ee9b2b
# Terminal 2:
.\scripts\dev-npm.cmd run dev:mobile:lab -- --host 192.168.1.58
```

The lab command rejects public/wildcard/loopback/unassigned listener addresses and
requires the existing localhost emulator hub/Auth/Functions. It launches a separate
Expo Go server on 8089, leaving the original 8081 process intact. It injects only
explicit demo Firebase public configuration into that child process, overrides stale
live settings and disables dotenv loading for that process. It does not edit .env,
.env.local, Firebase bindings, SQLite data, credentials or firewall rules.

The phone lab defaults to Expo JavaScript preview mode (--no-dev --minify). This
avoids a mandatory Fast Refresh/HMR socket during feature exploration. Close and
reopen the project in Expo Go after switching modes; do not clear its app data.
Changes require a reload. Developers who need Fast Refresh can explicitly append
--dev-tools; the phone must then maintain its CLI WebSocket connection. Initial
bundle loading still needs Metro, and Expo Go cold-start/offline behavior remains
unverified. This mode does not create a standalone/native release build.

A connection QR is generated at .artifacts/expo-go-lab/connect.html (with an SVG
beside it). Open the HTML on the computer and scan that development QR from the
phone/compatible Expo Go workflow. It opens exp://192.168.1.58:8089. This connection
QR is separate from student attendance stickers and their 25 x 30 mm contract.

## Gateway and boundaries

Only private-interface ports 9099 and 5001 forward to the matching localhost Auth
and Functions emulators. Auth allows the app's password/custom-token sign-in and
token-refresh routes; Functions allows only named current callable exports under
/demo-campuslife/us-central1. Other projects, paths, emulator owner access, admin
routes and unsupported methods are rejected. Firestore, hub and admin UI are not
proxied. The app currently accesses data through its authorized callable Functions;
direct Firestore SDK access through this lab is not supported.

Requests are limited to 1 MiB; responses preserve backend authorization/error status.
Cookies/arbitrary forwarding headers and upstream browser CORS headers are not
forwarded. Payloads/tokens are not logged. Lost upstream connections return a
retryable 502; client persistent outbox/retry semantics are unchanged. These controls
do not turn development emulators into a production security boundary. Trusted lab,
synthetic data only; do not forward router ports or use the lab on public Wi-Fi.

## Phone steps

1. Open http://192.168.1.58:9099/campuslife-lab-health in the phone browser. Expect
   JSON containing demo-campuslife. This proves that phone-to-gateway route only.
2. Open the new connection QR/URL in SDK-58-compatible Expo Go. Allow the app's local
   network permission if prompted. If it reports an SDK mismatch, record the exact
   message and installed Expo Go version; do not claim OS/model compatibility.
3. Use the synthetic Serving One account documented in WEB_ADMINISTRATION.md. Verify
   online status and selected campus before cache preparation. Sign out/re-sign in
   if an old emulator session was invalidated by restoring a snapshot; do not clear
   app data or pending SQLite outboxes to fix authentication.
4. Record exact Tecno/iPhone model, OS build, Expo Go version and observations in
   DEVICE_ACCEPTANCE.md. Prepare scanner caches online before the offline session.
   Only then test QR capture, force-close/reopen and reconnect/review/convergence.

A browser health pass does not prove Expo Go permission, authentication, camera,
offline capture, native backup or two-device convergence. The user reported the
expected health JSON from a phone; its exact model/OS was not specified. App sign-in
and full physical acceptance are separate observations pending confirmation.

## Stop, save and resume

Ctrl+C in the lab terminal stops its gateway and separate Metro process. It does not
stop the underlying emulators or remove local records. Before stopping emulators:

```powershell
.\scripts\dev-npm.cmd run emulators:export
```

Export writes a unique ignored .firebase-emulator-data/exploration-* directory,
with the fixed demo project, Node 22 and DEBUG removed. Save the printed path and
use emulators:start -- --import <that-directory> next time. Emulator state is not
persistent merely because a prior server was running. At this session's start the
emulators were stopped; the latest saved runtime-before-verification snapshot was
restored. Unexported changes from a stopped session cannot be reconstructed.

If a phone cannot reach the health URL, check same Wi-Fi/guest isolation and the
selected computer IPv4. No firewall rule was changed by this task. Review Windows
private-network access locally rather than disabling the firewall. iPhone native
builds still require a suitable macOS/Xcode/signing workflow; none was created here.

## Evidence

Tooling tests cover private interface validation, denied admin/project/method/owner
routes, bounded requests, preserved denial/body/auth, stripped cookies/CORS, live-env
replacement and unavailable-upstream handling. A real demo REST sign-in/enrollment,
scoped student read, refresh and sign-out passed through the LAN gateway from the
computer. Android and iOS SDK-58 manifests and Metro bundles were fetched successfully.
These are local network/bundle results, not phone execution or native build results.

References: [Expo Go versus native development builds](https://docs.expo.dev/develop/development-builds/introduction/),
[Expo local native build prerequisites](https://docs.expo.dev/guides/local-app-development/).

Preview mode uses the [official Expo non-development workflow](https://docs.expo.dev/workflow/development-mode/).
