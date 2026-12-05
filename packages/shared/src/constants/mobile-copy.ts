import { terminology as t } from './terminology';

const unavailable = 'Not available yet';
export const mobileCopy = {
  navigation: { index: 'Home', students: 'Students', scan: 'Scan', meetings: 'Meetings', more: 'More' },
  common: {
    back: 'Back', appearance: 'Appearance', openAppearance: 'Open appearance settings',
    about: 'About CampusLife', comingSoon: 'Coming soon', unavailable,
    setupNeeded: 'Setup needed', accountNeeded: 'Account setup needed',
    loading: 'Opening CampusLife', retry: 'Try again', goHome: 'Go to Home',
    errorTitle: 'A little interruption', errorBody: 'This screen could not be opened. Please try again.',
    notFoundTitle: 'Let’s find your way back.', notFoundBody: 'This page is not part of CampusLife. Your Home is a good place to begin.',
  },
  home: {
    introduction: 'Less time recording. More time together.',
    meetingsAction: 'View Campus Meetings', overview: 'Your gathering',
    noMeeting: 'No Campus Meeting selected', overviewHint: 'Gathered counts will appear here when a Campus Meeting is available.',
    readiness: 'Before you go offline', readinessHint: 'A little preparation helps everyone gather with peace of mind.',
    readinessStatus: 'Not prepared', connection: 'Internet connection', connectionValue: 'Not checked',
    lastSync: 'Last successful sync', lastSyncValue: 'Not yet synchronized',
    cachedStudents: 'Cached students', cachedStudentsValue: 'Not downloaded',
    preparedMeeting: 'Prepared Campus Meeting', preparedMeetingValue: 'No meeting prepared',
    pendingSync: 'Pending synchronization', pendingSyncValue: 'Not available',
    foundationNote: 'Use Students to manage records. Choose a meeting in Meetings, then prepare and scan QR stickers in Scan. Demo data only.',
  },
  students: {
    description: 'Every student has a place in the gathering.',
    emptyTitle: 'A place for every student',
    emptyBody: 'Search your assigned campus to find registered students.',
    availability: 'Sign in and select an assigned campus to add a student.',
    privacyTitle: 'Thoughtful care for student information',
    privacyBody: 'Student details and classifications belong only with authorized serving ones in their assigned campuses.',
  },
  scan: {
    title: 'Gather with a simple scan', description: 'A quick welcome. More time together.',
    emptyTitle: 'Prepare before scanning',
    emptyBody: 'Connect your serving-one account, download campus records, and open a Campus Meeting before recording attendance.',
    action: 'Open scanner', availability: 'Camera scanning is not available yet.',
    account: 'Serving-one account', campus: 'Campus records', meeting: 'Open Campus Meeting',
    notSetUp: 'Not set up', localTitle: 'Saved on this device first',
    localBody: 'Attendance will be recorded locally before synchronization, even when there is no internet.',
  },
  meetings: {
    title: 'Campus Meetings', description: 'A little time together, week by week.',
    emptyTitle: 'Make room to gather',
    emptyBody: 'Your campus gatherings will appear here. Prepare a Campus Meeting before heading to campus.',
    availability: 'Meeting creation is not available yet.', preparationTitle: 'A simple preparation',
    steps: ['Choose your assigned campus', 'Prepare your Campus Meeting', 'Download campus students'],
  },
  more: {
    title: 'A little more', description: 'Make CampusLife feel at home.', tools: 'Gathering tools',
    preferences: 'Your preferences', synchronization: 'Synchronization',
    recordsHint: 'Look back on your campus gatherings', stickersHint: 'A small QR sticker for each student',
    syncHint: 'Keep locally recorded attendance in step', aboutHint: t.tagline,
  },
  appearance: {
    title: 'Appearance', description: 'Choose a little light or a little shade.',
    group: 'Color theme', system: 'System', light: 'Light', dark: 'Dark',
    systemHint: 'Follow your device’s appearance', lightHint: 'Soft surfaces and forest green',
    darkHint: 'A quieter view in low light', sessionNote: 'Your choice applies while CampusLife is open. A fresh start follows your device again.',
    preview: 'A familiar welcome', previewBody: 'The same gathering. A view that feels right for you.',
  },
  about: {
    title: 'About CampusLife', purpose: 'Gathering together in life.',
    body: 'CampusLife supports the church campus work by making attendance simple, so serving ones can spend more time with the students during a Campus Meeting.',
    careTitle: 'Built around the gathering',
    careBody: 'Weekly Campus Meetings bring students together to sing hymns, fellowship, and listen to God’s Word.',
    affiliation: 'An independent campus-work tool. No official affiliation with Living Stream Ministry is claimed.',
    version: 'Version',
  },
} as const;

export const mobileWorkflowCopy={
  needAccount:'Sign in to prepare',needMeeting:'Choose a meeting',checkDevice:'Checking device records...',needStudents:'Prepare student records',meetingSelected:'Meeting selected',phoneSetup:'Continue setup in Scan',
  working:'Working...',loadingStudents:'Loading students...',loadingMeetings:'Loading meetings...',
  filters:'Filters',hideFilters:'Hide filters',manageStudent:'Manage student',hideActions:'Hide actions',
  meetingOptions:'Meeting options',openScanner:'Continue to Scan',chooseMeeting:'Choose a Campus Meeting',
  meetingReady:'Meeting selected. Continue to Scan to record attendance.',studentsLoaded:'student records loaded',
  stepMeeting:'1. Campus Meeting',stepStudents:'2. Student QR records',stepCamera:'3. Camera and scanning',
  scannerDetails:'How scanning works',hideDetails:'Hide guidance',cachedStudents:'Student QR records on this device',
  preparing:'Preparing student records...',initialLoadError:'Could not load records. Check your connection and tap refresh.',
} as const;
