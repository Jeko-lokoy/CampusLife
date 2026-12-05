import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meetingView,meetingDay} from '../src/meetings/presentation';
test('meeting view uses status and the supplied Manila day, not a fabricated schedule',()=>{
  const today='2026-12-04';
  assert.equal(meetingView({status:'open',meetingDate:today},today),'active');
  assert.equal(meetingView({status:'open',meetingDate:'2026-12-05'},today),'upcoming');
  assert.equal(meetingView({status:'open',meetingDate:'2026-12-03'},today),'past');
  for(const status of ['closed','cancelled']as const)assert.equal(meetingView({status,meetingDate:'2026-12-05'},today),'past');
});
test('Manila display dates preserve the calendar day across year boundaries',()=>{
  for(const date of ['2026-01-01','2026-12-31']){
    const formatted=meetingDay(date);assert.ok(formatted.includes('2026'));assert.ok(formatted.includes(date.endsWith('01')?'Jan':'Dec'));
  }
});
