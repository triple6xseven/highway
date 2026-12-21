import assert from 'node:assert/strict'
import {test} from 'node:test'
import {pageGraphics} from '../src/page-graphics.js'

function fixture(shrink=true){
  const calls=[],animate=()=>{}
  const world={renderer:{setAnimationLoop:fn=>calls.push(fn===animate?'start':'stop')},
    suspendSurface:()=>calls.push('shrink'),resumeSurface:()=>{calls.push('grow');return true},
    dispose:()=>calls.push('dispose')}
  const page=pageGraphics(w=>w.renderer.setAnimationLoop(animate),{shrink,woke:trimmed=>calls.push(trimmed?'paint':'wake')})
  return {calls,page,world}
}

test('mobile hidden and BFCache signals are idempotent and reuse the live world once',()=>{
  const {world,page,calls}=fixture()
  page.attach(world,false)
  page.hide();page.hide()
  assert.equal(page.hidden,true)
  assert.equal(page.closed,false)
  page.show();page.show()
  assert.deepEqual(calls,['start','stop','shrink','grow','paint','start'])
  page.close();page.close();page.show();page.hide()
  assert.equal(page.closed,true)
  assert.deepEqual(calls,['start','stop','shrink','grow','paint','start','stop','dispose'])
})

test('background exit can dispose an already parked world without restoring it',()=>{
  const {world,page,calls}=fixture()
  page.attach(world,false)
  page.hide();page.close();page.show()
  assert.deepEqual(calls,['start','stop','shrink','dispose'])
})

test('deferred graphics startup respects both hidden and terminal pages',()=>{
  const {world,page,calls}=fixture()
  page.hide()
  page.attach(world,false)
  page.show()
  assert.deepEqual(calls,['stop','shrink','grow','paint','start'])
  const late=fixture()
  late.page.close()
  assert.equal(late.page.attach(late.world,false),false)
  assert.deepEqual(late.calls,['dispose'])
})

test('desktop caches the same rendered picture and just stops its hidden animation',()=>{
  const {world,page,calls}=fixture(false)
  page.attach(world,false)
  page.hide();page.show();page.close()
  assert.deepEqual(calls,['start','stop','wake','start','stop','dispose'])
})
