import test from 'node:test'
import assert from 'node:assert/strict'
import {dialogSession} from '../src/dialog-session.js'

function setup(){
  const panel=new EventTarget(),finished=[]
  panel.open=false
  panel.close=()=>{panel.open=false}
  const owner=dialogSession(panel,reopening=>finished.push(reopening))
  function open(){if(!owner.begin())return false; return panel.open=true}
  const notify=()=>panel.dispatchEvent(new Event('close'))
  return {panel,finished,owner,open,notify}
}

test('normal owner close settles once before delayed native notification',()=>{
  const {panel,finished,owner,open,notify}=setup()
  assert.equal(open(),true)
  assert.equal(open(),false)
  owner.close()
  assert.equal(panel.open,false)
  assert.deepEqual(finished,[false])
  notify()
  owner.close()
  assert.deepEqual(finished,[false])
})

test('native dismissal settles before replacement captures its state; old close does not clear it',()=>{
  const {panel,finished,open,notify}=setup()
  open()
  panel.close()
  open()
  assert.deepEqual(finished,[true])
  notify()
  assert.deepEqual(finished,[true])
  panel.close()
  notify()
  assert.deepEqual(finished,[true,false])
})

test('focus restoration in native close can open another session synchronously',()=>{
  const {panel,finished,open,owner,notify}=setup()
  open()
  panel.close=()=>{panel.open=false; open()}
  owner.close()
  notify()
  assert.equal(panel.open,true)
  assert.deepEqual(finished,[true])
})
