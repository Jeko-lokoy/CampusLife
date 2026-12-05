# Local data protection - Android backup configuration

This Phase 14 follow-up configures future native Android builds. It does not migrate,
delete or encrypt a database, clear credentials/outboxes, or change offline capture.
Use synthetic data only. Physical backup/restore behavior has not been observed.

## Implemented configuration

app.json explicitly sets android.allowBackup=false. The CampusLife config plugin
also writes allowBackup=false and references two app-owned Android XML resources:

- campuslife_backup_rules.xml: excludes all nine documented app-data domains from
  legacy full backup.
- campuslife_data_extraction_rules.xml: excludes those domains separately from
  cloud-backup and device-transfer on Android 12+.

Domains are root, file, database, sharedpref, external, device_root, device_file,
device_database and device_sharedpref, with path=".". This includes SQLite files,
private preferences/SecureStore and app-managed external files. Cache/no-backup
locations are already excluded by Android's backup model. Files a user deliberately
exports outside app-managed storage are not recalled or protected by these rules.

SecureStore configureAndroidBackup=false lets the app-owned policy cover its data;
sharedpref exclusions include SecureStore. Conflicting existing native rules fail
prebuild instead of being silently overwritten. The plugin is registered last and
is repeatable. Resource files are copied only into the generated native project.

Android documents manufacturer-dependent behavior for allowBackup=false on newer
versions, so the explicit device-transfer exclusions are also supplied. The policy
still requires actual tests on the intended devices. Android cross-platform transfer
APIs and iOS backup exclusions are not configured/accepted by this milestone.

## Preservation and recovery

No installed app or existing OS backup was changed/deleted by editing configuration.
Existing Expo Go binaries do not acquire these native rules. They take effect only
in a newly generated and installed native development/release build. No APK/IPA was
compiled, installed or device-tested here. iOS app behavior is unchanged.

SQLite remains unencrypted. Device lock, encryption/key lifecycle, backup/reinstall
and lost-device acceptance remain release gates. Excluding backup means an outbox
present only on a lost/uninstalled/reset device cannot be recovered from that backup.
Synchronize and verify pending records before a planned uninstall/reset; never clear
pending records automatically to satisfy a test. Offline capture remains available
within its approved authorization window, independent of connectivity.

## Verification

Two tests run real Expo Android mods in isolated synthetic native fixtures: generated
manifest/resource exclusions, repeated generation, SecureStore composition, preserved
camera/label values, and rejected conflicting third-party rules. Full Expo Android
prebuild also ran in an ignored scratch project with a synthetic package identifier.
The working mobile project/config/package and existing databases were not prebuilt
in place. An independent XML parser inspected the complete generated manifest and
both resources. This is configuration evidence, not Android build/device evidence.

See DEVICE_ACCEPTANCE.md for the supplied Tecno/iPhone/Epson targets and pending
physical results. Test outputs are ignored under .artifacts/mobile-backup.

## Primary references

- [Android backup and device-transfer rules](https://developer.android.com/identity/data/autobackup)
- [Expo SecureStore backup configuration](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)
- [Expo Android allowBackup](https://docs.expo.dev/versions/latest/config/app/#allowbackup)
