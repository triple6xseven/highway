import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Ray,Scene,Vector3} from 'three'
import {abbeyKit} from '../src/abbey.js'
import {keep} from '../src/city/keep-plan.js'
import {makeKeep} from '../src/city/keep.js'

function panes(geometry){
  const {panel,position}=geometry.attributes
  const boxes=[]
  const p=new Vector3()
  for(let i=0;i<panel.count;i+=3){
    if(panel.getZ(i)<abbeyKit.lancet)continue
    const b=new Box3()
    // Both triangles of each rectangular pane are emitted consecutively.
    for(let j=0;j<6;j++)b.expandByPoint(p.fromBufferAttribute(position,i+j))
    boxes.push(b)
    i+=3
  }
  return boxes
}

function masonryGap(geometry,center,inward,maxFinish){
  const {panel,position}=geometry.attributes
  const ray=new Ray(center,inward),hit=new Vector3()
  const corners=[new Vector3(),new Vector3(),new Vector3()]
  let gap=Infinity
  for(let i=0;i<panel.count;i+=3){
    if(panel.getZ(i)>maxFinish)continue
    for(let j=0;j<3;j++)corners[j].fromBufferAttribute(position,i+j)
    if(ray.intersectTriangle(...corners,false,hit))gap=Math.min(gap,center.distanceTo(hit))
  }
  return gap
}

const scaleOf=(...models)=>Math.min(...keep.filter(s=>models.includes(s.model)).map(s=>s.scale))
// Use the game's 24-bit scene depth, the .1 m cinematic near plane,
// 915 m far plane, and the 546 m keep budget plus local camera offset.
const depth=z=>Math.round((1-.1/z)/(1-.1/915)*(2**24-1))
function checkClearance(geometry,center,inward,scale,maxFinish=abbeyKit.rock){
  const gap=masonryGap(geometry,center,inward,maxFinish)*scale
  assert.ok(gap<.65,'the pane still hugs its backing wall at '+center.toArray())
  // Require more than a full depth step rather than depending on rounding
  // to opposite sides of a particular bucket boundary.
  assert.ok((.1/(560-gap)-.1/560)/(1-.1/915)*(2**24-1)>1,
    'world separation at '+center.toArray()+': '+gap)
  assert.ok(depth(560)-depth(560-gap)>=1)
}

const scene=new Scene()
for(const step of makeKeep(scene,{},()=>{}))void step
const [belfry,,choir,gate,gallery]=scene.children.filter(m=>m.isInstancedMesh).map(m=>m.geometry)

test('all ten gallery lancets stay inside their actual Drowned Court modules',()=>{
  const glass=panes(gallery)
  const levels=keep.filter(s=>s.model==='vault').map(s=>s.z).sort((a,b)=>a-b)
  const halfBay=Math.min(...levels.slice(1).map((z,i)=>z-levels[i]))/2
  assert.equal(glass.length,10)
  for(const b of glass){
    assert.ok(b.min.z>-halfBay&&b.max.z<halfBay)
    assert.ok(Math.abs((b.max.z-b.min.z)-2.64)<1e-5,'do not shrink the lancets')
    const center=b.getCenter(new Vector3())
    checkClearance(gallery,center,new Vector3(Math.sign(center.x),0,0),scaleOf('vault'))
  }
})

test('belfry, choir and gate lancets have distinct depth from their supporting stone',()=>{
  const towers=panes(belfry),choirWindows=panes(choir),gateWindows=panes(gate)
  assert.equal(towers.length,3)
  assert.equal(choirWindows.length,5)
  assert.equal(gateWindows.length,24)
  for(const p of towers){
    const c=p.getCenter(new Vector3())
    const inward=c.x?new Vector3(-Math.sign(c.x),0,0):new Vector3(0,0,-1)
    checkClearance(belfry,c,inward,scaleOf('tower','spire','inverted'))
  }
  for(const p of choirWindows.filter(p=>p.min.y>12&&p.max.y<20)){
    checkClearance(choir,p.getCenter(new Vector3()),new Vector3(0,0,-1),scaleOf('arch'))
  }
  for(const p of gateWindows){
    const c=p.getCenter(new Vector3())
    checkClearance(gate,c,new Vector3(0,0,-Math.sign(c.z)),scaleOf('gate'),abbeyKit.slate)
  }
})
