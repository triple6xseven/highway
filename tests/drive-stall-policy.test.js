import test from 'node:test'
import assert from 'node:assert/strict'
import {mayDropDriveTime} from '../src/online-pause.js'

test('untimed Free Roam can skip a stalled frame in both open and manual rooms',()=>{
  const manual={match:{arcade:true}}
  assert.equal(mayDropDriveTime(manual),true)
  assert.equal(mayDropDriveTime({match:{},openLAN:true}),true)
  assert.equal(mayDropDriveTime({match:{city:true},city:true}),true)
  assert.equal(mayDropDriveTime({}),true)
})

test('timed events and conventional races still pause after a long interruption',()=>{
  assert.equal(mayDropDriveTime({match:{}}),false)
  assert.equal(mayDropDriveTime({match:{arcade:true},trial:true}),false)
  assert.equal(mayDropDriveTime({match:{arcade:true},pass:{event:'ranked'}}),false)
  assert.equal(mayDropDriveTime({match:{arcade:true},pass:{event:'practice'}}),true)
  assert.equal(mayDropDriveTime({city:true,pass:{event:'ranked'}}),false)
})
