import { importPreview,importStudent,reportPage,rosterPage,authorizeExport } from './import-reports';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { listCampuses,editCampus,listDirectory,meetingStats,listRecords,listAudit,listDevices,revokeDevice,overview } from './administration';
import { accountDetails,manageAccount,finishAccount } from './serving-ones';
import { onCall } from 'firebase-functions/v2/https';
import { assertEmulatorEnvironment, demoProjectId } from './environment';
import { createCampus, getCampusContext } from './campuses';
import { currentIdentity, sessionCommand } from './sessions';
import { classificationHistory, listStudents, studentCommand } from './students';
import { getQrBatch, replaceQr } from './qr';
import { meetingCommand, listMeetings, resolveMeeting } from './meetings';
import { scanStudentPage } from './scanner';
import { uploadObservation,reviewObservation,pullChanges,bootstrapPage,listTimeReviews } from './synchronization';
import { processHistoryJob } from './history-jobs';

// Deliberately refuse real cloud environments in this local-only milestone.
assertEmulatorEnvironment();
initializeApp({ projectId: demoProjectId });
const db = getFirestore();
const options = { region: 'us-central1', maxInstances: 1 } as const;
export const overviewCall=onCall(options,async request=>overview(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listCampusesCall=onCall(options,async request=>listCampuses(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const editCampusCall=onCall(options,async request=>editCampus(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listDirectoryCall=onCall(options,async request=>listDirectory(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const meetingStatsCall=onCall(options,async request=>meetingStats(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listRecordsCall=onCall(options,async request=>listRecords(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listAuditCall=onCall(options,async request=>listAudit(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listDevicesCall=onCall(options,async request=>listDevices(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const revokeDeviceCall=onCall(options,async request=>revokeDevice(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const accountDetailsCall=onCall(options,async request=>accountDetails(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const manageAccountCall=onCall({...options,timeoutSeconds:60},async request=>manageAccount(db,getAuth(),await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const finishAccountCall=onCall({...options,timeoutSeconds:60},async request=>finishAccount(db,getAuth(),await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const uploadObservationCall=onCall(options,async request=>uploadObservation(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const reviewObservationCall=onCall(options,async request=>reviewObservation(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const pullChangesCall=onCall(options,async request=>pullChanges(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const bootstrapPageCall=onCall(options,async request=>bootstrapPage(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const listTimeReviewsCall=onCall(options,async request=>listTimeReviews(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const processHistoryJobCall=onCall(options,async request=>processHistoryJob(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
export const scanStudentPageCall = onCall(options, async request => scanStudentPage(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const meetingCommandCall = onCall(options, async request => meetingCommand(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const listMeetingsCall = onCall(options, async request => listMeetings(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const resolveMeetingCall = onCall(options, async request => resolveMeeting(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const getQrBatchCall = onCall(options, async request => getQrBatch(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const replaceQrCall = onCall(options, async request => replaceQr(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const studentCommandCall = onCall(options, async request => studentCommand(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const listStudentsCall = onCall(options, async request => listStudents(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const classificationHistoryCall = onCall(options, async request => classificationHistory(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));

export const getAuthorizedCampus = onCall(options, async (request) => getCampusContext(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const createCampusCommand = onCall(options, async (request) => createCampus(db,
  await currentIdentity(request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined), request.data));
export const enrollSession = onCall(options, request => sessionCommand(db,
  request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined, 'enroll', request.data));
export const refreshSession = onCall(options, request => sessionCommand(db,
  request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined, 'refresh', request.data));
export const revokeSession = onCall(options, request => sessionCommand(db,
  request.auth ? { uid: request.auth.uid, claims: request.auth.token } : undefined, 'revoke', request.data));

export const importPreviewCall=onCall(options,async request=>importPreview(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));

export const importStudentCall=onCall(options,async request=>importStudent(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));

export const reportPageCall=onCall(options,async request=>reportPage(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));

export const rosterPageCall=onCall(options,async request=>rosterPage(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));

export const authorizeExportCall=onCall(options,async request=>authorizeExport(db,await currentIdentity(request.auth?{uid:request.auth.uid,claims:request.auth.token}:undefined),request.data));
