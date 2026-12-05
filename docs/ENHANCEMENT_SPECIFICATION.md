# CAMPUSLIFE — COMPLETE UI/UX, SERVING ONES AND ATTENDANCE MANAGEMENT ENHANCEMENT

Act as a senior React Native software engineer, UI/UX designer, Firebase developer, database architect, and mobile application quality assurance engineer.

Inspect and directly improve the existing CampusLife repository according to this consolidated specification.

This specification supersedes previous conflicting CampusLife requirements.

## 1. PROJECT CONTEXT

Application: CampusLife Attendance System

Purpose: Digital attendance management for weekly Campus Meetings.

Initial campuses:
- Katipunan National High School (KNHS)
- Sinonoc National High School (SNHS)

Expected attendance:
- KNHS: approximately 30 or more attendees
- SNHS: approximately 120 or more attendees

Campus Meetings are regularly conducted once a week per campus and typically last approximately 20 minutes.

Technology:
- React Native
- Expo
- TypeScript
- Firebase
- Existing navigation and project architecture
- Android and iOS
- Expo Go compatibility where supported

Students do not require individual application accounts.

Use the terminology Campus Meeting, Serving Ones, Brothers, Sisters, Student saints, and Gospel friends consistently.

## 2. REPOSITORY AUDIT

Before implementing changes:

- Inspect all applicable repository instructions.
- Examine the existing project structure, package.json, Expo SDK, dependencies, routes, screens, services, hooks, state management, database architecture and security rules.
- Inspect current authentication, permissions, attendance workflows, QR code implementation, offline storage, synchronization, student management and reporting.
- Identify existing features, missing functionality and conflicting requirements.
- Determine which changes require frontend implementation, backend changes or database migration.
- Preserve existing working functionality and historical data.
- Do not rebuild the entire project or introduce unnecessary architectural changes.
- Implement incrementally and validate each phase.

Do not overwrite unrelated user changes.

## 3. GLOBAL UI/UX DESIGN SYSTEM

Use the attached CampusLife green-themed reference image as visual inspiration, updated to the approved Emerald Green and Royal Blue combination.

Design style:
- Modern minimalist mobile SaaS
- Balanced information density
- Premium rounded cards
- Subtle shadows
- Consistent outlined icons
- Clean typography
- Accessible contrast
- Responsive layouts
- Smooth animations and transitions

Light theme:
- Primary Emerald: #059669
- Deep Emerald: #065F46
- Royal Blue: #2563EB
- Soft Mint: #D1FAE5
- Soft Blue: #DBEAFE
- Background: #F8FAFC
- Surface: #FFFFFF
- Primary Text: #0F172A
- Secondary Text: #64748B
- Border: #E2E8F0
- Warning: #F59E0B
- Error: #EF4444

Dark theme:
- Background: #0F172A
- Surface: #1E293B
- Elevated Surface: #273449
- Emerald Accent: #34D399
- Blue Accent: #60A5FA
- Primary Text: #F8FAFC
- Secondary Text: #94A3B8
- Border: #334155

Ensure sufficient text contrast. Adjust individual foreground and background combinations when necessary.

Support:
- Light mode
- Dark mode
- System appearance

Use centralized design tokens for colors, typography, spacing, radius and shadows.

Prefer Inter, Plus Jakarta Sans, or the existing suitable font.

Use approximately 16–20 dp screen padding, 16–20 dp card radius and 12–16 dp button radius.

Ensure accessible touch targets and safe-area handling.

## 4. NAVIGATION

Retain five primary navigation tabs:
1. Home
2. Students
3. Scan
4. Meetings
5. Settings

Use a prominent elevated circular Emerald Green Scan button at the center.

Include smooth active-tab animations, consistent icon sizes, accessible labels and clear active states.

Do not add separate Reports, Devices or Administration bottom-navigation tabs.

Provide role-based content and actions while maintaining consistent navigation.

## 5. USER ROLES AND AUTHORIZATION

CampusLife has exactly two permanent account roles:

- Administrator
- Serving One

Do not introduce a permanent Campus Coordinator role.

Administrator permissions:
- Manage campuses.
- Manage user accounts and account status.
- Assign serving ones to campuses.
- Access authorized system-wide records.
- Register, import and edit students.
- Generate and print QR codes.
- Create, duplicate, start and end meetings.
- Record and correct attendance.
- View reports and activity logs.
- Manage meeting leadership.
- Monitor available synchronization information.

Serving One permissions:
- Access assigned campuses only.
- Register students within assigned campuses.
- Import and edit student records within authorized permissions.
- Generate, save, share and print student QR codes.
- Create and duplicate meetings within assigned campuses.
- Join prepared or active meetings.
- Record QR and manual attendance.
- View authorized attendance data and reports.
- Manage their own device synchronization.
- View their own activity.
- Manage personal application preferences.
- Perform additional meeting management actions when designated as Meeting Lead.

Do not allow ordinary serving ones to manage other users, assign campus access, or change system-wide security settings.

Enforce permissions using appropriate Firebase security rules or trusted backend operations.

Hiding a UI control is not sufficient authorization.

## 6. MULTI-CAMPUS ACCESS

Each serving one has one account.

Allow the Administrator to assign:
- Katipunan NHS only
- Sinonoc NHS only
- Both campuses

Represent assigned campuses using a structure compatible with the existing database.

If the serving one has one assigned campus, select it automatically.

If assigned to multiple campuses, restore the last authorized campus and provide a campus selector.

Revalidate permissions when campus assignments change.

Scope student records, meetings, reports and offline data to authorized campuses.

Students may record attendance only within their registered campus.

## 7. MEETING LEAD RESPONSIBILITY

Implement Meeting Lead as a meeting-specific responsibility, not an account role.

The authorized Administrator or Serving One who creates a meeting becomes its default Meeting Lead.

Meeting Lead permissions for that specific meeting:
- Prepare the meeting.
- Open attendance before the scheduled start.
- Monitor participating users and devices.
- Review live attendance.
- Correct attendance with an audit trail.
- Close attendance and end the meeting.
- Review synchronization status.

Allow administrators to take over or transfer meeting leadership to an authorized user.

Prevent unauthorized users from changing leadership or closing another user's meeting.

Use explicit authorization checks for every consequential action.

Do not require a permanent Coordinator account.

## 8. STUDENT RECORDS AND CLASSIFICATION

Student fields:
- Stable unique student ID
- Full name
- Campus
- Year level
- Contact number
- Brother/Sister classification
- Student saint/Gospel friend classification
- Permanent QR identifier

The Brother/Sister field is independent of the Student saint/Gospel friend field.

Allow the following classifications:
- Brother
- Sister

And:
- Student saint
- Gospel friend

Require appropriate classifications for new student registrations.

For existing records lacking Brother/Sister information, support an unspecified migration value until authorized users update those records.

Do not infer Brother/Sister classification from names.

Preserve existing student IDs and permanent QR codes during migration.

Do not expose personal or church-related classification information in the QR payload.

## 9. TIME-IN ONLY ATTENDANCE

CampusLife uses Time-In Only attendance.

Remove Time-Out selectors, statistics, incomplete Time-Out warnings and reports from the new workflow.

Preserve historical Time-Out information without destructive deletion.

Business rules:
- One unique canonical attendance record per student and meeting.
- A valid scan records attendance automatically.
- Students may attend their registered campus only.
- Attendance must belong to an authorized meeting with an open attendance window.
- Duplicate scans must not increase attendance totals.
- Manual attendance must follow equivalent eligibility and duplicate validation.
- Attendance corrections require authorization and audit logging.

Use:
- Present
- Not Yet Present for ongoing meetings
- Absent or Non-attendee only after meeting completion and confirmed eligibility

Never calculate attendance totals from raw scan-event counts.

## 10. SHARED MEETINGS AND MULTIPLE SCANNING DEVICES

Each Campus Meeting is one shared attendance session.

Do not create separate meetings for Brothers and Sisters.

Do not implement named scanning stations, Brother/Sister station restrictions, station assignment screens or station-specific reports.

Instead, track participating users and scanning devices.

Allow multiple serving ones and multiple devices to join the same meeting.

Each device may record attendance for any eligible student in that campus, regardless of Brother/Sister classification.

Determine classification from the student's registered information.

Track:
- Stable device identifier
- User identifier
- Meeting identifier
- Join timestamp
- Device readiness
- Last connection or heartbeat timestamp
- Last successful synchronization
- Reported pending record count
- Completed scanning status
- Attendance recording activity

Use privacy-preserving application installation identifiers rather than unnecessary hardware identifiers.

Allow additional authorized devices to join when attendance is open.

Do not impose a hardcoded limit of two scanning devices.

## 11. MEETING PREPARATION

Any authorized serving one may manually create a meeting within an assigned campus.

Meeting creation fields:
- Meeting name
- Campus
- Scheduled date
- Scheduled start time
- Scheduled end time or duration
- Optional description

The creator becomes the default Meeting Lead.

Support duplicate previous meeting:
- Copy meeting configuration.
- Suggest the next weekly date.
- Allow review and editing before saving.
- Generate a new meeting ID.
- Never copy attendance records, previous participants, previous status, old audit events or synchronization metadata.

Warn users when another regular meeting exists for the same campus and week.

Prevent accidental concurrent duplicate creation using appropriate safeguards.

Do not automatically generate weekly meetings.

Other authorized serving ones can join an upcoming meeting before attendance opens.

Do not require a join code when authentication and campus authorization are sufficient.

## 12. DEVICE READINESS AND OFFLINE PREPARATION

Implement a preparation workflow for each participating device.

Verify:
- Authenticated user and campus authorization.
- Meeting data available.
- Relevant student QR lookup data cached.
- Camera permission available.
- Persistent local attendance storage operational.
- Existing pending records reviewed.
- Sound and vibration preferences available.

Automatically verify technical readiness where possible.

Display preparation progress and clear recovery instructions.

Prepare and cache only data necessary for authorized attendance operations.

Ensure cached information is appropriately protected and scoped to the current account and campus.

Handle stale cache, changed campus permissions and unavailable meeting data safely.

Before disconnecting, devices should obtain the authorized meeting and attendance-opening state.

Do not allow offline devices to independently create conflicting meetings or assume attendance is authorized without an appropriate cached authorization mechanism.

## 13. EARLY ATTENDANCE OPENING

Separate scheduled meeting time from actual attendance recording time.

Maintain fields compatible with:
- scheduledStart
- scheduledEnd
- attendanceOpenedAt
- attendanceClosedAt

Allow the Meeting Lead or Administrator to open attendance earlier than the scheduled meeting start.

Example:
- Attendance opens: 3:45 PM
- Scheduled meeting: 4:00 PM to 4:20 PM

Do not change the original scheduled meeting time when attendance opens early.

Retain appropriate Upcoming, Active and Completed lifecycle states.

Provide clear labels showing whether attendance is open.

Prevent unauthorized attendance before opening or after closing.

A previously authorized offline scan that occurred within the valid attendance window may be reconciled after meeting completion.

Do not blindly trust device clocks or accept arbitrary backdated attendance. Implement reasonable timestamp validation and flag uncertain records for authorized review.

## 14. ROLE-BASED HOME PAGE

Administrator Home:
- CampusLife branded header
- Dynamic greeting and date
- Campus selector
- Registered students
- Present
- Not yet present
- Attendance rate
- Brother/Sister attendance breakdown
- Student saint/Gospel friend attendance breakdown
- Active meeting progress
- Available participating device summary
- Quick actions: Scan, Add Student, New Meeting
- Connectivity and synchronization status

Serving One Home:
- Dynamic greeting
- Assigned campus selector
- Current or upcoming meeting card
- Meeting Lead indicator when applicable
- This device's readiness and participation state
- My recorded attendance
- Consolidated unique attendance
- Pending local synchronization count
- Not yet present count when appropriate
- Primary action depending on meeting state:
  - Create Meeting
  - Join and Prepare
  - Start Scanning
  - Review and Sync
- Add Student and New Meeting quick actions when authorized

Use a simplified role-based layout.

Do not add weekly charts, recent activity feeds, a separate upcoming meeting preview section or a Reports shortcut to Home.

The meeting card itself may change according to the available meeting state.

When offline, label consolidated statistics as last synchronized values rather than verified live totals.

## 15. STUDENTS PAGE

Include:
- Registered student summary
- Student saint/Gospel friend counts
- Brother/Sister counts
- Search by student name
- Campus filter
- Year-level filter
- Brother/Sister filter
- Student saint/Gospel friend filter
- Alphabetical sorting
- Year-level sorting
- Student cards with initials and relevant information
- Permanent QR shortcut
- Floating Add Student button
- Excel import
- Duplicate registration warning
- Bulk QR code printing

Student cards display:
- Full name
- Campus
- Year level
- Brother/Sister
- Student saint/Gospel friend

Use compact labels and filter sheets to avoid overcrowding.

Update Excel import templates and validation to support both classifications.

Detect potential duplicate registrations without assuming identical names indicate the same person.

Do not add a new archive student feature.

## 16. STUDENT PROFILE

Include:
- Avatar or initials
- Complete authorized personal information
- Brother/Sister classification
- Student saint/Gospel friend classification
- Permanent QR code
- Save QR
- Share QR
- Print QR
- Edit student information
- Total meetings attended
- Detailed attendance history

Do not include individual attendance percentage or a new archive student action.

Printed QR labels must:
- Be suitable for school IDs.
- Contain only the student's name and QR code.
- Make the QR code visually larger than the name.
- Preserve adequate quiet zones and reliable scan quality.
- Support bulk printing.

Ordinary student information edits must not regenerate permanent QR identifiers.

## 17. SCAN PAGE

Include:
- Current campus and meeting
- Attendance-open status
- Current device information
- Time-In Attendance label
- Large camera preview
- Emerald scanning frame
- Animated scanning line
- Flashlight and camera switching when supported
- Continuous automatic scanning
- Success and error sound feedback
- Haptic feedback
- Last scanned student
- Brother/Sister and student classification in scan feedback
- My recorded attendance count
- Consolidated attendance count
- Pending local records
- Recent scanned students
- Manual attendance
- Online/offline status

Do not implement:
- Time-Out mode
- Time-In/Time-Out selector
- Station selection
- Dedicated full-screen scanner mode

Use non-blocking success and error feedback.

Resume scanning automatically after each valid scan.

Prevent repeated detection of a QR code from creating multiple attendance writes.

Handle:
- Invalid QR
- Duplicate attendance
- Wrong campus
- Unauthorized user
- Attendance not open
- Camera permission denied
- Offline recording
- Failed persistence or synchronization

Only indicate local recording success after durable local persistence.

Only indicate synchronized success after backend confirmation.

## 18. MEETINGS PAGE AND DETAILS

Include:
- Create New Meeting
- All, Active, Upcoming and Past filters
- Meeting cards with campus, schedule and status
- Live attendance progress
- Meeting Lead information
- Join and prepare workflow
- Open attendance
- End meeting
- Meeting details and attendee list
- Authorized attendance correction
- Duplicate meeting
- Excel and PDF export

Do not add:
- Meeting summary counters
- Calendar view
- Additional meeting search or date filters
- Time-Out statistics
- Incomplete Time-Out warnings
- Scanning station management

Meeting Details should include:
- Scheduled meeting time
- Actual attendance opening and closing times
- Total registered and eligible students
- Present and not yet present counts
- Attendance rate
- Brothers and Sisters breakdown
- Student saints and Gospel friends breakdown
- Participating devices
- Serving ones associated with devices
- Device readiness and last reported sync status
- Pending or unknown synchronization state
- Attendee list
- Activity logs
- Contextual meeting management actions

Use permission-aware controls.

## 19. MEETING COMPLETION AND REPORT FINALIZATION

The Meeting Lead or Administrator may close attendance and end the meeting even if devices remain offline.

Do not discard previously valid pending attendance.

Separate meeting completion from report finalization.

Use report states equivalent to:
- Live
- Provisional
- Pending device confirmation
- Finalized
- Revised

Track known participating devices and whether they have confirmed their queues are resolved.

An unreachable device's pending count may be unknown.

Do not claim all devices are synchronized merely because the backend has no currently visible pending records.

Reconcile valid delayed offline attendance.

Flag questionable or unauthorized late records for review.

Allow authorized corrections after completion with an audit trail and appropriate report revision metadata.

## 20. REPORTS AND ANALYTICS

Access reports through Settings and Meeting Details.

Include:
- Weekly attendance trends
- Monthly attendance summaries
- Campus attendance comparisons
- Brothers and Sisters breakdown
- Student saints and Gospel friends breakdown
- Cross-classification breakdown
- Individual student attendance reports
- Meeting-specific reports
- Average and highest attendance
- Date range filters
- Report preview
- Excel export
- PDF export

Support filters for:
- Campus
- Meeting
- Date range
- Brother/Sister
- Student saint/Gospel friend

Include operational device and serving one activity summaries where authorized.

Do not implement incomplete Time-Out reports.

Support non-attendee reporting only where historical eligibility can be determined reliably.

Calculate attendance rate using unique present students divided by eligible registered students.

Use meeting roster snapshots or equivalent historical eligibility data.

Handle unknown historical classifications explicitly.

Do not silently recalculate historical classifications or attendance percentages using unrelated current student information.

Clearly distinguish provisional and finalized reports.

## 21. SETTINGS PAGE

Administrator Settings:
- Administrator profile
- Campus management
- Serving Ones management
- Campus assignment management
- User permissions
- Appearance
- Scanner preferences
- Notification preferences
- Excel import
- Reports and Analytics
- Sync Management
- Activity and audit logs
- Help and user guide
- About CampusLife
- Sign out

Serving One Settings:
- Personal profile
- Assigned campuses
- Appearance
- Scanner sound and vibration
- Notification preferences
- Authorized student import
- Authorized reports
- Own device synchronization
- Own activity logs
- Help and user guide
- About CampusLife
- Sign out

Only display functional settings.

Persist personal preferences using the existing application architecture.

Do not show unauthorized administrative controls.

## 22. OFFLINE SYNCHRONIZATION

Preserve and improve multiple-device offline scanning.

Requirements:
- Durable local attendance queue.
- Queue persistence across application restarts.
- Automatic synchronization when appropriate and connected.
- Manual Sync Now action.
- Retry failed records.
- Pending record details.
- Synced, pending and failed counts.
- Last successful synchronization.
- Synchronization history.
- Device activity.
- Duplicate record resolution.

Use a stable canonical attendance identity based on meeting ID and student ID.

Use atomic or idempotent backend operations appropriate for the existing Firebase database technology.

If multiple devices scan the same student offline:
- Reconcile to one canonical attendance record.
- Preserve relevant scan events and audit information.
- Resolve redundant pending operations.
- Prevent duplicate counts.
- Apply deterministic conflict and timestamp policies.

Scope queues to the correct user, device, campus and meeting.

Protect pending data against unauthorized access.

Do not silently discard pending attendance during logout, network interruption or application restart.

Do not present stale device metadata as live information.

## 23. SERVING ONE ACTIVITY LOGS

Track significant actions, including:
- Student registration and editing
- Excel imports
- Meeting creation and duplication
- Joining meetings
- Opening attendance
- QR attendance recording
- Manual attendance recording
- Duplicate resolution
- Attendance correction
- Synchronization
- Meeting closure
- Leadership transfer

Record applicable:
- User ID
- Device ID
- Campus ID
- Meeting ID
- Affected record ID
- Action
- Timestamp
- Result
- Correction reason where required

Restrict access appropriately.

Do not unnecessarily expose personal information in audit logs.

Audit events should not be editable or deletable by ordinary serving ones.

## 24. MODERN ANIMATIONS AND TRANSITIONS

Implement:
- Smooth slide and fade screen transitions
- Animated bottom navigation indicators
- Elevated scanner button feedback
- Subtle card entrance animations
- Animated progress bars
- Count-up statistics when appropriate
- Animated QR scanning line
- Non-blocking scan feedback
- Bottom-sheet transitions
- Skeleton loading states
- Theme transition refinements

Recommended durations:
- Button feedback: approximately 100–150 ms
- Page transitions: approximately 200–300 ms
- Progress animations: approximately 300–600 ms

Use compatible existing libraries.

Inspect the Expo SDK before installing additional animation, camera, haptic or gradient dependencies.

Respect reduced-motion preferences.

Do not allow animations to interfere with continuous scanning performance.

## 25. REUSABLE COMPONENTS

Create or refine appropriate reusable components, such as:
- AppHeader
- AnimatedTabBar
- CampusSelector
- WelcomeBanner
- StatCard
- AttendanceBreakdown
- ActiveMeetingCard
- ServingOneMeetingCard
- StudentCard
- StudentAvatar
- ClassificationChip
- SearchBar
- FilterSheet
- QRCodeCard
- QRScannerFrame
- ScanFeedbackCard
- DeviceReadinessCard
- DeviceStatusCard
- MeetingCard
- MeetingLeadBadge
- SyncStatusIndicator
- ReportStatusIndicator
- AttendanceProgressBar
- SettingsSection
- ActivityLogItem
- LoadingSkeleton
- EmptyState
- ErrorState
- ConfirmationDialog

Follow existing architecture and avoid unnecessary abstraction.

## 26. BACKEND AND MIGRATION REQUIREMENTS

Audit the current data model before proposing changes.

Evaluate whether modifications are required for:
- Two account roles
- Multi-campus access
- Brother/Sister student classification
- Meeting Lead assignment
- Attendance opening and closing timestamps
- Meeting participation
- Device metadata
- Historical roster eligibility
- Historical classifications
- Unique attendance identity
- Offline conflict handling
- Report finalization
- Serving one activity logs

Preserve existing IDs, permanent QR identifiers, accounts, relationships and historical attendance.

Do not destructively remove legacy Time-Out fields.

Migrate missing Brother/Sister fields safely.

Do not infer student classifications from names.

Protect student personal information, including contact numbers and church-related classification information.

Use backward-compatible changes where possible.

Document required database indexes, migrations, security rules and backend operations.

Do not deploy changed production security rules or perform destructive migrations without explicit approval.

Never weaken access controls.

## 27. IMPLEMENTATION ORDER

Phase 1: Repository audit and dependency assessment.

Phase 2: Role permissions and multi-campus authorization.

Phase 3: Student classification migration and Time-In Only integrity.

Phase 4: Shared meeting lifecycle, Meeting Lead and device participation.

Phase 5: Offline preparation, persistent queues and duplicate resolution.

Phase 6: Global design system, role-based Home pages and navigation.

Phase 7: Students, Student Profile and QR printing.

Phase 8: Scanner, Meeting Preparation and Meeting Details.

Phase 9: Reports, synchronization center, activity logs and Settings.

Phase 10: Modern animations, responsiveness, accessibility, testing and documentation.

Make incremental changes and verify functionality at each phase.

## 28. QUALITY ASSURANCE

Run available TypeScript checks, linting and automated tests.

Use isolated test data or a Firebase emulator where practical.

Test:
- Administrator and Serving One access.
- Single-campus and multi-campus accounts.
- Unauthorized campus access rejection.
- Serving One student registration.
- Brother/Sister classification and Excel import.
- Permanent QR stability.
- Meeting creation and duplication.
- Concurrent meeting creation safeguards.
- Meeting Lead authorization.
- Early attendance opening.
- Multiple users joining the same meeting.
- Multiple devices recording attendance.
- Wrong-campus rejection.
- Repeated QR detection.
- Online duplicate prevention.
- Two offline devices scanning the same student.
- Offline persistence across application restart.
- Synchronization after meeting completion.
- Unknown and pending device states.
- Provisional and finalized reports.
- Attendance correction auditing.
- Brother/Sister and Student saint/Gospel friend reporting.
- Light, dark and system themes.
- Responsive layouts.
- Camera resource management.
- Excel and PDF exports.

Do not modify production attendance records during testing.

Do not claim physical-device or multi-device testing unless actually performed.

Provide a manual verification checklist for untested device-dependent features.

## 29. FINAL DELIVERABLES

Provide:
- Repository audit findings.
- Completed features.
- Created and modified files.
- Design system overview.
- Role and permission implementation.
- Backend changes.
- Database migration requirements.
- Security rules and index changes.
- Dependency changes.
- Automated test results.
- Manual verification checklist.
- Known limitations.
- Running instructions.

FINAL INSTRUCTIONS:

Implement the redesign and functional improvements directly in the existing repository.

Do not merely provide recommendations or code snippets.

Preserve working functionality unless explicitly superseded by this specification.

Use actual application data rather than hardcoded examples from UI references.

Do not implement named scanning stations.

Do not introduce a third permanent user role.

Do not reintroduce Time-Out attendance.

CampusLife must remain simple enough for serving ones to prepare and conduct weekly Campus Meetings, while supporting reliable simultaneous scanning across multiple mobile devices, flexible campus access, accurate attendance consolidation, modern user experience and secure student management.