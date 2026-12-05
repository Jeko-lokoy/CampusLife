# Phase 13 Excel import and report exports

This milestone adds online, campus-scoped Excel student import and Excel/PDF
attendance reports to the web workspace. Firebase remains the demo Local Emulator
Suite. Native SQLite attendance and outboxes are unchanged. Use synthetic data only.

## Access and navigation

Authorized Serving Ones and Administrators see **Excel Import** and **Meeting
Reports** in the sidebar. The server requires current `edit_student` for bulk import
and `generate_reports` for report/roster/export operations. Enhancement Phase 2 grants both account roles these permissions in their authorized campuses. Current role,
claim version, campus assignment, active campus and device checks run inside server
transactions. Client visibility never grants access. New private export receipts
remain denied by Security Rules.

## Student import

1. Select the destination campus and open Excel Import.
2. Download the Phase 3 workbook template. Keep its one `Students` worksheet and
   exact six headers in template order. The final column is Brother/Sister.
3. Enter plain text. Campus Code must exactly match the selected campus. Classification
   must explicitly be Student Saint or Gospel Friend (their plural labels are also
   accepted). Enter Brother or Sister in the final column. Move rows from older
   templates into the six-column template and complete the final column before
   previewing. Keep contact numbers as text to preserve leading zeros and `+` prefixes.
4. Select the `.xlsx` file. Preview performs shared validation and bounded server
   duplicate-name checks. It writes no student data.
5. Review row errors and possible duplicates. Duplicate names are warnings, never
   identity matches or automatic merges. An unchecked possible duplicate is skipped.
   Explicitly select 'Create a separate student' only after reviewing the people.
6. Confirm the preview, then import. Each valid acknowledged row commits independently
   through the existing registration transaction, receiving a permanent opaque QR
   token, classification history, audit event (`source=excel_import`) and sync change.
   Import never edits or overwrites existing students.
7. Review saved/skipped/duplicate/failed counts and download the results workbook.
   Up to 100 successful students can be selected for the existing QR sticker workflow.
   Larger imports can print in batches from Campus Students; geometry is unchanged.

Limits: 500 data rows, five columns, one worksheet, 2 MB compressed upload and 8 MB
expanded content. Both declared ZIP-directory sizes and actual streaming expansion
are checked before workbook parsing. Formula, rich-text and hyperlink cell objects,
numeric contacts, invalid membership and unexpected fields are rejected. The template
formats input columns as text and supplies classification validation. Empty trailing
rows are ignored; internal empty rows retain their source position and validation
errors. `.xls`, CSV, encrypted files and multi-sheet imports are not supported.
No workbook formula is evaluated and original workbook objects are not copied into
exported files. Parsing remains a browser operation; hostile-workbook penetration,
browser memory and large-device testing remain Phase 14 work.

Retries preserve each row's original student/operation/device/timestamp payload in
memory. A failed request pauses subsequent rows; saved rows remain saved. A server
name warning can be acknowledged and retried using the same uncommitted operation.
After an uncertain failure, acknowledgement is frozen until that request is resolved.
Leaving the screen stops further rows after the in-flight request; a committed request
cannot be undone by navigation. Browser refresh/sign-out loses the in-memory preview
and retry identifiers. Re-importing a workbook requires renewed duplicate review;
there is no persistent web import outbox. Save the results before closing the session.
Native SQLite pending work is never changed or deleted by these operations.

## Attendance reports

Select a campus, then choose a selected Campus Meeting, Monday-Sunday week, calendar
month, calendar year, or inclusive custom Manila date range. Select individual meetings
from Campus Meetings first. Optional filters use current grade/year, historical
membership and derived New One/Returning One. All filters are applied before totals.
Changing fields does not mutate an existing report: select Generate report again.

Reports use confirmed canonical attendance only, excluding voided records and meetings
whose current status is cancelled. Unreviewed observations and offline device queues
are not attendance totals. Membership comes from the attendance snapshot. New/Returning
uses the student's first valid meeting in all available history, including history
outside the requested date range. Names and grade/year are current and labeled as such.

Pending or missing history blocks the complete report rather than presenting guessed
New/Returning counts. Refresh attendance history processes at most 50 existing bounded
history-job steps; repeat if more remain, then generate. No background worker or device
sync guarantee is implied by this button.

Each completed report shows Total Gathered (attendance entries), Unique Students,
Student Saints, Gospel Friends, New Ones, Returning Ones, and all four cross cells:
New/Returning Student Saints and New/Returning Gospel Friends. Each independent
classification dimension sums to attendance entries. A student attending three meetings
contributes three entries but only one unique student within the filtered report.

### Consistency and read limits

The server scans at most 50 source canonical rows per request, ordered by meeting date
and document ID. At most 50 current student, history and meeting records are joined per
page. Name/contact/token registries are not downloaded to compute reports. Empty
filtered pages may still have a next cursor. The client follows all cursors, capped at
5,000 source rows; exceeding the cap rejects the entire report, with no partial export.
Use a narrower range to reduce a large report. The default ascending meetingDate index with its default document-ID ordering
supports the source scan; filter joins are bounded post-filtering, not claims of
production read optimization. Actual Firestore index/cost/load acceptance remains open.

All pages carry the campus sync revision. A concurrent student, meeting, attendance or
history change invalidates the whole report and requires regeneration. The final export
and each PDF print request recheck that revision and current authorization. This trades
occasional retries during busy attendance periods for coherent reports. Export
receipts/audits do not themselves advance the campus sync revision. No live snapshot
listener, remote file revocation or production throughput guarantee is claimed.

## Excel and PDF files

Attendance Excel has a Summary sheet (filters, date range, generated time, ten metrics
and per-meeting entry/unique counts) followed by detailed Attendance. Dates/times are
sortable typed spreadsheet values with Manila display formats. Student names and other
text are stored as strings, including strings beginning with `=`; executable formula or
hyperlink objects are not written. Contact numbers, QR tokens and account credentials
are absent from attendance reports. Headers, frozen rows, widths, wrapping and physical
page setup are supplied. Workbook totals are a generated snapshot, not a live workbook.

Prepare PDF report creates an escaped, sandboxed A4 landscape preview. **Print / Save
PDF** opens the browser print workflow: select its PDF destination to save a file.
This is browser printing, not a direct PDF-download service. Repeated table headers,
break-safe rows and system Unicode fonts preserve names across pages. Paper, margins,
background printing, headers/footers and page numbers depend on browser settings.
No external report generator, remote font, public share URL or paid PDF service is used.

Student roster Excel includes active/archived status and current classification. Contact
numbers are excluded by default and included only after an explicit checkbox. Roster
uses the same 50-row page/revision checks and a 5,000-row cap. Its Status column means
it is an export, not the five-column import template; use the downloaded import template
for new registrations. QR tokens and account data are never exported.

Every authorized Excel/PDF export appends a private immutable audit event and replay
receipt with actor, revision, kind, date range and contact-inclusion flag. Audit records
show authorization, not proof that a browser successfully saved or printed a file.
Data already lawfully downloaded cannot be remotely recalled. Keep exported student
and membership information only in approved restricted storage and share it only with
authorized serving ones; this application does not encrypt downloaded files or enforce
the receiving computer's retention policy.

## Verification and remaining acceptance

Run the standard strict TypeScript, lint, unit, web/Functions build and Firebase emulator
checks. The Firebase suite starts/stops its own demo services and must not overlap the
exploration suite. With separately running emulators and Vite on port 8088, run:

```powershell
npm.cmd run test:browser --workspace=@campuslife/web -- --grep 'leader previews|leader generates|Serving One does not receive'
```

The browser report scenario uses the synthetic student created by the import scenario;
run these scenarios together in their configured single-worker order. Tests create
synthetic student and reviewed attendance records. Saved XLSX artifacts are reopened
and totals, types and privacy checked; independent workbook rendering and actual PDF
page rendering are QA evidence. They do not establish native Microsoft Excel behavior,
physical printing, phone sharing, production cost/security or native-device convergence.
Native file picking/export adapters are not added in this web-focused milestone.
Broader manual attendance add/time-correction/void/restore remains pending product work.
Phase 14 is the next roadmap milestone for security, integration and performance work.

Excel download handoff: choose Prepare attendance Excel or Prepare student roster,
then click Download prepared Excel after online authorization completes. The prepared
file stays only in browser memory and its object URL is revoked when replaced or the
screen closes. This direct user click avoids browser blocking of delayed automatic
downloads after network calls. The link also checks current bounded client access;
the server authorization/revision check and audit occur during preparation. Already
received browser data cannot be remotely recalled.

Index rationale: [Firebase index ordering documentation](https://firebase.google.com/docs/firestore/query-data/index-overview) specifies automatic single-field indexes and the final document-name ordering. No redundant date/name composite is required for this query. Existing Phase 12 composites remain.

## Phase 13 browser and file boundaries

Excel/PDF report data is prepared under fresh online authorization and a coherent
campus revision. Excel uses an explicit prepared-file download link so browser
user-activation policies do not block longer network-backed exports. PDF print
permission survives the session refresh it triggers; the iframe listener is stable
for the prepared document and revoked when that document unmounts/changes.
Prepared Blob URLs are memory-only and revoked on replacement/unmount. No claim of
remote revocation of downloaded data, file encryption or native-device export is made.
The browser print callback is stubbed in automation after its server authorization;
actual generated PDF pages are separately rendered and inspected.

Phase 14 separates report-print.ts and report-document.ts so PDF preparation
loads independently of ExcelJS. files.ts retains Excel behavior and reexports
the report renderer/type for compatibility. The Excel bundle warning remains.
