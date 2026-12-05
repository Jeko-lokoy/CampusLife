import type {Meeting} from '@campuslife/shared';
/** Display buckets only: never changes canonical meeting status or authorization. */
export function meetingView(meeting:Pick<Meeting,'status'|'meetingDate'>,today:string):'upcoming'|'active'|'past'{
  if(meeting.status!=='open'||meeting.meetingDate<today)return 'past';
  return meeting.meetingDate===today?'active':'upcoming';
}
export function meetingDay(date:string):string{
  return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',year:'numeric',weekday:'short'}).format(new Date(`${date}T00:00:00+08:00`));
}
