import test from 'node:test'
import assert from 'node:assert/strict'
import {showRecoveryWings,clearRecoveryWings} from '../src/recovery-wings.js'
import {Radio} from '../src/audio.js'

function fixture(){
  const win=new EventTarget(),doc=new EventTarget(),nodes=new Set(),pending=new Map()
  let timer=0,starts=0,stops=0
  win.setTimeout=fn=>{pending.set(++timer,fn);return timer}
  win.clearTimeout=id=>pending.delete(id)
  doc.defaultView=win;doc.hidden=false
  doc.createElement=()=>({dataset:{},setAttribute(){},remove(){nodes.delete(this)}})
  return {win,doc,nodes,pending,hud:{ownerDocument:doc,append:n=>nodes.add(n)},
    radio:{recoveryChime(){starts++;return ()=>stops++}},counts:()=>[starts,stops]}
}

test('manual feedback owns one timed decoration, ignores repeats and stale callbacks',t=>{
  t.after(clearRecoveryWings)
  const {hud,radio,pending,nodes,counts}=fixture()
  assert(showRecoveryWings(hud,radio,true))
  const expire=[...pending.values()][0]
  assert.equal(showRecoveryWings(hud,radio),false)
  assert.equal(nodes.size,1);assert.equal(pending.size,1)
  assert.equal([...nodes][0].dataset.still,'')
  expire();assert.equal(nodes.size+pending.size,0)
  assert(showRecoveryWings(hud,radio));expire()
  assert.equal(nodes.size,1);assert.deepEqual(counts(),[2,1])
  clearRecoveryWings();clearRecoveryWings()
  assert.equal(nodes.size+pending.size,0);assert.deepEqual(counts(),[2,2])
})

test('invisible HUD/page never starts feedback; hiding, pagehide and drive exit retire the owner',t=>{
  t.after(clearRecoveryWings)
  const {win,doc,hud,radio,pending,nodes,counts}=fixture()
  hud.hidden=true;assert.equal(showRecoveryWings(hud,radio),false)
  hud.hidden=false;doc.hidden=true;assert.equal(showRecoveryWings(hud,radio),false)
  assert.deepEqual(counts(),[0,0])
  for(const kind of ['visibilitychange','pagehide','exit']){
    doc.hidden=false;assert(showRecoveryWings(hud,radio))
    if(kind==='visibilitychange'){doc.hidden=true;doc.dispatchEvent(new Event(kind))}
    else if(kind==='pagehide')win.dispatchEvent(new Event(kind))
    else clearRecoveryWings()
    assert.equal(nodes.size+pending.size,0)
  }
  assert.deepEqual(counts(),[3,3])
})

test('chime never wakes or allocates audio for silent, interrupted or background pages',()=>{
  const r=new Radio(),none=()=>assert.equal(r.recoveryChime(),undefined)
  none();r.g={};r.ctx={state:'suspended'};none()
  r.ctx.state='running';r.volumes.signals=0;none()
  r.volumes.signals=100;r.sfx=false;none()
  r.sfx=true;r.pageEffects=false;none()
  r.pageEffects=true;r.pageOutput=false;none()
  assert.equal(r.transient.size,0)
})
