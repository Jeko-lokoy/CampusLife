# Development runtime

The development runtime is Node 24 (minimum 24.15.0, verified/pinned 24.23.0),
with bundled npm 11.21.3. Windows x64 can use the workspace-local setup below.
Firebase Functions remain Node 22; the existing portable runtime is 22.23.5.
No system Node installation, global PATH or execution policy is changed.

## Windows setup

The separate Firebase Node 22/Java setup in FIREBASE_DEVELOPMENT.md must already
be installed before the native rebuild. From the repository root:

```powershell
node scripts/setup-development-runtime.mjs
.\scripts\dev-npm.cmd install --ignore-scripts
.\scripts\dev-npm.cmd run rebuild:firebase-native
.\scripts\dev-npm.cmd run test:runtime
```

Setup downloads the pinned ZIP and SHASUMS256.txt from the official nodejs.org
version directory, checks SHA-256 before extraction, and checks the resulting Node
version. Windows tar extracts the archive; PowerShell performs the HTTPS downloads
through inline commands without changing execution policy. Downloads/extraction
remain in ignored .tools. Rerunning setup checks an existing Node/npm installation.
It is not an integrity monitor for later local tampering. No global install occurs.

Use scripts/dev-npm.cmd wherever repository examples say npm.cmd; it sets PATH
within a setlocal block and returns npm's exit code. Framework versions are preserved.
Use the dedicated rebuild after install to target Node 22. The runtime tests require its native binary
to load and require Superstatic/Hosting to use RE2 instead of the optional JS fallback.
A missing/incompatible binary is a failed verification, not a silently accepted fallback.
The targeted rebuild runs the re2 install script; other dependency scripts are not
blanket-approved. On other operating systems use supported Node 24 and platform
build prerequisites, and adapt the separate Firebase runtime workflow; this Windows pass does not verify them.

## Separate Firebase Functions runtime

scripts/emulators.mjs requires supported development Node at its entry point, then
launches both Firebase CLI and Functions with the separate portable Node 22.23+
executable. Firebase uses the CLI executable when selecting the Functions runtime;
PATH alone does not select it. The first attempted CLI-on-24 approach was rejected
during verification because Firebase logged Functions running on 24.

rebuild:firebase-native invokes the portable Node 22 npm to rebuild only re2 for
that ABI. Runtime tests invoke Node 22 explicitly to verify Hosting's native RE2.
The emulator launcher fails before startup if that native check fails; it does not
silently accept Superstatic's optional JS fallback. Web/mobile development remains
Node 24.23. Running an ordinary Node 24 npm install with scripts can replace RE2's
binary with an ABI-24 build; rerun the dedicated native rebuild afterward. Do not
change the Functions nodejs22 setting to solve a CLI dependency.

```powershell
.\scripts\dev-npm.cmd run build:web
.\scripts\dev-npm.cmd run emulators:start
# Start with a saved local export instead:
.\scripts\dev-npm.cmd run emulators:start -- --import .firebase-emulator-data/runtime-before-verification
```

Import accepts an existing export inside .firebase-emulator-data only. Do not run
isolated test:firebase while exploration emulators are running; export first,
stop them, run isolated tests, then restore. Emulator endpoints/project restrictions
and deployment/billing guards remain unchanged. Native SQLite data is not migrated
or cleared by these tooling changes.

## Security boundary

re2 is pinned to 1.27.2 to resolve the remaining known npm audit finding. A zero
advisory audit covers the audited dependency graph at that time, not application
security, real-data approval, phone behavior or production readiness. Physical QR,
multi-device offline/process-kill, local data protection and privacy/deployment
acceptance remain open. See PHASE14_VERIFICATION.md and DEVELOPMENT_PROGRESS.md.
