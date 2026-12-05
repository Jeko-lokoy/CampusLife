# CampusLife enhancement audit

**5 December 2026 · Enhancement Phase 1 of 10.** The [consolidated specification](ENHANCEMENT_SPECIFICATION.md) governs new work. Its phase numbers are separate from the original development roadmap. This inventory describes the build before enhancement Phase 2. See [development progress](DEVELOPMENT_PROGRESS.md) for the completed role migration.

## What the current build supports

| Area and implementation | Current behavior | Work required by the new specification |
|---|---|---|
| Accounts · shared `domain/authorization.ts`, Functions `sessions.ts`, `serving-ones.ts`, Firestore Rules | Three roles. Administrator-managed, versioned profiles and claims, current campus assignments, revocable device sessions, bounded native offline grants. A single account can already have multiple campuses. Session refresh retains an authorized selection in memory. | Two permanent roles. Persist last authorized campus per user, revalidate on restore, separate meeting-specific authority from campus assignment. Coordinate Rules, trusted operations, grants, administration UI and pending account changes. |
| Students · `student-client`, Functions `students.ts`, web Excel import | Registration, duplicate warnings, edits, effective membership history, native queued registration and permanent opaque QR. Excel has five columns including membership. New One/Returning One derives from attendance history. | Add an independent Brother/Sister field to registration, import, cache, filters and historical snapshots. Keep earlier observations readable and show unspecified where evidence is missing. |
| Meetings · `meeting-client`, Functions `meetings.ts` | One canonical meeting per campus/Manila date via transactional reservation. Creation immediately opens attendance. UI groups by date and status. Native provisional setup can be selected and reconciled. | Schedule and actual opening/closing times, creator as Meeting Lead, audited transfer, weekly conflict warning, duplicate configuration only, participant joining and server-authorized offline opening state. |
| Attendance · `attendance-client`, `sync-client`, Functions `synchronization.ts` | Native QR capture commits SQLite attendance and outbox together. Foreground synchronization reconciles observations, uses operation receipts and writes deterministic meeting/student attendance. Untrusted Time In requires human review. | Equivalent validated manual attendance, trustworthy window evidence, authorized corrections, eligibility snapshots, participant queue confirmations and revisioned report finalization. Session enrollment currently issues a new device ID. Design an installation identity separately from the revocable session credential. |
| Administration and reports · `apps/web/src`, Functions `administration.ts` and `import-reports.ts` | Online account/campus management, paged records, Excel import/export, report preview and browser PDF printing. Existing cross cells combine membership and New/Returning. | Serving One access to scoped imports, reports and own activity. New cross cells combine Brother/Sister and membership. Calculate rates and non-attendees only with a reliable historical roster. Surface meeting and device confirmation state. |
| Mobile · `apps/mobile/src/app`, `components`, `theme`, `scanner` | Expo Router has Home, Students, Scan, Meetings and Settings. Theme/context, tab bar, gradient components and floating feedback are reusable. Appearance preference is in React state. Native camera workflow includes meeting selection, permission and local feedback. | Role-based Home actions, persistent preferences, elevated center Scan button, preparation/details screens, full student profiles and reduced-motion-aware transitions. Each action needs a working data source and authorization. |

### Dependency and design assessment

Verified installed mobile packages include Expo 58.1.1, Expo Router 58.0.34, React 19.3.0, React Native 0.88.1, Expo SQLite 58.0.18 and Expo Camera 58.0.14. Reanimated 4.7.1, Worklets 0.13.0, SVG 15.16.0, Expo Haptics 58.0.8 and Expo Print 58.0.9 are already installed. Audio, SecureStore, sharing and safe-area support are present in the mobile manifest. Web uses ExcelJS and its existing print adapter. Development uses Node 24 and emulator Functions use Node 22. The audit required zero dependency installations.

For design Phase 6, extend the existing tokens and shared buttons, cards, header and tab bar. Use Emerald #059669 for primary actions, Deep Emerald #065F46 for foreground combinations requiring more contrast, and Royal Blue #2563EB for secondary emphasis. Dark surfaces and accents follow specification section 3. Test contrast at gradient endpoints, enlarged text, safe areas, reduced motion and continuous scanning. Keep the existing five navigation destinations.

## Emulator inventory

From the repository root with the local demo emulators running:

```powershell
.\scripts\dev-npm.cmd run audit:enhancement
```

This developer command reads projected Firestore fields in pages of 100 and prints aggregate counts. It uses the loopback demo configuration. It inventories canonical campus subcollections and excludes student attendance-history subcollections also named `meetings`. Assignment counts include only active legacy Serving One profiles with active assignments to active campuses. It does not inspect passwords, Auth claims, phones or local queues. It reads several queries over time, so concurrent edits can affect the totals.

| Observed in the local exploration dataset | Count |
|---|---:|
| Campus documents, including test campuses | 9 |
| Profiles by stored role | 1 super_admin, 1 campus_leader, 10 volunteer |
| Unknown roles / profiles with pending account administration | 0 / 0 |
| Active non-admin profiles with zero / one / multiple authorized campuses | 0 / 10 / 1 |
| Student documents / without an explicit Brother or Sister | 53 / 53 |
| Campus Meeting documents / without an explicit lead / without both schedule endpoints | 9 / 9 / 9 |
| Open meetings missing an actual opening timestamp | 2 |

These are local development counts. The proposed field names checked by the tool are `brotherSister`, `leadUid`, `scheduledStart`, `scheduledEnd` and `attendanceOpenedAt`. Presence checks measure migration scope. Historical accuracy needs source evidence.

## Changes that must travel together

1. **Roles and campus access.** Keep Auth UIDs and assignment documents. Map the existing administrator to Administrator and both non-admin roles to Serving One. Treat unknown roles and interrupted account-management operations explicitly. Change the claim issuer, profile/version checks, Rules, shared permissions and client gates together. Require renewed credentials after version changes. Keep account/assignment management administrator-only. Split create/duplicate from meeting management before permitting Serving Ones to create meetings. A legacy campus-wide permission must never grant authority to close or correct another person's meeting.
2. **Student migration.** Read missing Brother/Sister as unspecified, require explicit input on new registrations and record authorized changes with effective dates. Preserve ID, token, existing history and old outbox payloads through retries. Extend transport schemas before producing new fields because existing strict decoders can reject additive changes. Include the import template and validation in the same change.
3. **Meeting lifecycle and participation.** Preserve the canonical ID, daily reservation and creator. Store a separate lead UID and audit transfers. Keep unknown legacy schedules and opening/closing times explicit. A last edit is insufficient evidence for a historical opening time. Capture roster eligibility with historical classifications. Store participating user/device pairs, last reported readiness, pending count and completion acknowledgment. Preserve pending provisional setups for reconciliation while requiring verified opening evidence for new offline capture.
4. **Reporting and reconciliation.** Keep canonical membership and New/Returning history alongside new dimensions. Count unique eligible students per meeting. A closed meeting may still have offline devices with unknown queues. Record later approvals/corrections as report revisions. A missing historical denominator leaves the attendance rate unavailable.

Rules currently deny direct client writes and independently gate scoped reads. Trusted Functions must validate the target meeting, campus, active principal, current device and permission inside consequential transactions. Add scoped participant/roster reads only when those paths exist. Existing indexes cover bounded student name/grade/membership queries, meeting status/date and several history/report reads. Phase 2 can reuse profile and assignment document reads. Add student classification/sort, campus schedule/status or audit actor/time composites alongside their actual query shapes and emulator tests. Preserve the existing exclusions for contact and QR fields. This audit changes neither Rules nor indexes and performs no migration.

## Verification and next milestone

Run the baseline from the repository root:

```powershell
.\scripts\dev-npm.cmd test
.\scripts\dev-npm.cmd run typecheck
.\scripts\dev-npm.cmd run lint
```

For phone startup, use the current local demo LAN host with the existing lab command in [Expo Go lab](EXPO_GO_LAB.md), adding `--dev-tools` for the development UI. See [development progress](DEVELOPMENT_PROGRESS.md) for this audit's results.

**Next implementation milestone: enhancement Phase 2, role permissions and multi-campus authorization.** Exercise both account roles, zero/one/multiple assignments, reassignment during a session, legacy claims/grants, pending account work, and denied cross-campus, admin-only and meeting-management operations. Use isolated emulators for mutation tests.

### Device acceptance checklist for subsequent phases

- [ ] On Tecno Android and iPhone 13 or later, verify the signed-in campus returns after restart and a removed campus becomes inaccessible on revalidation.
- [ ] Join one shared meeting on two installations. Verify readiness and cached opening state, disconnect both devices, scan the same synthetic student, restart and inspect pending rows.
- [ ] End the meeting while one device is offline. Check that its queue state remains unknown, reconnect in both orders, review uncertain Time In and verify one canonical attendance with its audit history.
- [ ] Test manual and QR capture for the wrong campus and a closed window. Verify camera release on backgrounding, sound/haptics, large text and reduced motion.
- [ ] Print an actual-size 25 × 30 mm QR/name sticker on the Epson L5290. Measure it and scan it on both phones. Record OS, Expo Go and printer settings in [device acceptance](DEVICE_ACCEPTANCE.md).
