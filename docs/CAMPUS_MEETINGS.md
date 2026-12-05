# Campus Meetings (Phase 9)

## Direct scanning shortcut

Each open meeting card now exposes Scan Attendance without opening its management
actions. Existing selection authorization and native persistence finish before
scanner navigation. The Select-only action and management workflow remain in
card details. Scanner-originated choosing opens Active meetings; other views
remain available. Creating a meeting does not automatically select it.

## Current Meetings wireframe layout

The mobile page now uses the supplied reference: Meetings title, concise subtitle,
Create New Meeting gradient action, three segmented views and compact calendar/
status/date cards. Upcoming is the default; Active means open on today's Manila
date; Past includes older dates and closed/cancelled records. The Active count is
for the loaded page only. Cards open their existing authorized actions via the
chevron/header. After a saved change, the page shows the affected meeting's view.

Campus selection, date/status filters, manual online/local loading, All loaded
meetings, selection clearing and native offline setup/import are available under
Meeting tools. Pagination remains explicit. No controls or offline records were
removed. Selected-meeting local totals are shown only when actually available;
no campus denominator, attendance percentage or progress bar is fabricated.
Schedules are currently absent, so cards say Schedule not set. No start/end times
from the reference have been hardcoded.

The following phase contracts remain unchanged.


Current presentation: see [MOBILE_REDESIGN.md](MOBILE_REDESIGN.md) for the green
mobile redesign and its tested/untested boundaries. Existing domain and offline
contracts below remain; historical phase descriptions are not a new release claim.

Development uses demo-campuslife and local emulators only. No deployment or billing change.

Campus Serving Ones and System Administrators can create a Campus Meeting, edit
its title, close, reopen or cancel it. Serving Ones can browse assigned-campus
records and select a prepared open meeting. Callables recheck current profile,
claims version, campus assignment and device; direct canonical writes stay denied.

Creation atomically reserves meeting_slots/{Manila-date}, saves the meeting,
immutable audit, receipt and change-feed entry. Stable operation UUIDs support
retry. Competing meeting UUIDs on one campus/date return the canonical record as
a conflict. Changes require current expectedVersion and a reason. Campus/date
cannot be edited. Cancelled meetings are terminal and retain their reservation.
Historical records are preserved; no hard delete is exposed.

Listing supports status/date filters, 25 rows by default, maximum 50, descending
date/ID cursors and one lookahead. The existing status/meetingDate index applies.
Emulator success does not establish production performance or index readiness.

Native preparation uses the existing campuslife-students-v1.db, separate
meeting_schema version 1 tables, and atomic persistent draft/outbox transactions.
The student schema and QR cache remain intact. Rows and selections are scoped to
UID/campus; current bounded offline authorization gates use. Cached status may
be stale while disconnected. A refreshed closed/cancelled snapshot clears the
selection. Submission is explicit and online; no automatic sync worker exists.

CLM1 setup codes share campus/meeting UUIDs, Manila date and an encoded title.
Real QR rendering, text copy/share and native paste import are provided. Codes
convey no authorization and are distinct from student QR codes. Camera import
is not implemented. Treat shared titles as potentially sensitive.

Independent provisional setups for the same day need explicit canonical review.
Accepting the canonical meeting atomically stores an alias, completes the setup
outbox and remaps selection, retaining the original draft. Future attendance and
sync must honor this alias ledger. No attendance records are captured or remapped
in this phase. Cancelled day reservations cannot be reused.

Canonical caches use monotonic versions. Cached lists page at 100 rows. The
pending setup view shows the first 100 unresolved entries; resolving those
reveals later entries. Later rows are retained. This is a current UI limit.
Browser preview is online-only with memory selection, without native SQLite.

Run root test, typecheck, lint and test:firebase. With seeded demo emulators and
mobile web preview at 127.0.0.1:8087, run test:meetings:web. Native storage/restart,
OS sharing and two physical disconnected devices require device acceptance.
Unencrypted-cache limits and Phase 8 physical sticker acceptance remain open.
Attendance capture, continuous scanning, full sync, Excel and PDF reporting are
later phases.

Mobile usability: native prepared meetings load locally first; the first online page
loads once after an online session is ready. Filters and Meeting options are optional.
Selecting a prepared meeting stays local and leads to Continue to Scan. Existing
provisional setup, lifecycle reasons, cached-status caveats and role checks remain.
