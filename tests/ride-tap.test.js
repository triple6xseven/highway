import test from 'node:test'
import assert from 'node:assert/strict'
import {bindRideTap} from '../src/ride-tap.js'

function fixture(options){
  let hits=0,enabled=true,capture
  const win=new EventTarget(),doc=Object.assign(new EventTarget(),{defaultView:win,hidden:false})
  const button=Object.assign(new EventTarget(),{
    hidden:false,disabled:false,ownerDocument:doc,contains:node=>node===button,
    getBoundingClientRect:()=>({left:10,top:15,right:82,bottom:62}),
    setPointerCapture:id=>{capture=id},hasPointerCapture:id=>id===capture
  })
  bindRideTap(button,()=>hits++,()=>enabled,options)
  function emit(type,{target,...overrides}={}){
    const event=Object.assign(new Event(type,{cancelable:true}),{button:0,pointerId:51,pointerType:'touch',
      isPrimary:false,clientX:32,clientY:40,detail:1,...overrides})
    if(type==='pointerdown')win.dispatchEvent(Object.assign(new Event(type),{pointerId:event.pointerId,pointerType:event.pointerType,isPrimary:event.isPrimary,button:event.button}))
    if(target)Object.defineProperty(event,'target',{value:target})
    button.dispatchEvent(event)
    return event
  }
  return {button,emit,win,doc,hits:()=>hits,enable:x=>{enabled=x},withoutCapture:()=>{capture=null}}
}

test('a non-primary touch activates on its own release without any click and ignores another pointer',()=>{
  const {emit,hits}=fixture()
  assert(emit('pointerdown').defaultPrevented)
  emit('pointerdown',{pointerId:31})
  emit('pointerup',{pointerId:31})
  assert.equal(hits(),0)
  emit('pointerup',{clientX:36})
  assert.equal(hits(),1)
})


test('Pause and Restart leave primary touch and pen to the native click',()=>{
  const {emit,hits}=fixture({secondaryOnly:true})
  for(const pointerType of ['touch','pen']){
    const before=hits()
    const first={isPrimary:true,pointerType}
    assert.equal(emit('pointerdown',first).defaultPrevented,false)
    assert.equal(emit('pointerup',first).defaultPrevented,false)
    assert.equal(hits(),before,'one finger does not open a panel on pointerup')
    assert.equal(emit('click',first).defaultPrevented,false)
    assert.equal(hits(),before+1)
  }
})

test('child-to-button capture transfer is not the end of a non-primary tap',()=>{
  const {emit,hits}=fixture({secondaryOnly:true})
  const icon={nodeType:1}
  emit('pointerdown',{target:icon})
  emit('lostpointercapture',{target:icon})
  emit('pointerup')
  assert.equal(hits(),1)
  assert(emit('click',{pointerType:'mouse'}).defaultPrevented)
  assert.equal(hits(),1)
  const next={isPrimary:true,pointerId:53}
  emit('pointerdown',next)
  emit('pointerup',next)
  emit('click',next)
  assert.equal(hits(),2,'a fresh primary press is not a delayed compatibility click')
})

test('existing HUD actions keep their pointer handling for a primary touch',()=>{
  const {emit,hits}=fixture()
  assert(emit('pointerdown',{isPrimary:true}).defaultPrevented)
  emit('pointerup',{isPrimary:true})
  assert.equal(hits(),1)
})

test('Safari mouse-labelled compatibility click and standard touch click do not double-activate',()=>{
  const {emit,hits}=fixture()
  emit('pointerdown')
  emit('pointerup')
  assert(emit('click',{pointerType:'mouse',pointerId:-1}).defaultPrevented)
  assert(emit('click').defaultPrevented)
  assert(emit('click',{detail:0,pointerType:'touch'}).defaultPrevented)
  assert.equal(hits(),1)
  emit('click',{detail:0,pointerType:''})
  assert.equal(hits(),2,'Programmatic, keyboard and accessibility activation stays available')
  assert.equal(emit('pointerdown',{pointerType:'mouse',pointerId:1,isPrimary:true}).defaultPrevented,false)
  emit('pointerup',{pointerType:'mouse',pointerId:1,isPrimary:true})
  assert.equal(hits(),2,'Mouse still waits for the native click')
  emit('click',{pointerType:'mouse',pointerId:1})
  assert.equal(hits(),3)
})

for(const stop of ['pointercancel','lostpointercapture','pointerleave','drag','outside','blocked','hidden'])test(stop+' never activates or creates a compatibility retry',()=>{
  const {button,emit,hits,enable,withoutCapture}=fixture()
  emit('pointerdown')
  if(stop==='drag')emit('pointermove',{clientX:54})
  else if(stop==='blocked')enable(false)
  else if(stop==='hidden')button.hidden=true
  else if(stop!=='outside'){
    if(stop==='pointerleave')withoutCapture()
    emit(stop)
  }
  emit('pointerup',stop==='outside'?{clientX:115}:{})
  enable(true)
  button.hidden=false
  // Old Safari can report the down coordinates, even after an outside up.
  emit('click',{pointerType:'mouse'})
  assert.equal(hits(),0)
  emit('pointerdown',{pointerId:99})
  emit('pointerup',{pointerId:99})
  assert.equal(hits(),1,'A later valid touch still works')
})

for(const type of ['pointerup','pointercancel','blur','pagehide','orientationchange','visibilitychange'])test('lost contact outside the button: '+type,()=>{
  const {win,doc,emit,hits,withoutCapture}=fixture()
  emit('pointerdown')
  withoutCapture()
  if(type==='pointerup'||type==='pointercancel'){
    win.dispatchEvent(Object.assign(new Event(type),{pointerId:31}))
    emit('pointerdown',{pointerId:99})
    emit('pointerup',{pointerId:99})
    assert.equal(hits(),0,'An unrelated finger does not cancel the old contact')
    win.dispatchEvent(Object.assign(new Event(type),{pointerId:51}))
  }else if(type==='visibilitychange'){
    doc.hidden=true
    doc.dispatchEvent(new Event(type))
    doc.hidden=false
  }else win.dispatchEvent(new Event(type))
  emit('click',{pointerType:'mouse'})
  assert.equal(hits(),0)
  emit('pointerdown',{pointerId:99})
  emit('pointerup',{pointerId:99})
  assert.equal(hits(),1,'A later valid touch still works')
})

test('a new sole touch cannot remain blocked by a lost prior terminal event',()=>{
  const {win,emit,hits}=fixture({secondaryOnly:true})
  emit('pointerdown')
  // Only the browser knows the prior touch ended: none of its terminal
  // events reached the adapter. A new sole touch begins another sequence.
  win.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerId:53,pointerType:'touch',isPrimary:true,button:0}))
  emit('pointerdown',{pointerId:54,isPrimary:false})
  emit('pointerup',{pointerId:54,isPrimary:false})
  assert.equal(hits(),1,'a second finger must still be able to pause the game')
  assert(emit('click',{pointerId:54}).defaultPrevented)
  assert.equal(hits(),1)
})
