import { FieldPath,type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { scanPageQuerySchema,scanPageSchema,scanStudentSchema } from '@campuslife/shared';
import { authorize,type Principal } from './authorization';
export async function scanStudentPage(db:Firestore,principal:Principal|undefined,raw:unknown){
  const parsed=scanPageQuerySchema.safeParse(raw);if(!parsed.success)throw new HttpsError('invalid-argument','Invalid cache query');
  const input=parsed.data;
  return db.runTransaction(async tx=>{
    await authorize(db,tx,principal,'record_attendance',input.campusId);
    const base=`campuses/${input.campusId}`;
    if((await tx.get(db.doc(base))).data()?.active!==true)throw new HttpsError('permission-denied','Campus inactive');
    let query=db.collection(`${base}/students`).orderBy(FieldPath.documentId());if(input.after)query=query.startAfter(input.after);
    const page=await tx.get(query.limit(101));const rows=page.docs.slice(0,100);
    return scanPageSchema.parse({students:rows.map(row=>{const d=row.data();if(d.campusId!==input.campusId||d.id!==row.id)throw new HttpsError('failed-precondition','Student scope mismatch');
      return scanStudentSchema.parse({id:d.id,campusId:d.campusId,fullName:d.fullName,gradeLevel:d.gradeLevel,classification:d.classification,qrToken:d.qrToken,active:d.active,version:d.version,createdAt:d.createdAt,updatedAt:d.updatedAt});}),
      next:page.size>100?rows.at(-1)!.id:null});
  });
}
