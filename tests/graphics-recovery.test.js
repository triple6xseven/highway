import test from 'node:test'
import assert from 'node:assert/strict'
import {graphicsRecovery} from '../src/graphics-recovery.js'

function scenario(){
  const message={},button={hidden:true,disabled:false},panel={hidden:true,querySelector:key=>key==='button'?button:message}
  const resume={disabled:false},timers=new Map()
  let ids=0,reloads=0
  const recovery=graphicsRecovery(panel,resume,()=>reloads++,{
    wait:6000,schedule(callback,delay){
      assert.equal(delay,6000)
      timers.set(++ids,callback)
      return ids
    },cancel:id=>timers.delete(id)
  })
  return {panel,button,message,resume,recovery,timers,reloads:()=>reloads}
}

test('a late WebGL restore unlocks the existing run without reloading',()=>{
  const {panel,button,message,resume,recovery,timers,reloads}=scenario()
  recovery.lost()
  recovery.lost()
  assert.equal(timers.size,1)
  assert.equal(panel.hidden,false)
  assert.equal(resume.disabled,true)
  assert.equal(button.hidden,true)
  assert.match(message.textContent,/Restoring graphics/)
  recovery.restored()
  assert.equal(timers.size,0)
  assert.equal(panel.hidden,true)
  assert.equal(button.hidden,true)
  assert.equal(resume.disabled,false)
  assert.equal(reloads(),0)
})

test('an unrestored context offers one explicit reload and never auto-reloads',()=>{
  const {panel,button,message,resume,recovery,timers,reloads}=scenario()
  recovery.lost()
  button.onclick()
  assert.equal(reloads(),0)
  for(const fire of [...timers.values()])fire()
  assert.equal(resume.disabled,true)
  assert.equal(button.hidden,false)
  assert.match(message.textContent,/Reload/)
  assert.equal(reloads(),0)
  button.onclick()
  button.onclick()
  assert.equal(reloads(),1)
  assert.equal(button.disabled,true)
  assert.equal(panel.hidden,false)
})
