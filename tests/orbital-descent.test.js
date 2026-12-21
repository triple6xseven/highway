import {test} from 'node:test'
import assert from 'node:assert/strict'
import orbitalDescent from '../src/course-design/orbital-descent.js'
import {cityMountainRoutes,mountainRoute,mountainRoutes,poseFromReplay,routeFromPose} from '../src/mountain-contract.js'
import {mountainCard} from '../src/mountain-cards.js'
import {passes,passIndex,selectPass,tougeCourse,tougeLength} from '../src/touge-track.js'
import {Drift} from '../src/drift.js'
import {telemetry} from '../src/physics/telemetry.js'
import {stepSeconds} from '../src/physics/version.js'
import {activatePass,encodePass,passCommand,startPass,stepPass,tougeKey,verifyPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'

const index=14,down=tougeCourse(1,index),up=tougeCourse(-1,index),length=tougeLength
const close=(a,b,tolerance=1e-8)=>assert(Math.abs(a-b)<tolerance,`${a} != ${b}`)

test('Orbital Descent is the fifteenth ordinary Downhill card, not a City or network pose',()=>{
  const {name,id,pose,replay,layout,shared,number,previousLayout}=mountainRoute(index)
  assert.deepEqual({name,id,pose,replay,layout,shared,number,previousLayout},{
    name:'Orbital Descent',id:'ridge14',pose:null,replay:null,layout:orbitalDescent.revision,
    shared:false,number:'15',previousLayout:null
  })
  assert.equal(passes.length,mountainRoutes.length)
  assert.equal(passes[index][0],name)
  assert.equal(cityMountainRoutes.length,11)
  assert.equal(routeFromPose(index),undefined)
  assert.equal(poseFromReplay(15),0)
  assert.equal(down.id,'touge')
  assert.equal(down.halfWidth,8.6)
  assert.equal(down.length,2400)
  assert.equal(up.halfWidth,down.halfWidth)
  const card=mountainCard(index,passes[index][1],'unused')
  assert.equal(card.family,'orbital-descent')
  assert.match(card.subtitle,/Space station · Earthrise Causeway · 91 m/)
  assert.equal(card.line.split(' ')[0],'4.00,16.00')
  assert.equal(card.line.split(' ').at(-1),'116.00,16.00')
  assert.notEqual(tougeKey('attack',1,index),tougeKey('attack',1,13))
})

test('Orbital road is continuous, roller-free at race speed, and mirrored in uphill mode',()=>{
  const origin=down.point(0,0,{}),end=down.point(length,0,{})
  close(origin.y-end.y,orbitalDescent.vertical.drop)
  for(const sample of [down.grade,down.vertical,down.heading,down.curvature])close(sample(0),sample(length))
  let previous=origin,minGrade=Infinity,maxGrade=-Infinity,maxVertical=0,maxCurvature=0,minSegment=Infinity
  const chapters=new Set()
  for(let s=.5;s<=length;s+=.5){
    const p=down.point(s,0,{}),next=down.point(s+.5,0,{})
    const bend=down.curvature(s),grade=down.grade(s),vertical=down.vertical(s)
    const segment=Math.hypot(p.x-previous.x,p.z-previous.z)
    minSegment=Math.min(minSegment,segment);maxCurvature=Math.max(maxCurvature,Math.abs(bend))
    minGrade=Math.min(minGrade,grade);maxGrade=Math.max(maxGrade,grade);maxVertical=Math.max(maxVertical,Math.abs(vertical))
    assert(segment>.4999&&segment<.5001)
    assert(p.z<previous.z,'one coherent forward route without self-crossing folds')
    assert((next.y-p.y)<.045,'road elevation cannot have discontinuous steps')
    assert(!down.tunnel(s))
    if(s<length)chapters.add(down.section(s).name)
    const r=length-s
    close(up.station(r),s)
    close(up.heading(r)-Math.PI,down.heading(s))
    close(up.grade(r),-grade)
    close(up.curvature(r),-bend)
    close(up.vertical(r),vertical)
    assert.deepEqual(up.point(up.station(r),0,{}),p)
    previous=p
  }
  assert.equal(chapters.size,orbitalDescent.sections.length)
  assert.deepEqual([...chapters],orbitalDescent.sections.map(row=>row[1]))
  assert([24,980,2215].every(down.lookout))
  assert(maxCurvature>1/210&&maxCurvature<1/175)
  assert(minGrade<-.04&&minGrade>-.079&&maxGrade<.02)
  assert(maxVertical<.0017,'outer viaduct shoulders cannot act as launch ramps')
  console.log('orbital-descent geometry',JSON.stringify({minRadius:1/maxCurvature,minGrade,maxGrade,maxVertical,minSegment,chapters:chapters.size}))
})

test('three stock cars can drive either way using stock tyres and verify their own local attack tapes',()=>{
  const prior=passIndex
  const runs=[]
  try{
    selectPass(index)
    for(const direction of [1,-1])for(const variant of [0,1,29]){
      const car=new Drift(668,variant)
      assert(startPass(car,'attack',direction))
      assert.equal(car.course.index,index)
      assert(activatePass(car,{throttle:.6}))
      let command,maxLateral=0,maxAir=0,maxSpeed=0
      while(!car.pass.finished){
        if(car.pass.ticks%2===0)command=followRoad(car,car.course.curvature,22)
        car.step(stepSeconds,passCommand(car,command))
        stepPass(car)
        const p=car.player
        assert([p.s,p.x,p.v,p.airY,p.vx,p.yaw].every(Number.isFinite))
        maxLateral=Math.max(maxLateral,Math.abs(p.x));maxAir=Math.max(maxAir,p.airY);maxSpeed=Math.max(maxSpeed,telemetry(p).speed)
        assert(car.pass.ticks<17000)
      }
      assert.equal(car.hits,0)
      assert.equal(car.warps??0,0)
      assert.equal(maxAir,0)
      assert(maxLateral<2.1)
      const tape=encodePass(car)
      assert(verifyPass(tape,direction,index))
      assert(!verifyPass(tape,direction,13))
      assert(!verifyPass(tape,-direction,index))
      runs.push({direction,variant,ticks:car.pass.ticks,maxLateral,maxAir,maxSpeed})
    }
  }finally{selectPass(prior)}
  console.log('orbital-descent runs',JSON.stringify(runs))
})
