# Display terminology

Central source: packages/shared/src/constants/terminology.ts. Phase 3 now includes
typed role/classification labels, summary terms and explicit-preference greetings.
Shared types, validation and rules are documented in SHARED_DOMAIN.md.

Volunteer → Serving One; Volunteers → Serving Ones; Campus Leader → Campus Serving
One; Super Admin → System Administrator; Church Member Student → Student Saint;
Non-member Student → Gospel Friend; First-time Attendee → New One; Returning
Attendee → Returning One; Total Attendance → Total Gathered; Meeting → Campus
Meeting; Attendance History → Meeting Records; Student Management → Campus Students;
Register Student → Add a Student; Create Meeting → Start a Campus Meeting;
End Meeting → Close Meeting Attendance; User Management → Serving Ones;
Reports → Meeting Reports; Follow-up → Shepherding; QR Sticker → QR Sticker.

Use neutral “Grace to you!” unless preferred address is explicitly known. Do not
infer gender. Student classification and attendance classification are independent.

Phase 5 adds centralized mobile navigation, status, appearance and empty-state copy
in packages/shared/src/constants/mobile-copy.ts. UI components reuse these labels
and the existing Student Saint/Gospel Friend and New/Returning terminology. Unknown
counts do not imply zero attendance, and preparation/network state is not invented.
