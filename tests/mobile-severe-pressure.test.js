import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling,sceneAA} from '../src/graphics.js'

test('dense landscape iOS Auto AA drops only surplus multisampling, not the locked surface or explicit AA',()=>{
  const ios=detectDevice({userAgent:'iPhone'}),desktop=detectDevice()
  const w=1195,h=552,dpr=3
  const get=(device,settings,quality='ultra',W=w,H=h,single=true)=>{
    const g=normalizeGraphics(settings),p=renderPlan(device,quality,g),s=renderCeiling(p,quality,dpr,W,H,single)
    const dims=[Math.round(W*s),Math.round(H*s)]
    return {aa:sceneAA(p,device,dpr,W,H,single,...dims),dims,saved:g.aa}
  }
  assert.deepEqual(get(ios,{adaptiveQuality:false}),{aa:'fxaa',dims:[3015,1393],saved:'auto'})
  for(const aa of ['msaa','none','fxaa'])assert.deepEqual(get(ios,{adaptiveQuality:false,aa}),{aa,dims:[3015,1393],saved:aa})
  assert.equal(get(desktop,{adaptiveQuality:false}).aa,'auto')
  assert.equal(get(ios,{adaptiveQuality:false},'ultra',h,w).aa,'auto')
  assert.equal(get(ios,{adaptiveQuality:false},'ultra',w,h,false).aa,'auto')
  assert.equal(get(ios,{adaptiveQuality:false,resolution:60}).aa,'auto')
  assert.equal(get(ios,{adaptiveQuality:false},'eco').aa,'auto')
  assert.deepEqual(get(ios,{}) ,{aa:'fxaa',dims:[2390,1104],saved:'auto'})
})

test('5Hz adaptive mobile collapse gets relief in four consecutive callbacks, not fifteen',()=>{
  const make=(adaptive=true)=>{const b=new FrameBudget();b.reset(0,.8,adaptive);return b}
  const fast=make(),old=make(),locked=make(false),desktop=make()
  const max=Math.sqrt(4200000/(1195*552))
  let a=0,b=0
  for(let n=1;n<=15;n++){
    if(fast.sample(.15,true,max,true,5,true)&&!a)a=n
    if(old.sample(.15,true,max,true,5,false)&&!b)b=n
    assert(!locked.sample(.15,true,max,true,5,true))
    desktop.sample(.15,true,0,false,5,false)
  }
  assert.equal(a,4);assert.equal(b,15)
  assert.equal(locked.level,0);assert.equal(locked.reserve,0)
  assert.equal(fast.level,4);assert.equal(desktop.level,2)
  assert.ok(fast.scale(max)<old.scale(max))
  const transient=make()
  for(let i=0;i<20;i++){
    assert(!transient.sample(.15,true,max,true,5,true))
    for(let n=0;n<60;n++)assert(!transient.sample(1/60,true,max,true,60,true))
  }
  assert.equal(transient.severeFrames,0)
  const steady=make()
  for(let n=0;n<100;n++)assert(!steady.sample(1/60,true,max,true,60,true))
  assert.equal(steady.level,0)
})
