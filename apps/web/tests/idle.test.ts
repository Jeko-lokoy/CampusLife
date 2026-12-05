import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IdleDeadline,webIdleMs} from '../src/idle';
test('web inactivity expires at fifteen minutes including background suspension',()=>{const idle=new IdleDeadline(100);assert.equal(idle.expired(100+webIdleMs-1),false);assert.equal(idle.expired(100+webIdleMs),true);idle.touch(100+webIdleMs+1);assert.equal(idle.expired(100+webIdleMs+1),true);});
test('activity extends the deadline before expiry and clock rollback fails closed',()=>{const idle=new IdleDeadline(100);idle.touch(1000);assert.equal(idle.expired(100+webIdleMs),false);assert.equal(idle.expired(1000+webIdleMs),true);assert.equal(idle.expired(999),true);});
