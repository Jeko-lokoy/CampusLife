import { z } from 'zod';
import { actorIdSchema,campusSchema,instantSchema,meetingSchema,meetingStatusSchema,reasonSchema,roleSchema,studentClassificationSchema,uuidSchema } from '../validation/schemas';
import { canonicalAttendanceSchema } from './synchronization';
export const directoryRowSchema=z.strictObject({uid:actorIdSchema,displayName:z.string().max(200),role:roleSchema,active:z.boolean(),authorizationVersion:z.number().int().positive(),status:z.enum(['ready','pending'])});
export const directoryQuerySchema=z.strictObject({campusId:uuidSchema.optional(),after:actorIdSchema.optional()});
export const directoryPageSchema=z.strictObject({rows:z.array(directoryRowSchema).max(25),next:actorIdSchema.nullable()});
export const accountDetailsSchema=z.strictObject({...directoryRowSchema.shape,campusIds:z.array(uuidSchema).max(100),pendingOperationId:uuidSchema.nullable()});
const accountFields={operationId:uuidSchema,displayName:z.string().trim().min(1).max(200),role:roleSchema,active:z.boolean(),campusIds:z.array(uuidSchema).max(100).refine(ids=>new Set(ids).size===ids.length),reason:reasonSchema};
export const accountCommandSchema=z.discriminatedUnion('action',[
  z.strictObject({...accountFields,action:z.literal('create'),email:z.email().max(254),password:z.string().min(12).max(128)}),
  z.strictObject({...accountFields,action:z.literal('update'),uid:actorIdSchema,expectedVersion:z.number().int().positive()}),
]);
export const resumeAccountSchema=z.strictObject({operationId:uuidSchema,password:z.string().min(12).max(128).optional()});
export const campusListQuerySchema=z.strictObject({after:uuidSchema.optional()});
export const campusPageSchema=z.strictObject({rows:z.array(campusSchema).max(50),next:uuidSchema.nullable()});
export const editCampusSchema=z.strictObject({operationId:uuidSchema,campusId:uuidSchema,expectedVersion:z.number().int().positive(),name:campusSchema.shape.name,active:z.boolean(),reason:reasonSchema});
export const recordQuerySchema=z.strictObject({campusId:uuidSchema,meetingId:uuidSchema,classification:studentClassificationSchema.optional(),attendanceClass:z.enum(['first_time','returning']).optional(),prefix:z.string().trim().max(200).default(''),grade:z.string().trim().max(80).default(''),direction:z.enum(['asc','desc']).default('asc'),after:z.strictObject({time:instantSchema,id:z.string().min(1).max(100)}).optional()});
export const recordRowSchema=z.strictObject({record:canonicalAttendanceSchema,studentName:z.string().max(200),grade:z.string().max(80),attendanceClass:z.enum(['first_time','returning']).nullable()});
export const recordPageSchema=z.strictObject({rows:z.array(recordRowSchema).max(50),next:z.strictObject({time:instantSchema,id:z.string().max(100)}).nullable(),historyPending:z.boolean(),meetingStatus:meetingStatusSchema,scanned:z.number().int().min(0).max(50)});
export const meetingStatsSchema=z.strictObject({total:z.number().int().nonnegative(),studentSaints:z.number().int().nonnegative(),gospelFriends:z.number().int().nonnegative(),newOnes:z.number().int().nonnegative().nullable(),returningOnes:z.number().int().nonnegative().nullable(),historyPending:z.boolean(),cancelled:z.boolean()});
export const overviewSchema=z.strictObject({meetings:z.array(z.strictObject({meeting:meetingSchema,stats:meetingStatsSchema})).max(5),awaitingReview:z.number().int().nonnegative()});
export const auditQuerySchema=z.strictObject({campusId:uuidSchema.optional(),before:z.strictObject({at:instantSchema,id:z.string().max(128).regex(/^[A-Za-z0-9_-]+$/u)}).optional()});
export const auditRowSchema=z.strictObject({id:z.string().max(128),action:z.string(),actorUid:z.string(),entityId:z.string(),reason:z.string(),at:instantSchema,details:z.string()});
export const auditPageSchema=z.strictObject({rows:z.array(auditRowSchema).max(25),next:z.strictObject({at:instantSchema,id:z.string()}).nullable()});
export const deviceQuerySchema=z.strictObject({uid:actorIdSchema,after:uuidSchema.optional()});
export const devicePageSchema=z.strictObject({rows:z.array(z.strictObject({id:uuidSchema,revoked:z.boolean(),expiresAt:instantSchema})).max(25),next:uuidSchema.nullable()});
export const revokeDeviceSchema=z.strictObject({operationId:uuidSchema,deviceId:uuidSchema,reason:reasonSchema});
export const webCopy={imports:'Excel Import',reports:'Meeting Reports',overview:'Overview',students:'Campus Students',meetings:'Campus Meetings',records:'Meeting Records',stickers:'QR Stickers',campuses:'Campuses',serving:'Serving Ones',review:'Time Review',audit:'Audit Logs',settings:'Settings',
  intro:'An online workspace for serving and gathering.',demo:'Development · synthetic data only',load:'Load records',next:'Next page',previous:'Previous page',empty:'No records found.',error:'The request could not complete. Check access, fields and connectivity; reload after a version conflict.',saved:'Changes saved.',
  reason:'Reason',cancel:'Cancel',save:'Save changes',create:'Create',name:'Name',grade:'Grade or year',currentGrade:'Current grade or year',classification:'Student classification',all:'All',active:'Active',archived:'Archived',search:'Name begins with',sort:'Name order',asc:'A–Z',desc:'Z–A',selected:'Selected students',selectPage:'Select this page',clear:'Clear selection',
  addStudent:'Add a Student',edit:'Edit details',archive:'Archive student',changeClass:'Change classification',history:'Classification history',duplicate:'A matching name exists. Review it before creating a separate student.',separate:'Create a separate student',
  title:'Meeting title',date:'Manila meeting date',start:'Start a Campus Meeting',close:'Close Meeting Attendance',reopen:'Reopen Campus Meeting',cancelMeeting:'Cancel Campus Meeting',editTitle:'Edit meeting title',from:'From date',to:'Through date',
  loadMeetings:'Load Campus Meetings',chooseMeeting:'Campus Meeting',total:'Total Gathered',pending:'History recalculation pending',pageBreakdown:'Breakdown of shown records',pageNote:'Filters scan at most 50 source records per request. Continue to the next page even when a filtered page is empty.',
  print:'Prepare selected stickers',replace:'Replace QR token',size:'Sticker size',preview:'QR sticker print preview',defaultSize:'25 × 30 mm',alternative:'30 × 35 mm',
  createCampus:'Create campus',code:'Campus code',editCampus:'Edit campus',accountCreate:'Create serving-one account',accountManage:'Manage account',accountResume:'Complete pending setup',displayName:'Display name',email:'Email',password:'Initial password (12+ characters)',role:'Role',enabled:'Account active',assignments:'Assigned campuses',accountNote:'Students have no accounts. Account setup uses server-issued claims. Give credentials directly through your approved local process; this app sends no email.',
  resumePassword:'Initial password, only if credentials were not created',devices:'Devices',revoke:'Revoke device',auditLoad:'Load audit events',administration:'Administration events',campusAudit:'Selected campus events',details:'Event details',
  theme:'Appearance',system:'System',light:'Light',dark:'Dark',later:'Excel import and Meeting Reports are available to authorized Serving Ones and Administrators. Mobile remains the offline attendance tool.',offline:'Web administration requires an online verified session. Offline attendance runs in the native app.',retry:'Retry an interrupted action unchanged. Cancel does not undo a saved server change.',
} as const;
