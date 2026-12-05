import { z } from 'zod';
import { brotherSisterSchema,uuidSchema,meetingDateSchema,studentClassificationSchema,studentRegistrationSchema,instantSchema } from '../validation/schemas';
import type { BrotherSister } from '../types';
import { normalizeStudentName } from './students';
export const importHeaders=['Full Name','Campus Code','Grade Level','Contact Number','Student Classification','Brother/Sister'] as const;
export const reportLimits={page:50,sourceRows:5000,importRows:500,fileBytes:2*1024*1024,uncompressedBytes:8*1024*1024} as const;
export const importPreviewSchema=z.strictObject({campusId:uuidSchema,rows:z.array(z.strictObject({row:z.number().int().min(2).max(501),fullName:studentRegistrationSchema.shape.fullName})).min(1).max(50)});
export const importMatchesSchema=z.strictObject({campusCode:z.string(),matches:z.array(z.strictObject({row:z.number().int(),count:z.number().int().min(0).max(12)})).max(50)});
export type ImportRow={row:number;fullName:string;campusCode:string;gradeLevel:string;contactNumber:string;classification:'student_saint'|'gospel_friend'|null;brotherSister:BrotherSister|null;errors:string[];duplicateInFile:boolean;existingMatches:number;acknowledged:boolean;status:'pending'|'saved'|'skipped'|'duplicate'|'failed';operationId:string;studentId:string};
export function validateImportRows(raw:unknown[][],campusId:string,campusCode:string,makeId:()=>string):ImportRow[]{
  if(raw.length<2||raw.length>501)throw Error('Use 1 to 500 student rows.');
  if(raw[0].length!==importHeaders.length||!importHeaders.every((v,i)=>raw[0][i]===v))throw Error('Use the exact six template headers.');
  const seen=new Set<string>();return raw.slice(1).map((cells,index)=>{
    const errors:string[]=[];if(cells.length>importHeaders.length)errors.push('Unexpected extra columns.');
    const values=Array.from({length:importHeaders.length},(_,i)=>{const v=cells[i];if(v===null||v===undefined)return '';if(typeof v!=='string'){errors.push(`${importHeaders[i]} must be text; formulas and numeric contact numbers are not accepted.`);return '';}return v.trim();});
    const[fullName,code,gradeLevel,contactNumber,label,brotherSisterLabel]=values;const classification=label==='Student Saint'||label==='Student Saints'?'student_saint':label==='Gospel Friend'||label==='Gospel Friends'?'gospel_friend':null;
    if(code!==campusCode)errors.push('Campus Code must match the selected campus.');
    if(!classification)errors.push('Choose Student Saint or Gospel Friend explicitly.');
    const brotherSister = brotherSisterSchema.safeParse(brotherSisterLabel.toLowerCase()).data ?? null;
    if (!brotherSister) errors.push('Choose Brother or Sister explicitly.');
    const parsed=studentRegistrationSchema.safeParse({id:makeId(),campusId,fullName,gradeLevel,...(contactNumber?{contactNumber}:{}),classification,brotherSister});
    if(!parsed.success)for(const issue of parsed.error.issues){const field=String(issue.path[0]);if(field==='classification'||field==='brotherSister')continue;const labels:Record<string,string>={fullName:'Full Name',gradeLevel:'Grade Level',contactNumber:'Contact Number',campusId:'Campus',id:'Student identifier'};errors.push(`${labels[field]??'Student record'}: ${issue.message}`);}
    let key='';try{key=normalizeStudentName(fullName);}catch{/* Invalid names already have validation errors. */}
    const duplicateInFile=!!key&&seen.has(key);if(key)seen.add(key);
    return{row:index+2,fullName,campusCode:code,gradeLevel,contactNumber,classification,brotherSister,errors:[...new Set(errors)],duplicateInFile,existingMatches:0,acknowledged:false,status:'pending',operationId:makeId(),studentId:parsed.success?parsed.data.id:makeId()};
  });
}
export const reportQuerySchema=z.strictObject({operationId:uuidSchema,campusId:uuidSchema,from:meetingDateSchema,to:meetingDateSchema,meetingId:uuidSchema.optional(),grade:z.string().trim().max(80).default(''),classification:studentClassificationSchema.optional(),attendanceClass:z.enum(['first_time','returning']).optional(),after:z.strictObject({date:meetingDateSchema,id:z.string().regex(/^[a-z0-9_-]{1,100}$/u)}).optional(),revision:z.number().int().nonnegative().optional()}).refine(v=>v.from<=v.to,'Date range must be ordered.').refine(v=>!v.after||v.revision!==undefined,'Cursor needs a revision.');
export const reportRowSchema=z.strictObject({studentId:uuidSchema,studentName:z.string().max(200),grade:z.string().max(80),meetingId:uuidSchema,meetingTitle:z.string().max(200),meetingDate:meetingDateSchema,timeIn:instantSchema,classification:studentClassificationSchema,attendanceClass:z.enum(['first_time','returning'])});
export type ReportRow=z.infer<typeof reportRowSchema>;
export const reportPageSchema=z.strictObject({campusName:z.string(),campusCode:z.string(),revision:z.number().int().nonnegative(),scanned:z.number().int().min(0).max(50),rows:z.array(reportRowSchema).max(50),next:z.strictObject({date:meetingDateSchema,id:z.string()}).nullable()});
export const rosterQuerySchema=z.strictObject({campusId:uuidSchema,after:uuidSchema.optional(),revision:z.number().int().nonnegative().optional(),includeContacts:z.boolean().default(false)}).refine(v=>!v.after||v.revision!==undefined);
export const rosterPageSchema=z.strictObject({campusCode:z.string(),revision:z.number().int().nonnegative(),rows:z.array(z.strictObject({id:uuidSchema,fullName:z.string(),gradeLevel:z.string(),classification:studentClassificationSchema,active:z.boolean(),contactNumber:z.string().optional()})).max(50),next:uuidSchema.nullable()});
export const exportAuthorizationSchema=z.strictObject({operationId:uuidSchema,campusId:uuidSchema,revision:z.number().int().nonnegative(),kind:z.enum(['attendance_excel','attendance_pdf','students_excel']),from:meetingDateSchema.optional(),to:meetingDateSchema.optional(),includeContacts:z.boolean().default(false)});
export function summarizeReport(rows:readonly ReportRow[]){const result={entries:rows.length,uniqueStudents:new Set(rows.map(r=>r.studentId)).size,studentSaints:0,gospelFriends:0,newOnes:0,returningOnes:0,newStudentSaints:0,returningStudentSaints:0,newGospelFriends:0,returningGospelFriends:0};
  for(const r of rows){const saint=r.classification==='student_saint',first=r.attendanceClass==='first_time';if(saint)result.studentSaints++;else result.gospelFriends++;if(first)result.newOnes++;else result.returningOnes++;if(saint&&first)result.newStudentSaints++;if(saint&&!first)result.returningStudentSaints++;if(!saint&&first)result.newGospelFriends++;if(!saint&&!first)result.returningGospelFriends++;}return result;
}
export function reportDateRange(period:'meeting'|'week'|'month'|'year'|'custom',date:string,to?:string){meetingDateSchema.parse(date);const d=new Date(`${date}T00:00:00.000Z`);if(period==='week'){d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));const from=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);return{from,to:d.toISOString().slice(0,10)};}if(period==='month'){const y=d.getUTCFullYear(),m=d.getUTCMonth();return{from:new Date(Date.UTC(y,m,1)).toISOString().slice(0,10),to:new Date(Date.UTC(y,m+1,0)).toISOString().slice(0,10)};}if(period==='year')return{from:`${date.slice(0,4)}-01-01`,to:`${date.slice(0,4)}-12-31`};const end=period==='custom'?meetingDateSchema.parse(to):date;if(end<date)throw Error('Date range must be ordered.');return{from:date,to:end};}
export const reportMetricLabels={entries:'Total Gathered (attendance entries)',uniqueStudents:'Unique Students',studentSaints:'Student Saints',gospelFriends:'Gospel Friends',newOnes:'New Ones',returningOnes:'Returning Ones',newStudentSaints:'New Student Saints',returningStudentSaints:'Returning Student Saints',newGospelFriends:'New Gospel Friends',returningGospelFriends:'Returning Gospel Friends'} as const;
