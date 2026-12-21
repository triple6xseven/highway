import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
// node tests/jump-authority-proof.mjs /path/to/checkout [--compare=/path/to/baseline.json]
// Route/headless physics controls only; no FPS, suspension comfort or camera claim.
const dir=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const compare=process.argv.find(arg=>arg.startsWith('--compare='))?.slice(10)
const root=resolve(dir||fileURLToPath(new URL('../',import.meta.url)))
const source=file=>import(pathToFileURL(resolve(root,'src',file)))
const [{City},{climbs,crest},{ramps,rampGrade,rampLevel},{ridgePoint,roadFloor,sampleRoad},
  {Arcade},{arcadeHeight},{Drift},{Race},{setupPass,startPass,activatePass,passCommand,stepPass,encodePass,verifyPass,tougeKey},
  {passes,tougeCourse,selectPass},{chooseDrive},{stepSeconds:dt}]=await Promise.all([
  'city/drive.js','city/climbs.js','city/atlas.js','city/ridge-road.js','arcade.js','arcade-track.js',
  'drift.js','race.js','touge-run.js','touge-track.js','physics/session.js','physics/version.js'].map(source))

const rounded=(x,d=5)=>+x.toFixed(d),none=Object.freeze({throttle:1})
const {followRoad}=await import(pathToFileURL(resolve(root,'tests/pilot.js')))
const recordFields=['score','chain','bestChain','hits','warps','combo','lastAward','collectedInSet','prisms','triples','cooldown']
function fields(obj){
  return Object.keys(obj??{}).sort().flatMap(k=>{
    const v=obj[k]
    if(typeof v==='number'){
      assert(Number.isFinite(v),k+' is not finite')
      return [[k,Object.is(v,-0)?'-0':v]]
    }
    return v===null||typeof v==='string'||typeof v==='boolean'?[[k,v]]:[]
  })
}
function addTick(sha,game,input){
  const p=game.player
  const nativeInputs=input===undefined?null:fields(input)
  const record=fields(Object.fromEntries(recordFields.map(key=>[key,game[key]])))
  const clock=[game.time,game.pass?.ticks??null,game.pass?.finished??null,game.pass?.invalid??null]
  if(Number.isFinite(clock[0])===false)assert.fail('game time not finite')
  // Values are serialized without rounding, in stable field order. String
  // encoding for negative zero preserves that distinction in the trace.
  const snapshot=[nativeInputs,fields(p),fields(p.dynamics),fields(game.judge),record,clock]
  sha.update(JSON.stringify(snapshot)).update('\n')
}

function trace(game,label,height,n=550,setup={},pilot=()=>none,renderGrade=null){
  const p=game.player
  const orient=()=>p.dynamics?.flightAngle??p.airPitch
  const snapshot=()=>({y:height(p),airY:p.airY,vY:p.airV,pitch:orient(),pose:[p.x,p.s,p.z],flight:p.flight??p.dynamics?.airTime??0,
    on:!!p.airborne,stop:p.landings,hits:game.hits??p.hits,v:p.v,quality:p.impact})
  let last=snapshot(),range=null,current,flight=[],airPairs=0,maxResidual=0,maxAng=0,maxPitchOffset=0,maxOffsetTick=0,lastOffset=0
  const trace=createHash('sha256')
  for(let i=0;i<n;i++){
    const input=pilot(p,i)
    game.step(dt,input)
    addTick(trace,game,input)
    current=snapshot()
    assert(Number.isFinite(current.y)&&Number.isFinite(current.pitch)&&Number.isFinite(current.vY),label)
    if(current.on&&(!last.on||current.flight<last.flight-.001)){
      if(range)flight.push(range)
      range={start:i,launchWorldSpeed:rounded(current.vY),launchPose:current.pose.map(x=>Number.isFinite(x)?rounded(x):null),
        launch:p.launch||'',min:current.airY,max:current.airY,worldHigh:current.y,maxResidual:0,maxAng:0,airPairs:0}
    }else if(last.on&&current.on&&!current.quality&&range){
      const error=(current.y-last.y)-(current.vY+last.vY)*.5*dt
      const angular=Math.abs(last.pitch-current.pitch)
      if(renderGrade){
        const offset=renderGrade(p.s)+p.airPitch-current.pitch
        if(airPairs)maxOffsetTick=Math.max(maxOffsetTick,Math.abs(offset-lastOffset))
        maxPitchOffset=Math.max(maxPitchOffset,Math.abs(offset))
        lastOffset=offset
      }
      maxResidual=Math.max(maxResidual,Math.abs(error))
      maxAng=Math.max(maxAng,angular)
      range.maxResidual=Math.max(range.maxResidual,Math.abs(error))
      range.maxAng=Math.max(range.maxAng,angular)
      range.min=Math.min(range.min,current.airY)
      range.max=Math.max(range.max,current.airY)
      range.worldHigh=Math.max(range.worldHigh,current.y)
      range.airPairs++;airPairs++
    }else if(last.on&&!current.on&&range){
      flight.push({...range,end:i,landWorldDy:rounded(current.y-last.y),landSpeed:rounded(current.v),
        landings:current.stop,groundGrade:p.grade??null})
      range=null
    }
    last=current
  }
  if(range)flight.push({...range,end:null})
  const useful=flight.filter(p=>p.airPairs>1)
  return {label,...setup,ticks:n,authoritySha256:trace.digest('hex'),airPairs,maxBallisticResidualM:maxResidual,maxAirPitchStepRad:maxAng,maxPitchOffset,maxOffsetTick,
    hits:current.hits,countedLandings:current.stop,flights:useful.map(x=>({...x,max:rounded(x.max),min:rounded(x.min),worldHigh:rounded(x.worldHigh)}))}
}
const how=p=>Number.isFinite(p.dynamics?.frontWheel)
function seedForward(p,v){
  p.v=v
  if(how(p)){
    p.dynamics.longitudinal=v
    p.dynamics.frontWheel=p.dynamics.rearWheel=v
  }
}
function findCrest(course){
  let s=200,curv=-Infinity
  for(let k=200;k<=2200;k+=.2){
    const c=-course.vertical(k)
    if(c>curv&&Math.abs(course.curvature(k))<.035){s=k;curv=c}
  }
  return {s,curv}
}
const rows=[]
for(const spot of ['glass','roofs','sunrise','long'])for(const variant of [0,1,4]){
  const game=new City(101,variant,'sport')
  game.travel(spot)
  rows.push(trace(game,'city '+spot,p=>p.altitude,2400,{variant}))
}
for(const variant of [0,1,4])for(const v of [32,48,59]){
  const g=new Arcade(23,variant,{seat:0,traffic:false})
  chooseDrive(g,'sport')
  const ramp=g.ramps[0]
  Object.assign(g.player,{s:ramp.s-ramp.length-2,x:ramp.x,altitude:arcadeHeight(ramp.s-ramp.length-2)})
  seedForward(g.player,v)
  const slopeAt=s=>Math.atan((arcadeHeight(s+1)-arcadeHeight(s-1))*.5)
  rows.push(trace(g,'arcade first ramp',p=>arcadeHeight(p.s)+p.airY,275,{variant,v},()=>none,slopeAt))
}
for(const truck of [false,true])for(const offset of [0,2.4,2.64]){
  const game=new Race(19,0,{seat:0,traffic:truck,lives:3})
  const ramp=game.ramps.find(r=>r.truck===truck&&(truck||r.x>0))
  Object.assign(game.player,{s:ramp.s-9,x:ramp.x+offset,v:54})
  rows.push(trace(game,'classic highway '+(truck?'moving carrier':'fixed ramp'),p=>p.airY,220,{truck,offset},()=>undefined))
}
for(const route of [0,1,4,8,10]){
  const d=new Drift(668,1)
  setupPass(d,1,{index:route})
  const {s,curv}=findCrest(d.course)
  d.player.s=s-3
  const v=Math.max(42,Math.sqrt(9.81*1.14/curv))
  seedForward(d.player,v)
  let heading=s0=>d.course.heading(s0)
  const steer=p=>({throttle:.65,steer:Math.max(-.75,Math.min(.75,-p.x*.23-p.yaw*1.4+(heading(p.s+5)-heading(p.s))*.60))})
  rows.push(trace(d,'standalone '+passes[route][0],p=>d.course.height(p.s)+p.airY,96,{route,v,s,curv},steer))
  const g=new City(101,1,'sport'),gate=climbs[route],point=ridgePoint(gate,crest-(s-3))
  point.azimuth+=Math.PI
  assert(g.travel(gate.id,0,point))
  seedForward(g.player,v)
  Object.assign(g.player,{mx:v*Math.sin(point.azimuth),mz:-v*Math.cos(point.azimuth)})
  const cohere=p=>{
    const ref=ridgePoint(gate,p.climb-4),ex=ref.x-p.x,ez=ref.z-p.z,err=Math.atan2(ex,-ez)-p.azimuth
    return {throttle:.65,steer:Math.max(-.75,Math.min(.75,Math.atan2(Math.sin(err),Math.cos(err))*2))}
  }
  rows.push(trace(g,'connected '+passes[route][0],p=>p.altitude,90,{route,v,s,curv},cohere))
}
function derivative(h,x,eps){return [(h(x+eps)-h(x-eps))/(2*eps),(h(x+eps)+h(x-eps)-2*h(x))/(eps*eps)]}
const controls={heightDerivativeAbsErr:0,curvatureDerivativeAbsErr:0,cityRidgeGradeDifference:0,discreteCityCrest:null,rampSlopeError:0,cityRampArtGap:0,arcadeRampArtGap:0}
for(let route=0;route<passes.length;route++){
  const g=climbs[route]
  for(const direction of [1,-1]){
    const c=tougeCourse(direction,route)
    for(let s=.081;s<2400;s+=.638){
      const [m,k]=derivative(c.height,s,.01)
      controls.heightDerivativeAbsErr=Math.max(controls.heightDerivativeAbsErr,Math.abs(m-c.grade(s)))
      controls.curvatureDerivativeAbsErr=Math.max(controls.curvatureDerivativeAbsErr,Math.abs(k-c.vertical(s)))
      if(g&&direction===1){
        const d=crest-s,city=sampleRoad(g,d,{})
        controls.cityRidgeGradeDifference=Math.max(controls.cityRidgeGradeDifference,Math.abs(city.grade+c.grade(s)))
      }
    }
  }
  if(!g)continue
  const ridgeHeight=d=>roadFloor(ridgePoint(g,d),{}).y
  for(let d=.65;d<23.9;d+=.25){
    const [,terrainCurvature]=derivative(ridgeHeight,d,.02),contact=roadFloor(ridgePoint(g,d),{})
    if(!controls.discreteCityCrest||Math.abs(terrainCurvature-contact.vertical)>controls.discreteCityCrest.diff)
      controls.discreteCityCrest={route,d,terrainCurvature,reported:contact.vertical,diff:Math.abs(terrainCurvature-contact.vertical)}
  }
}
for(const r of ramps){
  const dir=r.dir??1
  const direct=z=>rampLevel(r,z)
  for(let i=1;i<100;i++){
    const z=r.z+r.d*dir*i/100
    const [dv]=derivative(direct,z,.002)
    controls.rampSlopeError=Math.max(controls.rampSlopeError,Math.abs(dv-rampGrade(r,z)))
    // The visible top in city/blocks-view.js is 18 linear chords.
    const u=i*.18,j=Math.floor(u),t=u-j,step=r.d*dir/18
    const render=direct(r.z+j*step)*(1-t)+direct(r.z+(j+1)*step)*t
    controls.cityRampArtGap=Math.max(controls.cityRampArtGap,Math.abs(render-direct(z)))
  }
}
// The Arcade top spans one chord from foot to lip over real road (ramps.js).
// Analytic road below isolates chord approximation from the <=2m render sampling.
for(const seed of [1,19,23,377]){
  const g=new Arcade(seed,0,{traffic:false})
  for(let s=0;s<12000;s+=250){
    g.player.s=s
    g.updateRamps()
    for(const ramp of g.ramps)for(let f=.02;f<1;f+=.02){
      const roadAt=ramp.s-ramp.length+f*ramp.length
      const chord=arcadeHeight(ramp.s-ramp.length)*(1-f)+arcadeHeight(ramp.s)*f
      controls.arcadeRampArtGap=Math.max(controls.arcadeRampArtGap,Math.abs(arcadeHeight(roadAt)-chord))
    }
  }
}
const byCategory={}
for(const row of rows){
  const key=row.label.split(' ')[0]
  const group=byCategory[key]??={approaches:0,adjacentAirPairs:0,capturedFlights:0,countedLandings:0,
    maxBallisticResidualM:0,maxAirPitchStepRad:0,maxGradePitchOffsetRad:0,hits:0}
  group.approaches++
  group.adjacentAirPairs+=row.airPairs
  group.capturedFlights+=row.flights.length
  group.countedLandings+=row.countedLandings
  group.hits+=row.hits
  group.maxBallisticResidualM=Math.max(group.maxBallisticResidualM,row.maxBallisticResidualM)
  group.maxAirPitchStepRad=Math.max(group.maxAirPitchStepRad,row.maxAirPitchStepRad)
  group.maxGradePitchOffsetRad=Math.max(group.maxGradePitchOffsetRad,row.maxPitchOffset)
}
assert(controls.heightDerivativeAbsErr<.000001&&controls.curvatureDerivativeAbsErr<.000002)
assert(controls.rampSlopeError<1e-8)
assert(Object.values(byCategory).every(g=>g.adjacentAirPairs>100&&g.maxBallisticResidualM<1e-10),
  'No unexplained airborne altitude impulse between uninterrupted samples')
const timed=[]
for(const index of [1,8,9])for(const direction of [1,-1]){
  const game=new Drift(668,index%4)
  selectPass(index)
  assert(startPass(game,'attack',direction))
  assert(activatePass(game,{throttle:.6}))
  const trace=createHash('sha256')
  let command
  while(!game.pass.finished){
    assert(game.pass.ticks<22000,'Could not finish paired timed run')
    if(game.pass.ticks%2===0)command=followRoad(game,game.course.curvature,19)
    const input=passCommand(game,command)
    game.step(dt,input)
    stepPass(game)
    addTick(trace,game,input)
  }
  const packet=encodePass(game)
  assert(packet.length>0&&verifyPass(packet,direction,index),'Expected an authentic playable local tape')
  timed.push({index,direction,ticks:game.pass.ticks,hits:game.hits,key:tougeKey('attack',direction,index),
    authoritySha256:trace.digest('hex'),recordSha256:createHash('sha256').update(packet).digest('hex')})
}
const receipt=JSON.parse(JSON.stringify({dt,routes:rows,controls,byCategory,timed,
  totalRouteTicks:rows.reduce((n,r)=>n+r.ticks,0),totalTimedTicks:timed.reduce((n,r)=>n+r.ticks,0)}))
if(compare){
  const old=JSON.parse(await readFile(compare,'utf8'))
  assert.deepEqual(receipt,old,'Authoritative route samples differ')
}
console.log(JSON.stringify(receipt,null,2))
