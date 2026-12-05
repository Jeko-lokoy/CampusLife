import { deleteApp, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore, type Firestore, type Query } from 'firebase-admin/firestore';
import { assertEmulatorEnvironment, demoProjectId } from '../src/environment';

// Field masks keep names, contacts, QR tokens and audit payloads out of this inventory.
async function* documents(query: Query, ...fields: string[]) {
  const first = query.select(...fields).orderBy(FieldPath.documentId()).limit(100);
  let page = await first.get();
  while (!page.empty) {
    yield* page.docs;
    if (page.size < 100) return;
    page = await first.startAfter(page.docs[page.size - 1]).get();
  }
}

export async function inventory(db: Firestore) {
  const roles = { super_admin: 0, campus_leader: 0, volunteer: 0, unknown: 0 };
  const assignedCampuses = { zero: 0, one: 0, multiple: 0 };
  const students = { total: 0, withoutBrotherOrSister: 0 };
  const meetings = { total: 0, withoutLead: 0, withoutSchedule: 0, openWithoutOpeningTime: 0 };
  const activeCampuses = new Set<string>();
  let campusCount = 0;
  for await (const campus of documents(db.collection('campuses'), 'active')) {
    campusCount++;
    if (campus.get('active') === true) activeCampuses.add(campus.id);
    for await (const student of documents(campus.ref.collection('students'), 'brotherSister')) {
      students.total++;
      if (!['brother', 'sister'].includes(student.get('brotherSister'))) students.withoutBrotherOrSister++;
    }
    // Use the campus collection directly. Student histories also have subcollections named meetings.
    for await (const meeting of documents(campus.ref.collection('meetings'),
      'leadUid', 'status', 'scheduledStart', 'scheduledEnd', 'attendanceOpenedAt')) {
      meetings.total++;
      if (!meeting.get('leadUid')) meetings.withoutLead++;
      if (!meeting.get('scheduledStart') || !meeting.get('scheduledEnd')) meetings.withoutSchedule++;
      if (meeting.get('status') === 'open' && !meeting.get('attendanceOpenedAt')) meetings.openWithoutOpeningTime++;
    }
  }
  let pendingAccountOperations = 0;
  for await (const profile of documents(db.collection('profiles'), 'role', 'active', 'administrationStatus')) {
    const role: unknown = profile.get('role');
    if (role === 'super_admin' || role === 'campus_leader' || role === 'volunteer') roles[role]++;
    else roles.unknown++;
    if (profile.get('administrationStatus') === 'pending') pendingAccountOperations++;
    if (profile.get('active') !== true || (role !== 'campus_leader' && role !== 'volunteer')) continue;
    let count = 0;
    for await (const assignment of documents(profile.ref.collection('campuses').where('active', '==', true))) {
      if (activeCampuses.has(assignment.id)) count++;
    }
    if (count === 0) assignedCampuses.zero++;
    else if (count === 1) assignedCampuses.one++;
    else assignedCampuses.multiple++;
  }
  return { campusCount, roles, pendingAccountOperations, assignedCampuses, students, meetings };
}

if (process.argv[1]?.endsWith('enhancement-audit.ts')) {
  assertEmulatorEnvironment();
  const app = initializeApp({ projectId: demoProjectId });
  try {
    console.log(JSON.stringify(await inventory(getFirestore(app)), null, 2));
  } finally {
    await deleteApp(app);
  }
}
