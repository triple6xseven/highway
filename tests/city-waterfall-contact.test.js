import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {elevation} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {streetscape} from '../src/city/monuments.js'
import {liftCurtains,otherWaterIslands,tapeWaterContact,tapeWaterIslands} from '../src/city/waterfall-plan.js'
import {makeWaterfallContact} from '../src/city/waterfall-contact-view.js'

function probe(island=tapeWaterIslands.at(-1),distance=0){
  const [x,z,y,r]=island
  const [a,b]=liftCurtains(x,y,z,r)[1]
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
  const nx=dz/len,nz=-dx/len
  const X=(a[0]+b[0])*.5-distance*nx,Z=(a[2]+b[2])*.5-distance*nz
  return {x:X,z:Z,azimuth:Math.atan2(nx,-nz),altitude:elevation(X,Z),mx:3*nx,mz:3*nz}
}
const contact=(p,prior)=>tapeWaterContact(p,prior,{},{})

test('each Tape Beach contact sheet is exactly the existing rendered quad',()=>{
  for(const [x,z,y,r] of tapeWaterIslands){
    const c={x:120*Math.floor(x/120)+60,z:120*Math.floor(z/120)+60,seed:1}
    const quads=[]
    streetscape({box(){},brush(){},glow(){},quad(a,b,c,d,_,kind){if(kind===9)quads.push([a,b,c,d])}},c)
    assert.equal(quads.length,3,'Only this island paints its three water sheets')
    assert.deepEqual(quads,liftCurtains(x,y,z,r))
  }
})

test('the nose touches the sheet, not just its island or nearby ground',()=>{
  for(const i of tapeWaterIslands){
    assert(contact(probe(i,1.92)))
    assert(!contact(probe(i,3.8)))
  }
  assert(!contact(probe(otherWaterIslands[0])))
  assert(!contact({...probe(),altitude:300}))
  assert(!contact({...probe(),prototype:2}))
  assert(!contact({...probe(),ridge:3}))
})

test('an ordinary City car reaches each visible curtain without hitting an invisible wall',()=>{
  const game=new City(1)
  for(const island of tapeWaterIslands){
    const hits=game.hits
    assert(game.travel('long',0,probe(island,5)))
    let reached=false
    for(let i=0;i<620&&!reached;i++){
      game.step(1/120,{throttle:.4})
      reached=contact(game.player)
    }
    assert(reached)
    assert.equal(game.hits,hits)
  }
})

test('a brief frame gap can see an ordinary crossing but not a remote jump',()=>{
  const past=probe(undefined,4.5),now=probe(undefined,-4.5)
  assert(!contact(past))
  assert(!contact(now))
  assert(contact(now,past),'Body crossed real water between rendered frames')
  assert(!contact(probe(undefined,-17),past),'Do not spray beside a large gap')
})

test('waterfall FX allocates only on contact, submits at most one bounded batch, and fades or clears',()=>{
  const scene=new T.Scene(),abort=new AbortController()
  const water=makeWaterfallContact(scene,abort.signal)
  const dry={x:0,z:30,azimuth:0,altitude:0,mx:0,mz:1}
  for(let i=0;i<30;i++)water.update(dry,.03,false,true,false,false)
  assert.equal(scene.children.length,0)
  const p=probe(undefined,1.92),before={...p}
  for(let i=0;i<80;i++)water.update(p,.032,i===0,true,false,false)
  assert.deepEqual(p,before,'Splash rendering cannot write driving state')
  assert.equal(scene.children.length,1)
  const batch=scene.children[0]
  assert.equal(batch.name,'city-waterfall-contact')
  assert.equal(batch.visible,true)
  assert(batch.geometry.instanceCount>0&&batch.geometry.instanceCount<=24)
  for(let i=0;i<20;i++)water.update(dry,.032,false,true,true,true)
  assert.equal(batch.visible,false)
  water.update(p,.03,false,true,true,true)
  assert.equal(batch.visible,true)
  water.update(dry,.03,true,true,true,true)
  assert.equal(batch.visible,false)
  abort.abort()
  assert.equal(scene.children.length,0)
})
