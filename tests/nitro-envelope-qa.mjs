import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const identical=process.argv.includes('--expect-identical-physics')
const arg=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const root=resolve(arg('root')??fileURLToPath(new URL('../',import.meta.url)))
const source=name=>import(pathToFileURL(resolve(root,'src/'+name+'.js')).href)
const [{City},{climbs},{ridgePoint},{elevation,angle,wrap},{DriveCamera}]=await Promise.all(
  ['city/drive','city/climbs','city/ridge-road','city/atlas','drive-camera'].map(source))
const gate=climbs.find(g=>g.name==='Last Aurora')
const dt=1/120,windowTicks=6
const round=(x,n=3)=>Number.isFinite(x)?+x.toFixed(n):null
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))
const cityName='Asterion City';const lastName='Last Aurora City summit'
const lanes=[
  {id:'sport-street',place:cityName,car:0,handling:'sport',warm:1.55},
  {id:'adrenaline-street',place:cityName,car:2,handling:'adrenaline',warm:1.55},
  {id:'sport-last-aurora',place:lastName,car:0,handling:'sport',warm:.07,mountain:true}
]
const cases=[]
for(const lane of lanes){
  cases.push({...lane,id:lane.id+'-button/full',throttle:1,hold:.65})
  cases.push({...lane,id:lane.id+'-button/part',throttle:.48,hold:.65})
  if(!lane.mountain)cases.push({...lane,id:lane.id+'-deplete',throttle:1,hold:4.65,deplete:true})
}
const outline=cases.filter(x=>!arg('case')||x.id.startsWith(arg('case')))
assert(outline.length)
const reports=[]
for(const c of outline){
  const nitro=simulate(c,true),control=simulate(c,false)
  const withJet=measure(c,nitro,control)
  reports.push(withJet)
}
const baseline=arg('baseline')?JSON.parse(await readFile(arg('baseline'),'utf8')):null
const differences=baseline?reports.flatMap(after=>{
  const before=baseline.reports.find(b=>b.id===after.id)
  if(!before)return []
  return [{id:after.id,onset30Ms:[before.rise.t30ms,after.rise.t30ms],onset90Ms:[before.rise.t90ms,after.rise.t90ms],
    extra50msJerk:[before.onset.peakExtraJerk,after.onset.peakExtraJerk],extra50msAccel:[before.onset.peakExtraAccel,after.onset.peakExtraAccel],
    onsetShift:[before.onset.shift,after.onset.shift],fade90Ms:[before.fade.t90ms,after.fade.t90ms],
    tail50msJerk:[before.exit.peakExtraJerk,after.exit.peakExtraJerk],boostExitSpeed:[before.end.boostKmh,after.end.boostKmh],
    depletionTicks:[before.deplete?.tick??null,after.deplete?.tick??null]}]
}):undefined
console.log(JSON.stringify({reports,differences},null,2))
if(identical){
  assert(baseline,'--expect-identical-physics requires --baseline=report.json')
  for(const sample of reports){
    const old=baseline.reports.find(r=>r.id===sample.id)
    assert(old?.physicalDigest,'Baseline missing raw physics digest for '+sample.id)
    assert.deepEqual(sample.physicalDigest,old.physicalDigest,sample.id+' changed fixed-step plant output')
  }
  console.error('MATCH: each fixed-step physics trace (boost and control) is identical; camera reported separately')
}
function digest(sim){
  const data=sim.rows.map(({mount,quiet,...physical})=>physical)
  return createHash('sha256').update(JSON.stringify(data)).digest('hex')
}

function create(c){
  const g=new City(1,c.car,c.handling)
  if(c.mountain)assert(g.startRidge(gate,1),'The real City summit entry was not available')
  else assert(g.travel('drift',0,{x:-480,z:220,altitude:elevation(-480,220),azimuth:0}))
  return g
}
function steer(g){
  const p=g.player,q=ridgePoint(gate,p.climb-5-.19*p.v,-2.45)
  const dx=wrap(q.x-p.x),dz=wrap(q.z-p.z)
  const error=angle(Math.atan2(dx,-dz)-p.azimuth),v=p.v
  const steerAngle=Math.atan2(2*g.setup.wheelbase*Math.sin(error),Math.max(1.7,Math.hypot(dx,dz)))
  const scale=.86*(1-.91*v*v/(135+v*v))
  return clamp((steerAngle+.51*p.slip+.02*p.dynamics.yawRate)/(g.setup.lock*scale),-1,1)
}
function simulate(c,withNitro){
  const g=create(c),p=g.player,mount=new DriveCamera(),quiet=new DriveCamera()
  const warm=Math.ceil(c.warm/dt),hold=Math.ceil(c.hold/dt),after=Math.round(.65/dt),rows=[]
  const start=-warm
  for(let n=start;n<hold+after;n++){
    const button=n>=0&&n<hold&&withNitro
    const oldV=p.v
    // Identical stock drive until the button reaches the shipping physics.
    // Always hold the same physical gas input in the independent control.
    // City controls intentionally force full gas while nitro is held.
    g.step(dt,{steer:c.mountain?steer(g):0,throttle:c.throttle,brake:0,nitro:button})
    if(n%2===0){
      mount.advance(p,2*dt,true,n===start,true)
      quiet.advance(p,2*dt,false,n===start,true)
    }
    rows.push({n,button,v:p.v,nitro:p.nitro,tank:p.tank,empty:p.empty,throttle:p.boost,
      gear:p.gear,shift:p.shift,accel:(p.v-oldV)/dt,hits:g.hits,props:g.streets.total,air:!!p.airborne,alive:p.alive,
      x:p.x,z:p.z,ridge:p.ridge,pitch:p.pitch,grade:p.grade,
      mount:{x:mount.x,y:mount.y,z:mount.z,pitch:mount.pitch,roll:mount.roll},
      quiet:{x:quiet.x,y:quiet.y,z:quiet.z,pitch:quiet.pitch,roll:quiet.roll}})
  }
  return {rows,zero:warm,hold,mode:c.place,car:g.setup.name}
}
function at(r,n){return r.rows[n+r.zero]}
function eventTime(r,from,to,yes){
  for(let n=from;n<to;n++)if(yes(at(r,n)))return (n-from+1)*dt*1000
  return null
}
function measure(c,boost,base){
  const {hold}=boost
  const length=boost.rows.length-boost.zero
  const chk=both=>both.rows.filter(a=>a.hits||a.props||!a.alive||c.mountain&&!a.ridge)
  assert.deepEqual(chk(boost),[],c.id+' encounters a collision, leaves summit or dies while boosted')
  assert.deepEqual(chk(base),[],c.id+' encounters a collision, leaves summit or dies in matched control')
    const firstDry=boost.rows.find(a=>a.empty&&a.tank===0&&a.n>=0)
  if(c.deplete){
    assert(firstDry&&firstDry.n<hold,'Tank never ran dry while held in '+c.id)
    assert(boost.rows.every(a=>a.n<firstDry.n||a.n>=hold||(a.tank===0&&a.empty)),
      c.id+' refill/re-arm began while the same press was held')
  }else assert(!firstDry,c.id+' unexpectedly exhausted its fresh tank on a brief hold')
  const exit=firstDry?firstDry.n+1:hold
  const releaseEnergy=at(boost,exit-1).nitro
  const fullAt=level=>round(eventTime(boost,0,Math.min(hold,exit),a=>a.nitro>=level),1)
  const fadeBy=fraction=>round(eventTime(boost,exit,length,a=>a.nitro<=releaseEnergy*(1-fraction)),1)
  const rise={first:round(at(boost,0).nitro),t20ms:fullAt(.2),t30ms:fullAt(.3),t50ms:fullAt(.5),t90ms:fullAt(.9)}
  const fade={afterFirst:round(at(boost,exit).nitro),t50ms:fadeBy(.5),t90ms:fadeBy(.9)}
  assert(rise.t50ms>0&&rise.t90ms<620&&rise.t90ms>rise.t50ms,c.id+' never reaches a useful stable boost')
  assert(fade.t50ms>0&&fade.t90ms<650&&fade.t90ms>fade.t50ms,c.id+' release either stuck or instant')
  const oneBurst=boost.rows.filter((a,i,r)=>a.n>=0&&a.nitro>.2&&r[i-1]?.nitro<=.2)
  assert.equal(oneBurst.length,1,c.id+' repeated ignition inside one held command')

  function accel(sim,n){return (at(sim,n).v-at(sim,n-windowTicks).v)/(windowTicks*dt)}
  // A shift can complete between the acceleration window's endpoints.
  // Read every fixed tick in both branches. A steady but different gear
  // is a confound as well; exclude those windows from the onset score.
  function interrupted(n){
    for(let t=n-2*windowTicks;t<=n;t++){
      const a=at(boost,t),b=at(base,t)
      if(a.shift>0||b.shift>0||a.gear!==b.gear||a.air||b.air)return true
      if(t>n-2*windowTicks&&(a.gear!==at(boost,t-1).gear||b.gear!==at(base,t-1).gear))return true
    }
    return false
  }
  function stats(from,until){
    const hits=[]
    let shifted=false,air=false,head=0,body=0,pitch=0,roll=0,quiet=0,maxThrottle=0,peakRawJerk=0,peakBoostedJerk=0,peakControlJerk=0
    for(let n=from;n<Math.min(until,length);n++){
      const a=at(boost,n),b=at(base,n)
      shifted||=!!(a.gear!==b.gear||a.shift||b.shift)
      air||=a.air||b.air
      maxThrottle=Math.max(maxThrottle,a.throttle-b.throttle)
      head=Math.max(head,Math.hypot(a.mount.x-b.mount.x,a.mount.y-b.mount.y,a.mount.z-b.mount.z))
      body=Math.max(body,Math.abs(a.pitch-b.pitch))
      pitch=Math.max(pitch,Math.abs(a.mount.pitch-b.mount.pitch))
      roll=Math.max(roll,Math.abs(a.mount.roll-b.mount.roll))
      quiet=Math.max(quiet,Math.hypot(a.quiet.x-b.quiet.x,a.quiet.y-b.quiet.y,a.quiet.z-b.quiet.z))
      if(n>=-boost.zero+2*windowTicks){
        const A=accel(boost,n)-accel(base,n),prevA=accel(boost,n-windowTicks)-accel(base,n-windowTicks)
        if(!interrupted(n)){
          hits.push([A,(A-prevA)/(windowTicks*dt)])
          peakBoostedJerk=Math.max(peakBoostedJerk,Math.abs((accel(boost,n)-accel(boost,n-windowTicks))/(windowTicks*dt)))
          peakControlJerk=Math.max(peakControlJerk,Math.abs((accel(base,n)-accel(base,n-windowTicks))/(windowTicks*dt)))
        }
        peakRawJerk=Math.max(peakRawJerk,Math.abs((A-prevA)/(windowTicks*dt)))
      }
    }
    return {peakExtraAccel:round(Math.max(...hits.map(x=>Math.abs(x[0]))),2),
      peakExtraJerk:round(Math.max(...hits.map(x=>Math.abs(x[1]))),2),peakAllJerk:round(peakRawJerk,2),
      peakBoostedJerk:round(peakBoostedJerk,2),peakControlJerk:round(peakControlJerk,2),
      shift:shifted,air,nonShiftSamples:hits.length,forcedGasDelta:round(maxThrottle,2),
      cameraTranslationCm:round(100*head,2),cameraPitchDeg:round(pitch*180/Math.PI,3),
      cameraRollDeg:round(roll*180/Math.PI,3),bodyPitchDeg:round(body*180/Math.PI,3),reducedCameraTranslationCm:round(quiet,3)}
  }
  const onset=stats(0,Math.round(.24/dt)),tail=stats(exit,exit+Math.round(.34/dt))
  const end=at(boost,exit-1),comparison=at(base,exit-1)
  return {id:c.id,mode:c.place,car:boost.car,handling:c.handling,inputThrottle:c.throttle,
    physicalDigest:{boost:digest(boost),control:digest(base)},
    start:{kmh:round(at(boost,-1).v*3.6,2),gear:at(boost,-1).gear,
      x:round(at(boost,-1).x,2),z:round(at(boost,-1).z,2)},rise,fade,onset,exit:tail,
    end:{boostKmh:round(end.v*3.6,2),controlKmh:round(comparison.v*3.6,2),tank:round(end.tank)},
    deplete:firstDry?{tick:firstDry.n+1,ms:round(1000*(firstDry.n+1)*dt,1),rearmAfterRelease:!boost.rows.at(-1).empty}:null}
}
