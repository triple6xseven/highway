import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import assert from 'node:assert/strict'
import orbitalDescent from '../src/course-design/orbital-descent.js'
import {cityMountainRoutes,mountainRoute,mountainRoutes,passStorageKey,poseFromReplay,routeFromPose} from '../src/mountain-contract.js'
import {mountainCard} from '../src/mountain-cards.js'
import {mountainRibbon,mountainSampler,passes,passIndex,selectPass,tougeCourse,tougeHalfWidth,tougeLength} from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'
import {Drift} from '../src/drift.js'
import {telemetry} from '../src/physics/telemetry.js'
import {stepSeconds} from '../src/physics/version.js'
import {activatePass,encodePass,passCommand,startPass,stepPass,tougeKey,verifyPass} from '../src/touge-run.js'
import {followRoad} from './pilot.js'

const index=14,down=tougeCourse(1,index),up=tougeCourse(-1,index),length=tougeLength
const close=(a,b,tolerance=1e-8)=>assert(Math.abs(a-b)<tolerance,`${a} != ${b}`)

test('Orbital Descent preserves the fifteenth Downhill card and gains an independent City pose',()=>{
  const {name,id,pose,replay,layout,shared,number,previousLayout}=mountainRoute(index)
  assert.deepEqual({name,id,pose,replay,layout,shared,number,previousLayout},{
    name:'Orbital Descent',id:'ridge14',pose:16,replay:19,layout:orbitalDescent.revision,
    shared:false,number:'15',previousLayout:1
  })
  assert.equal(passes.length,mountainRoutes.length)
  assert.equal(passes[index][0],name)
  assert.equal(cityMountainRoutes.length,16)
  assert.equal(routeFromPose(index)?.id,'ridge13')
  assert.equal(routeFromPose(pose),mountainRoute(index))
  assert.equal(poseFromReplay(replay),pose)
  assert.equal(poseFromReplay(15),12)
  assert.equal(down.id,'touge')
  assert(down.banked&&up.banked)
  assert(mountainRoutes.slice(0,index).every(({index:i})=>!tougeCourse(1,i).banked))
  assert.equal(down.halfWidth,8.6)
  assert.equal(down.length,2400)
  assert.equal(up.halfWidth,down.halfWidth)
  const card=mountainCard(index,passes[index][1],'unused')
  assert.equal(card.family,'orbital-descent')
  assert.equal(card.subtitle,'Mag-clamp viaduct · Banked turns · 108 m')
  assert.equal(card.line.split(' ')[0],'4.00,16.00')
  assert.equal(card.line.split(' ').at(-1),'116.00,16.00')
  assert.match(tougeKey('attack',1,index),/pass14\.layout2\.attack\.1$/)
  assert.equal(passStorageKey('time','clear','standard',index),'highway.time.layout2/clear/standard/14')
  assert.equal(passStorageKey('time','clear','standard',index,true),'highway.time/clear/standard/14')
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
    assert(Math.abs(next.y-p.y)<.045,'road elevation cannot have discontinuous steps')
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
  assert(maxCurvature>1/105&&maxCurvature<1/80)
  assert(minGrade<-.04&&minGrade>-.085&&maxGrade<-.02)
  assert(maxVertical<.0017,'outer viaduct shoulders cannot act as launch ramps')
  console.log('orbital-descent geometry',JSON.stringify({minRadius:1/maxCurvature,minGrade,maxGrade,maxVertical,minSegment,chapters:chapters.size}))
})

test('real wheel contacts and deck shoulders follow a smooth bidirectional crossfall',()=>{
  const base=mountainSampler(index),at=(c,s,x)=>c.point(c.station(s),c.direction*x,{})
  const swatch=[...orbitalDescent.headings,...orbitalDescent.bank].map(([s])=>s)
  const stations=[...new Set([...swatch.flatMap(s=>[s-.01,s,s+.01]),...Array.from({length:301},(_,i)=>i*8)])].sort((a,b)=>a-b)
  const wheels=[-.79,.79],axles=[-1.24,1.24],d0={},d1={},d2={},r={}
  const h=.025,degree=180/Math.PI
  let bankMin=Infinity,bankMax=-Infinity,outerGrade=0,big=0,aligned=0,maxGradeErr=0,maxVerticalErr=0
  for(const s of stations){
    const a=down.bank(s),k=down.curvature(s)
    bankMin=Math.min(bankMin,a);bankMax=Math.max(bankMax,a)
    if(Math.abs(k)>.003&&Math.abs(a)>.15){big++;if(a*k<0)aligned++}
    for(const [d,x] of [...axles.flatMap(d=>wheels.map(x=>[d,x])),[0,-down.halfWidth],[0,down.halfWidth]]){
      const station=s+d
      down.surface(station,x,d0)
      up.surface(length-station,-x,r)
      const p=at(down,station,x),lo=at(down,station-h,x),hi=at(down,station+h,x)
      close(d0.y,p.y)
      close(r.y,p.y)
      close(r.bank,-d0.bank)
      close(r.grade,-d0.grade)
      close(r.vertical,d0.vertical)
      close(r.twist,d0.twist)
      close(r.nx,-d0.nx);close(r.nz,-d0.nz);close(r.ny,d0.ny)
      close(Math.hypot(d0.nx,d0.ny,d0.nz),1)
      close(d0.nx+d0.ny*d0.crossSlope,0)
      close(d0.nz+d0.ny*d0.grade,0)
      close(d0.bank,base.bank(station))
      const arc=Math.hypot(hi.x-lo.x,hi.z-lo.z)
      const observedGrade=(hi.y-lo.y)/arc
      const prior=down.surface(station-h,x,d1),next=down.surface(station+h,x,d2)
      const measuredVertical=(next.grade-prior.grade)/arc
      const measuredTwist=(next.crossSlope-prior.crossSlope)/arc
      maxGradeErr=Math.max(maxGradeErr,Math.abs(observedGrade-d0.grade))
      maxVerticalErr=Math.max(maxVerticalErr,Math.abs(measuredVertical-d0.vertical))
      close(measuredTwist,d0.twist,.00001)
      assert(d0.ny>.9&&d0.ny<=1,'deck must not invert')
      outerGrade=Math.max(outerGrade,Math.abs(d0.grade))
    }
  }
  assert(bankMin*degree< -23&&bankMax*degree>23)
  assert(Math.max(-bankMin,bankMax)*degree<25)
  assert(aligned===big&&big>90)
  assert(outerGrade<.14)
  assert(maxGradeErr<.00015&&maxVerticalErr<.00008)
  for(const travel of [0,length]){
    for(const x of [-down.halfWidth,down.halfWidth]){
      const before=down.surface(travel-.0001,x,d1),after=down.surface(travel+.0001,x,d2)
      close(before.bank,0);close(after.bank,0)
      close(before.y,after.y,.00003)
      close(before.ny,after.ny,.00001)
    }
  }
  console.log('orbital-descent deck contact',JSON.stringify({samples:stations.length*6,bankMinDeg:bankMin*degree,bankMaxDeg:bankMax*degree,outerGrade,aligned,maxGradeErr,maxVerticalErr}))
})

test('fixed-deck bands and the rolling WASM ribbon use the same Orbital wheel height',async()=>{
  const bytes=await readFile(new URL('../public/road.wasm',import.meta.url))
  const {instance:{exports:wasm}}=await WebAssembly.instantiate(bytes)
  const columns=wasm.columns(),rows=wasm.rows()
  const raw=new Float32Array(wasm.memory.buffer,wasm.update(0,0),columns*rows*5)
  const strip=mountainRibbon(raw,columns,rows,true)
  const scene=new Scene(),prepare=makeTouge(scene,{valleyRange:{value:300}},null,index)
  let compared=0
  try{
    for(const first of [240,600,1320,1680,2040]){
      const section=prepare.prepare(first+60,0,index)
      assert(section)
      const mesh=section.children[0].geometry.attributes.position
      for(let d=0;d<=120;d+=2)for(const side of [-1,1]){
        const v=d+(side>0?1:0),x=side*5.27*down.halfWidth/5.2
        close(mesh.getY(v),down.surface(first+d,x,{}).y-.19,.000016)
      }
      for(const course of [down,up])for(const rear of [false,true]){
        const s=course.direction===1?first+60:length-(first+60)
        strip.update(s,course,rear)
        const origin=course.height(s)
        for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
          const d=(row-16)*(rear?-2:2),j=row*columns+col,x=strip.uv[2*j]*course.halfWidth/tougeHalfWidth
          const contact=course.surface(s+d,x,{}).y-origin
          close(strip.vertices[3*j+1],contact+strip.uv[2*j+1],.000003)
          close(strip.at(d,x,new Vector3()).y,contact)
          compared++
        }
      }
    }
  }finally{prepare.release()}
  console.log('orbital-descent rolling ribbon',JSON.stringify({compared}))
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
      const oldLayout={...JSON.parse(tape),layout:1}
      assert(!verifyPass(JSON.stringify(oldLayout),direction,index),'old flat-route tapes cannot be read with new banked geometry')
      assert(!verifyPass(tape,direction,13))
      assert(!verifyPass(tape,-direction,index))
      runs.push({direction,variant,ticks:car.pass.ticks,maxLateral,maxAir,maxSpeed})
    }
  }finally{selectPass(prior)}
  console.log('orbital-descent runs',JSON.stringify(runs))
})
