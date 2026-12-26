import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {SourceTextModule,SyntheticModule} from 'node:vm'
import {mountainSampler,tougeLength} from '../src/touge-track.js'
import {mountainRoute,poseFromReplay,replayRouteCode,cityParkMatchesLayout} from '../src/mountain-contract.js'
import * as actualClimbs from '../src/city/climbs.js'
import * as actualRoad from '../src/city/ridge-road.js'
import * as actualArt from '../src/city/ridge-art.js'
import {wrap} from '../src/city/atlas.js'

// Geometry-only contract for a future native Orbital City road. No renderer
// FPS, competitive handling, leaderboard or real driving claims. Before a
// native route lands, this is a read-only witness against the exact adapter
// with an injected lookup; once it lands the real route MUST pass all checks.
// Run node --experimental-vm-modules tests/native-orbital-bank-contract.mjs
// Add --require-native when qualifying the completed implementation.
const index=14,pose=16,replay=19
const route=mountainRoute(index),sampler=mountainSampler(index)
const {approach,crest,sideAt}=actualClimbs
const folder=new URL('../src/city/',import.meta.url)
assert(sampler.banked,'the source road has a real lateral grade')
assert(Math.abs(sampler.bank(748))>.4)
const radius=8.6

async function injectGate(gate){
  const synthetic=ns=>new SyntheticModule(Object.keys(ns),function(){
    for(const key of Object.keys(ns))this.setExport(key,ns[key])
  })
  // Only the route lookup is hypothetical, not the bank or its meshes.
  // Never write a fake pose into the actual contract, cache, save or replay.
  const exports={...actualClimbs,climbs:[...actualClimbs.climbs,gate],
    ridgeOf:p=>p.ridge===gate.pose?gate:actualClimbs.ridgeOf(p)}
  if(actualClimbs.climbByIndex)exports.climbByIndex=i=>i===index?gate:actualClimbs.climbByIndex(i)
  const climbs=synthetic(exports)
  const road=new SourceTextModule(await readFile(new URL('ridge-road.js',folder),'utf8'),{identifier:'city-road'})
  await road.link(async spec=>spec==='./climbs.js'?climbs:synthetic(await import(new URL(spec,folder))))
  await road.evaluate()
  const art=new SourceTextModule(await readFile(new URL('ridge-art.js',folder),'utf8'),{identifier:'city-art'})
  await art.link(async spec=>spec==='./climbs.js'?climbs:spec==='./ridge-road.js'?road:synthetic(
    await (spec==='three'?import('three'):import(new URL(spec,folder)))))
  await art.evaluate()
  return {road:road.namespace,art:art.namespace}
}

// Independent reference: authored route point plus one rigid world anchor.
// City station increases uphill; the driver's City side is the negative of
// standalone downhill x. The world tangent reverses with mouth direction.
function reference(g,road,d,side){
  const a=road.ridgeAnchor(g),station=crest-d,x=-side
  const p=sampler.point(station,x,{})
  const q=sampler.surface(station,x,{},-1),theta=sampler.heading(station)
  const fx=-g.dir*Math.sin(theta),fz=g.dir*Math.cos(theta)
  const y=a.Y+q.y
  return {x:wrap(a.X+g.dir*p.x),z:wrap(a.Z+g.dir*p.z),y,altitude:y,ridge:g.pose,climb:d,
    azimuth:Math.atan2(fx,-fz),grade:q.grade,vertical:q.vertical,
    gx:fx*q.grade-fz*q.crossSlope,gz:fz*q.grade+fx*q.crossSlope}
}
const distance=(a,b)=>Math.hypot(wrap(a.x-b.x),wrap(a.z-b.z))
function meshStrip(art,g,d){
  const faces=[]
  const writer={quad:(a,b,c,e,_color,mode)=>{if(mode===11)faces.push([a.slice(),b.slice(),c.slice(),e.slice()])},box(){}}
  art.deck(writer,g,d,d+2)
  assert.equal(faces.length,1,'ordinary authored asphalt strip')
  return faces[0]
}
function measure(g,road,art){
  const m={samples:0,rejected:0,floor:0,point:0,pointXZ:0,gradient:0,vertical:0,station:0,
    mesh:0,meshXZ:0,offGridGradientFD:0}
  let witness
  function measurePoint(d,side,finiteDifference=false){
    const expected=reference(g,road,d,side)
    const actual=road.roadFloor({...expected},{}),point=road.ridgePoint(g,d,side)
    m.samples++
    if(!road.validLocation(expected))m.rejected++
    m.floor=Math.max(m.floor,Math.abs(actual.y-expected.y))
    m.point=Math.max(m.point,Math.abs(point.y-expected.y))
    m.pointXZ=Math.max(m.pointXZ,distance(point,expected))
    m.gradient=Math.max(m.gradient,Math.hypot(actual.gx-expected.gx,actual.gz-expected.gz))
    m.vertical=Math.max(m.vertical,Math.abs(actual.vertical-expected.vertical))
    m.station=Math.max(m.station,Math.abs(actual.d-d))
    if(finiteDifference){
      const h=.025
      const dx=(road.roadFloor({...expected,x:expected.x+h},{}).y-road.roadFloor({...expected,x:expected.x-h},{}).y)/(2*h)
      const dz=(road.roadFloor({...expected,z:expected.z+h},{}).y-road.roadFloor({...expected,z:expected.z-h},{}).y)/(2*h)
      m.offGridGradientFD=Math.max(m.offGridGradientFD,Math.hypot(actual.gx-dx,actual.gz-dz))
    }
    if(d===crest-748&&side===5)witness={s:748,d,side,expectedY:expected.y,actualY:actual.y,
      expectedGradient:[expected.gx,expected.gz],actualGradient:[actual.gx,actual.gz],accepted:road.validLocation(expected)}
  }
  for(let s=0;s<=tougeLength;s+=2){
    const d=crest-s,w=sideAt(d,g),edge=Math.min(w,radius)
    // Surface coordinates, not assertions about whether a particular car
    // can drive with its centre exactly at the physical rail.
    for(const side of [-edge,-5,-.79,0,.79,5,edge])measurePoint(d,side)
    if(d<crest){
      const nextWidth=sideAt(d+2,g)
      const expected=[reference(g,road,d,-w),reference(g,road,d+2,-nextWidth),
        reference(g,road,d+2,nextWidth),reference(g,road,d,w)]
      const rendered=meshStrip(art,g,d)
      for(let i=0;i<4;i++){
        m.mesh=Math.max(m.mesh,Math.abs(rendered[i][1]-.033-expected[i].y))
        m.meshXZ=Math.max(m.meshXZ,distance({x:rendered[i][0],z:rendered[i][2]},expected[i]))
      }
    }
  }
  // Existing City centres are interpolated 2m f32 rows. Cover arbitrary
  // stations and distinguish that bounded approximation from a missing bank.
  for(let s=.371;s<tougeLength;s+=.923){
    const d=crest-s,side=Math.sin(s*.37)*Math.min(.95*radius,sideAt(d,g)-.2)
    measurePoint(d,side,s>1&&s<tougeLength-1)
  }
  const joins=[]
  for(const d of [approach,crest])for(const side of [-2.4,2.4]){
    const a=road.ridgePoint(g,d-.001,side),b=road.ridgePoint(g,d+.001,side)
    joins.push(Math.abs(b.y-a.y))
  }
  return {...m,joinHeight:Math.max(...joins),witness}
}
function verify(m){
  assert(m.floor<.004,'local tyre height must follow banked surface at every lane')
  assert(m.point<.0002&&m.pointXZ<.008,'park/recover position must follow the actual deck')
  assert(m.gradient<.001,'the road gradient must contain longitudinal and lateral gravity')
  assert(m.vertical<.00001&&m.station<.003,'finite station/vertical approximation')
  assert(m.offGridGradientFD<.007,'normal agrees with independent world height differences')
  assert(m.mesh<.0002&&m.meshXZ<.001,'asphalt mesh follows the same banked wheel plane')
  assert(m.joinHeight<.0003,'flat approach and summit cap meet the authored route continuously')
  assert.equal(m.rejected,0,'legal surface poses must survive validation')
}
const live=actualClimbs.climbs.find(g=>g.index===index)
if(!live){
  assert(!process.argv.includes('--require-native'),'Orbital does not yet have a native City gate')
  for(const dir of [1,-1]){
    const gate={index,pose,x:-180,z:dir>0?135:225,dir,roadWidth:radius,name:'fixture only',ink:0x9fe5ff}
    const {road,art}=await injectGate(gate),result=measure(gate,road,art)
    const adapter=typeof road.ridgeSurface==='function'
    if(adapter)verify(result)
    console.log(JSON.stringify({native:false,adapter,dir,result,
      note:'Hypothetical mouth only; adapter parity does not establish a native City entry.'}))
  }
}else{
  assert.deepEqual([route.pose,route.replay,live.pose],[pose,replay,pose],'append-only IDs after Bassline')
  assert.equal(replayRouteCode(pose,0),replay)
  assert.equal(poseFromReplay(replay),pose)
  assert(cityParkMatchesLayout({ridge:pose,layout:route.layout}))
  assert(!cityParkMatchesLayout({ridge:pose,layout:route.layout-1}))
  const result=measure(live,actualRoad,actualArt)
  verify(result)
  // The actual mouth lookup must accept a real street-to-ridge crossing.
  const p={x:live.x,z:live.z+.5*live.dir,mx:0,mz:5*live.dir,
    altitude:actualRoad.mouthHeight(live,.5),airborne:false}
  assert.equal(actualRoad.enterRoad(p,live.z-.5*live.dir),live)
  assert.equal(p.ridge,pose)
  const {snapshot,readPose}=await import('../src/city/session.js')
  const low=reference(live,actualRoad,crest-748,5)
  assert(readPose(snapshot(low)),'banked lane survives City wire validation')
  console.log(JSON.stringify({native:true,dir:live.dir,result}))
}
