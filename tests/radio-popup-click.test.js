import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guardRadioPopup} from '../src/radio-popup-click.js'
function fixture(){
  const capture=new Map()
  const guard=guardRadioPopup({addEventListener(type,fn,useCapture){assert.equal(useCapture,true);capture.set(type,fn)}})
  const tap={clientX:104.7,clientY:75.2,timeStamp:50}
  const click=(over={})=>{
    let blocked=false,prevented=false
    capture.get('click')({...tap,clientX:105,detail:1,cancelable:true,timeStamp:58,
      stopImmediatePropagation(){blocked=true},preventDefault(){prevented=true},...over})
    assert.equal(blocked,prevented)
    return blocked
  }
  return {arm:()=>guard.arm(tap),close:guard.clear,down:()=>capture.get('pointerdown')(),click}
}
test('the opening contact cannot immediately select a newly exposed station or Close',()=>{
  const f=fixture()
  f.arm()
  assert.equal(f.click(),true)
  assert.equal(f.click(),false,'one contact owns at most one click')
})
test('a fresh tap at exactly the same point runs immediately without waiting for a cooldown',()=>{
  const f=fixture()
  f.arm();f.down();assert.equal(f.click(),false)
})
test('allow keyboard clicks and other contacts; closing discards a pending opening contact',()=>{
  const f=fixture()
  for(const other of [{detail:0},{clientX:145},{timeStamp:760}]){
    f.arm();assert.equal(f.click(other),false)
  }
  f.arm();f.close();assert.equal(f.click(),false)
})
