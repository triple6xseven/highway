import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {blackSunDesign} from '../src/course-design/black-sun.js'
import {blackSunGround} from '../src/course-design/black-sun-forms.js'
import {mountainRoute,cityMountainRoutes,tougeLength} from '../src/mountain-contract.js'
import {mountainRibbon,passIndex,selectPass,tougeCourse} from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass,encodePass,verifyPass,tougeKey} from '../src/touge-run.js'
import {stepSeconds} from '../src/physics/version.js'
import {railContact} from '../src/physics/collision.js'
import {followRoad} from './pilot.js'
import {auditProps,roadCorridor} from './road-corridor.js'

const index=13, down=tougeCourse(1,index), up=tougeCourse(-1,index)

test('Black Sun is a distinct, continuous 2.4 km solo caldera with a reversible ten-metre ribbon',()=>{
  const route=mountainRoute(index)
  assert.deepEqual([route.id,route.name,route.layout,route.pose,route.replay,route.shared],
    ['ridge13','Black Sun',blackSunDesign.revision,null,null,false])
  assert(!cityMountainRoutes.includes(route))
  assert.match(tougeKey('attack',1,index),/pass13\.layout2\.attack\.1$/)
  assert.equal(down.length,2400)
  assert.equal(down.halfWidth,5.3)
  assert(Math.abs(down.height(0)-down.height(down.length)-155)<1e-8)
  assert.equal(down.grade(0),down.grade(down.length))
  assert.equal(down.heading(0),down.heading(down.length))
  for(const side of [-1,1])for(const x of [7,21,38])
    assert.equal(blackSunGround(0,side,x),blackSunGround(down.length,side,x))
  let min=0,max=-1,curve=0,last=down.point(0,0,{})
  const sections=new Set()
  for(let s=.5;s<=tougeLength;s+=.5){
    const p=down.point(s,0,{})
    const reverse=tougeLength-s
    assert.deepEqual(up.point(up.station(reverse),0,{}),p)
    assert.equal(up.grade(reverse),-down.grade(s))
    assert(p.z<last.z&&p.y<last.y)
    assert(Math.hypot(p.x-last.x,p.z-last.z)>.4998)
    min=Math.min(min,down.grade(s))
    max=Math.max(max,down.grade(s))
    curve=Math.max(curve,Math.abs(down.curvature(s)))
    if(s<tougeLength)sections.add(down.section(s).name)
    assert.equal(down.tunnel(s),s>=976&&s<1120)
    last=p
  }
  assert.equal(sections.size,9)
  assert(min>-.092&&max<-.022&&curve>.018&&curve<.019)
  const template=new Float32Array(2*18*5)
  for(let i=0;i<36;i++)template[i*5+3]=i%2?8.4:-8.4
  const ribbon=mountainRibbon(template,2,18,true)
  for(const course of [down,up]){
    assert(ribbon.update(541,course))
    assert(Math.abs(ribbon.vertices[99]-ribbon.vertices[96]-10.6)<1e-5)
  }
  const car=new Drift(668,1)
  assert(startPass(car,'practice',1,{index}))
  Object.assign(car.player,{x:3.98,yaw:0,v:11,vx:0})
  assert.equal(railContact(car),false)
  car.player.x=4.12
  assert(railContact(car))
  console.log(JSON.stringify({profile:{min,max,minimumRadius:1/curve,sections:[...sections]}}))
})

test('All Black Sun scenery tiles are finite, bounded, and clear the whole vehicle envelope',()=>{
  const u={valleyRange:{value:255}},scene=new Group(),stream=makeTouge(scene,u,null,index)
  let maxChunk=0,maxReach=0,bytes=0,lights=0,totalFaces=0
  const props=[]
  try{
    for(let i=0;i<tougeLength/120;i++){
      const s=i*120+60,{children}=stream.prepare(s,0,index)
      const g=children[0].geometry, lamp=children[1].geometry
      const {start,count}=g.userData.lookouts
      assert(count>0&&count%3===0&&start%3===0&&start+count<=g.index.count)
      const size=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
      maxChunk=Math.max(maxChunk,size)
      bytes+=size
      totalFaces+=g.index.count/3
      lights+=lamp.attributes.position.count
      assert(g.attributes.position.array.every(Number.isFinite))
      assert(lamp.attributes.position.array.every(Number.isFinite))
      const positions=g.attributes.position.array
      const indices=g.index.array.subarray(start,start+count), origin=down.point(s,0,{})
      for(const i of indices)maxReach=Math.max(maxReach,Math.hypot(
        positions[3*i]-origin.x,positions[3*i+1]-origin.y,positions[3*i+2]-origin.z))
      props.push({name:'Black Sun/'+i,positions,indices})
    }
    const grid=roadCorridor({min:-120,max:tougeLength+120,width:down.halfWidth,step:.25,
      point:(s,x)=>down.point(s,x,{})})
    // Shoulder art stays below pavement; the tube's deliberately
    // overhead faces and roof are at +5 m or more.
    const result=auditProps(grid,props,{bottom:-.08,top:4})
    assert.equal(result.hits,0,JSON.stringify(result.examples))
    // The same old, two-object terrain tile budget as the other descents.
    assert.equal(u.passStream.resident,20)
    assert(maxChunk<88000&&bytes<1150000&&lights<20&&totalFaces<43000&&maxReach<118)
    console.log(JSON.stringify({geometry:{maxChunk,bytes,lights,totalFaces,maxReach,...result}}))
  }finally{stream.release()}
})

test('Black Sun can finish and verify exact local replays in both directions on three cars',()=>{
  const prior=passIndex,rows=[]
  selectPass(index)
  try{
    for(const direction of [1,-1])for(const variant of [0,1,29]){
      const car=new Drift(668,variant)
      assert(startPass(car,'attack',direction,{index}))
      activatePass(car,{throttle:.6})
      const startWarps=car.warps??0
      let lateral=0
      while(!car.pass.finished&&car.pass.ticks<18000){
        car.step(stepSeconds,passCommand(car,followRoad(car,car.course.curvature,19)))
        stepPass(car)
        lateral=Math.max(lateral,Math.abs(car.player.x))
      }
      assert(car.pass.finished&&!car.pass.invalid,[direction,variant])
      assert.equal(car.hits,0)
      assert.equal((car.warps??0)-startWarps,0)
      assert(lateral<3.2)
      const record=encodePass(car,{paint:0,rim:0})
      assert(verifyPass(record,direction,index))
      assert(!verifyPass(record,direction,12))
      rows.push({direction,variant,ticks:car.pass.ticks,lateral})
    }
  }finally{selectPass(prior)}
  console.log(JSON.stringify({runs:rows}))
})
