import { z } from 'zod';
import { actorIdSchema,attendanceSchema,instantSchema,meetingSchema,reasonSchema,studentClassificationSchema,uuidSchema } from '../validation/schemas';
import { scanStudentSchema } from './scanner';
export const observationEnvelopeSchema=z.strictObject({schemaVersion:z.literal(1),operationId:uuidSchema,actorUid:actorIdSchema,
  attendance:attendanceSchema,meetingSnapshot:meetingSchema,provisionalMeeting:z.boolean(),studentSnapshot:scanStudentSchema,
  registrationOperationId:uuidSchema.nullable(),authorizationIssuedAt:z.number().int().nonnegative(),clockTrusted:z.literal(false),classificationProvisional:z.literal(true),
}).refine(e=>e.attendance.studentId===e.studentSnapshot.id&&e.attendance.campusId===e.studentSnapshot.campusId&&e.attendance.meetingId===e.meetingSnapshot.id&&e.attendance.campusId===e.meetingSnapshot.campusId&&e.attendance.meetingDate===e.meetingSnapshot.meetingDate&&e.attendance.receivedAt===null&&e.attendance.voidedAt===null,'Observation scope mismatch');
export type ObservationEnvelope=z.infer<typeof observationEnvelopeSchema>;
export const uploadObservationSchema=z.strictObject({envelope:observationEnvelopeSchema,canonicalMeetingId:uuidSchema});
export const observationStatusSchema=z.enum(['review','accepted','rejected']);
export const observationReceiptSchema=z.strictObject({operationId:uuidSchema,recordId:uuidSchema,canonicalMeetingId:uuidSchema,status:observationStatusSchema,version:z.number().int().positive(),reason:z.string().max(1000)});
export type ObservationReceipt=z.infer<typeof observationReceiptSchema>;
export const reviewObservationSchema=z.discriminatedUnion('decision',[
  z.strictObject({decision:z.literal('accept'),operationId:uuidSchema,campusId:uuidSchema,observationId:uuidSchema,expectedVersion:z.number().int().positive(),timeIn:instantSchema,classification:studentClassificationSchema,reason:reasonSchema}),
  z.strictObject({decision:z.literal('reject'),operationId:uuidSchema,campusId:uuidSchema,observationId:uuidSchema,expectedVersion:z.number().int().positive(),reason:reasonSchema}),
]);
export const canonicalAttendanceSchema=z.strictObject({...attendanceSchema.shape,version:z.number().int().positive(),winningObservationId:uuidSchema});
export type CanonicalAttendance=z.infer<typeof canonicalAttendanceSchema>;
export const historyStateSchema=z.strictObject({studentId:uuidSchema,version:z.number().int().nonnegative(),pending:z.boolean(),firstMeetingId:uuidSchema.nullable()});
export const syncItemSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('student'),value:scanStudentSchema}),z.strictObject({kind:z.literal('meeting'),value:meetingSchema}),
  z.strictObject({kind:z.literal('attendance'),value:canonicalAttendanceSchema}),z.strictObject({kind:z.literal('history'),value:historyStateSchema}),
  z.strictObject({kind:z.literal('observation'),value:observationReceiptSchema}),z.strictObject({kind:z.literal('noop')}),
]);
export type SyncItem=z.infer<typeof syncItemSchema>;
export const pullQuerySchema=z.strictObject({campusId:uuidSchema,after:z.number().int().nonnegative()});
export const pullPageSchema=z.strictObject({items:z.array(syncItemSchema).max(50),through:z.number().int().nonnegative(),hasMore:z.boolean(),historyPending:z.boolean(),resetRequired:z.boolean()});
export const bootstrapKindSchema=z.enum(['students','meetings','canonical_attendance','history_metadata','sync_observations']);
export const bootstrapQuerySchema=z.strictObject({campusId:uuidSchema,kind:bootstrapKindSchema,after:z.string().max(100).regex(/^[A-Za-z0-9_-]+$/u).optional(),base:z.number().int().nonnegative().optional()});
export const bootstrapPageSchema=z.strictObject({items:z.array(syncItemSchema).max(50),next:z.string().max(100).nullable(),base:z.number().int().nonnegative(),historyPending:z.boolean()});
export const reviewListQuerySchema=z.strictObject({campusId:uuidSchema,after:uuidSchema.optional()});
export const reviewRowSchema=z.strictObject({id:uuidSchema,version:z.number().int().positive(),studentName:z.string().max(200),studentId:uuidSchema,meetingId:uuidSchema,meetingDate:z.string(),observedAt:instantSchema,classification:studentClassificationSchema,reason:z.string().max(1000)});
export const reviewPageSchema=z.strictObject({rows:z.array(reviewRowSchema).max(25),next:uuidSchema.nullable()});
export const syncCopy={title:'Synchronization',intro:'Foreground synchronization preserves original observations. Untrusted Time In needs administrator review before confirmation.',
  run:'Synchronize now',retry:'Retry blocked operations',reset:'Rebuild downloaded cache',native:'Device outbox synchronization requires the native app. Online time review is available here.',
  idle:'Ready for foreground synchronization',working:'Synchronizing',offline:'Retry scheduled; pending records are retained.',done:'Synchronization cycle finished',
  error:'Synchronization could not complete. Check access and connectivity. Original records are retained.',blocked:'Some dependencies or conflicts require attention in Students or Campus Meetings.',
  uploaded:'Uploaded observations awaiting time review',confirmed:'Confirmed observations',rejected:'Rejected observations retained for review',pending:'Not uploaded yet',
  review:'Load pending time reviews',more:'Next review page',approve:'Approve Time In',reject:'Reject observation',reason:'Reason for decision',time:'Approved Time In (UTC ISO, milliseconds)',
  saved:'Review decision saved. Synchronize to refresh canonical history.',policy:'Approve a verified time within the meeting Manila date. Closed meetings allow reviewed captures; cancelled meetings do not.',
  classification:'Classification at capture',choose:'Review this observation',cancel:'Cancel',last:'Last completed download',issues:'Blocked operations',
  retryNotice:'Retry an interrupted decision with the same button. Cancel does not undo a saved decision.',
  issueLabels:{registration_duplicate:'Review a matching student in Campus Students.',registration_conflict:'Student upload requires review or retry.',meeting_conflict:'Review the canonical setup in Campus Meetings.',waiting_dependency:'Complete student registration or resolve the Campus Meeting setup first.',upload_requires_attention:'Attendance upload requires dependency or access review.',rebuild_required:'Download history requires an explicit cache rebuild. Pending observations will be retained.'},
} as const;
