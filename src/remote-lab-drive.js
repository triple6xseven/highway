import {Drift} from './drift.js'
import {City} from './city/drive.js'
import {angle,wrap} from './city/atlas.js'
import {climbs,ridgeOf,crest} from './city/climbs.js'
import {ridgePoint} from './city/ridge-road.js'
import {startPass,activatePass,passCommand,stepPass} from './touge-run.js'
import {resetPassCar} from './ride-contact.js'
import {stepSeconds,TickClock} from './physics/version.js'
import {Pacer,ridePacingGuard} from './graphics.js'
import {mobileRideDelta} from './mobile-frame-recovery.js'
import {scenario,labSweepStations} from './remote-lab-protocol.js'
import {labManeuver} from './remote-lab-maneuvers.js'

const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const emptyStorage={getItem:()=>null,setItem:()=>{throw Error('Lab storage write')}}
const labOwners=new WeakMap()
// Accepted by the local fixture only. External selectors still use scenario().
function placeLabCar(race,cfg,station){
  if(race.city){
    const gate=climbs.find(g=>g.index===cfg.route),pose=ridgePoint(gate,crest-station,0)
    pose.azimuth+=Math.PI
    if(!race.travel(gate.id,0,pose)||ridgeOf(race.player)!==gate||Math.abs(crest-race.player.climb-station)>.1)
      throw Error('City station unavailable')
  }else{
    resetPassCar(race,true,0)
    race.player.s=station
    race.curvature=race.course.curvature(station)
  }
  if(race.player.v!==0||race.match||race.openLAN)throw Error('Invalid lab car')
}
export function labCar(input){
  const cfg=scenario(input)
  if(!cfg)throw Error('Unknown test scenario')
  const race=cfg.mode==='city'?new City(2412,0,'sport',null,{},null,null,null,emptyStorage):new Drift(2412,0)
  if(!race.city&&!startPass(race,'practice',1,{index:cfg.route,preset:'sport'}))throw Error('Course unavailable')
  placeLabCar(race,cfg,cfg.station)
  labOwners.set(race,cfg.route)
  return race
}
export const stationOf=r=>r.city?crest-r.player.climb:r.player.s
export function labPilot(race,target=14,out={},aim={}){
  const p=race.player,d=p.dynamics
  if(!race.city){
    const k=race.course.curvature(p.s+5),turn=k*p.v*p.v-.92*p.x-2.9*p.vx
    const a=turn*race.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
    out.steer=clamp((a+(p.slip+.13*d.yawRate)*.65)/(race.setup.lock*scale),-1,1)
    out.throttle=clamp(.13+.5*(target-p.v));out.brake=clamp(.3*(p.v-target-.25),0,.5);return out
  }
  const gate=ridgeOf(p)
  if(!gate)throw Error('Left the test pass')
  const q=ridgePoint(gate,Math.max(-15,p.climb-5-.28*p.v),-2.15,aim),dx=wrap(q.x-p.x),dz=wrap(q.z-p.z)
  const e=angle(Math.atan2(dx,-dz)-p.azimuth),v=p.v
  const wheel=Math.atan2(2*race.setup.wheelbase*Math.sin(e),Math.max(1.7,Math.hypot(dx,dz)))
  const scale=.86*(1-.91*v*v/(135+v*v))
  out.steer=clamp((wheel+.51*p.slip+.02*d.yawRate)/(race.setup.lock*scale),-1,1)
  out.throttle=clamp(.19+.44*(target-p.v));out.brake=clamp(.45*(p.v-target-.35),0,.55);return out
}
export function legalLabCar(r){
  const station=stationOf(r)
  const route=labOwners.get(r)
  return route!==undefined&&!r.match&&!r.openLAN&&(r.city?ridgeOf(r.player)?.index===route:r.course?.index===route)&&r.player.alive&&Number.isFinite(station)&&station>=0&&station<=2400
}
export function advanceLab(r,c){
  if(!legalLabCar(r))return false
  if(r.pass)activatePass(r,c)
  r.step(stepSeconds,r.pass?passCommand(r,c):c)
  if(r.pass)stepPass(r)
  return legalLabCar(r)
}
export function stepLab(r,scratch){
  if(!advanceLab(r,labPilot(r,14,scratch?.input,scratch?.aim)))throw Error('Test car left route')
}

// Bounded fixed-size histogram of actual submitted frame gaps. No GPU
// query, screenshots, per-frame network sends, or persistent ride records.
class Gaps{
  count=0;total=0;long=0;peak=0
  constructor(scale=1){this.scale=scale;this.bins=new Uint32Array(501)}
  add(ms){if(ms>=0&&Number.isFinite(ms)){this.count++;this.total+=ms;this.long+=+(ms>=50);this.peak=Math.max(this.peak,ms);this.bins[Math.min(500,Math.round(ms*this.scale))]++}}
  pct(q){if(!this.count)return null;let n=0;for(let i=0;i<501;i++)if((n+=this.bins[i])>=Math.ceil(this.count*q))return i===500?(500/this.scale)+'+':i/this.scale}
  report(){return {drawIntervals:this.count,fps:this.total?Math.round(10000*this.count/this.total)/10:null,
    p50Ms:this.pct(.5),p95Ms:this.pct(.95),p99Ms:this.pct(.99),peakMs:Math.round(this.peak),long50:this.long}}
}
function renderReceipt(world){
  const r=world.report()
  // Fixed allowlist: no user nick, exact private pose, IP, saved profile,
  // other apps, or arbitrary contents of the world report.
  return {resolution:r.resolution,viewport:r.renderViewport,quality:r.quality,graphicsPreset:r.graphicsPreset,
    effectiveAA:r.effectiveAA,samples:r.samples,adaptiveQuality:r.adaptiveQuality,loadLevel:r.loadLevel,targetFps:r.targetFps,
    pcTier:r.pcTier,pcEffects:r.pcEffects,pcExperimental:r.pcExperimental,drawDistance:r.drawDistance,
    orientation:innerWidth>=innerHeight?'landscape':'portrait',devicePixelRatio:globalThis.devicePixelRatio,
    deviceFamily:r.device?.ios?'iOS':r.device?.android?'Android':'Desktop or other',installed:globalThis.navigator?.standalone===true||globalThis.matchMedia?.('(display-mode: standalone)').matches===true,
    renderScale:r.renderScale,draws:r.draws,triangles:r.triangles,geometries:r.geometries,textures:r.textures,shaders:r.shaders,
    passResident:r.passStream?.resident,passBuilt:r.passStream?.built,passRetired:r.passStream?.retired??0,passReopened:r.passStream?.reopened??0}
}
// Five actual submitted frames per position: first render plus four
// opportunities for the existing streaming policy to warm or retire sections.
const sweepFrames=5
function sweepSample(world,station,cost){
  const r=world.report(),s=r.passStream??{}
  return [station,r.geometries??0,s.resident??0,s.built??0,s.retired??0,s.reopened??0,r.draws??0,r.triangles??0,Math.round(cost*100)/100]
}
export function createLabDrive({world,phone=false,deviceTier,quality=()=>null,settings,receipt,progress,status,build}){
  const scratch={input:{},aim:{}}
  let race,cfg,interruptions=0,actualTicks=0,stage='idle',seq=0,last=0,drawAt=0,phaseAt=0,gaps,simGaps,submitGaps,simTotal=0,drawTotal=0,submits=0,startReport,layout,initialRevision,clock=new TickClock(),pacer=new Pacer(),nextProgress=0,idleTime=0,simSinceDraw=0,sweepRows=[],sweepIndex=0,sweepDraws=0,sweepCost=0,callbackGaps,adaptGaps,skipped=0,unsubmitted=0,cityWaits=0,maneuver=null
  function state(next){stage=next;status(next,cfg)}
  function reset(){
    race=labCar(cfg);clock=new TickClock();pacer=new Pacer()
    last=drawAt=phaseAt=nextProgress=idleTime=simSinceDraw=0;gaps=new Gaps();simGaps=new Gaps(10);submitGaps=new Gaps(10);callbackGaps=new Gaps();adaptGaps=new Gaps(10);skipped=unsubmitted=cityWaits=0;simTotal=drawTotal=submits=0
    startReport=null;initialRevision=null;interruptions=actualTicks=0;maneuver=null
  }
  function stop(reason='aborted'){
    if(stage!=='idle'&&seq)receipt(seq,'aborted',{reason,scenario:cfg,...(stage==='measuring'?{partial:gaps.report(),meters:Math.round(stationOf(race)-cfg.station),interruptions}:stage==='sweeping'?{completedStations:sweepRows.length}:stage==='maneuver'&&maneuver?{build,isolated:true,interruptions,...maneuver.report(reason)}:null)})
    race=null;cfg=null;seq=0;maneuver=null;state('idle')
  }
  function apply(cmd){
    if(cmd.action==='status'){receipt(cmd.seq,'complete',{build,stage,scenario:cfg,station:race?stationOf(race):null,speedMs:race?.player?.v??null,...renderReceipt(world())});return}
    if(stage!=='idle'&&stage!=='ready'){receipt(cmd.seq,'rejected',{reason:'Test already running'});return}
    if(cmd.action==='manual'){
      // A manual burst continues only a prepared, disposable legal pose.
      // Idle or different-route requests cannot implicitly teleport or move.
      if(stage!=='ready'||!race||!legalLabCar(race)||!cfg||cfg.mode!==cmd.scenario.mode||cfg.route!==cmd.scenario.route||cfg.station!==cmd.scenario.station){receipt(cmd.seq,'rejected',{reason:'Teleport to the selected test section first'});return}
      seq=cmd.seq;clock=new TickClock();pacer=new Pacer();last=drawAt=phaseAt=nextProgress=idleTime=simSinceDraw=0;interruptions=0
      layout=innerWidth+'x'+innerHeight;initialRevision=world().adaptationVersion;maneuver=labManeuver(cmd,race,stationOf);state('maneuver');return
    }
    cfg=cmd.scenario;seq=cmd.seq
    try{reset();sweepRows=[];sweepIndex=sweepDraws=sweepCost=0;layout=innerWidth+'x'+innerHeight;initialRevision=world().adaptationVersion;if(cmd.action==='physics')maneuver=labManeuver(cmd,race,stationOf);state(cmd.action==='prepare'?'preparing':cmd.action==='sweep'?'sweeping':cmd.action==='physics'?'maneuver':'warming')}catch{race=null;state('idle');receipt(seq,'rejected',{reason:'Invalid test pose'});seq=0}
  }
  function draw(now){
    if(!race)return
    const w=world(),local=settings()
    if(!w||w.renderer.getContext().isContextLost()){stop('Graphics unavailable');return}
    if(!phaseAt)phaseAt=now
    const elapsed=now-phaseAt,dt=last?Math.max(0,(now-last)/1000):0
    last=now
    if(stage!=='ready'&&elapsed>(stage==='sweeping'?90000:stage==='maneuver'?maneuver.wallLimit:60000)){stop('Test timeout');return}
    if((stage==='measuring'||stage==='sweeping'||stage==='maneuver')&&layout!==innerWidth+'x'+innerHeight){stop('Viewport changed');return}
    const measuring=stage==='measuring'
    if(measuring&&dt>0)callbackGaps.add(dt*1000)
    if(race.city&&w.requestCityVisuals(6)!=='ready'){if(measuring)cityWaits++;return}
    const simulation=performance.now()
    if(stage==='maneuver'){
      const ticks=clock.add(phone?mobileRideDelta(race,dt):dt)
      if(ticks<0){interruptions++;stop('Interrupted maneuver clock');return}
      for(let i=0;i<ticks&&!maneuver.done;i++)maneuver.step(target=>labPilot(race,target,scratch.input,scratch.aim),c=>advanceLab(race,c))
      if(maneuver.done&&maneuver.reason){stop(maneuver.reason);return}
    }else if(stage==='warming'||stage==='measuring'){
      const ticks=clock.add(phone?mobileRideDelta(race,dt):dt)
      if(ticks<0)interruptions++ // production TickClock drops an interrupted callback, but record its presentation gap
      try{for(let i=0;i<ticks&&stationOf(race)-cfg.station<220;i++){stepLab(race,scratch);actualTicks++}}catch{stop('Left the route');return}
      if(race.hits>0){stop('Collision in test');return}
    }
    simSinceDraw+=performance.now()-simulation;idleTime+=Math.max(.0001,Math.min(.1,dt||1/60))
    const fps=w.target,phoneCadence=phone&&local.target==='auto'&&!local.saver
    const compactAuto=phoneCadence&&deviceTier==='compact'&&quality()==='auto'&&w.requestedTarget===30
    if(!pacer.due(now,fps||0,ridePacingGuard(fps,phoneCadence,w.widePassPacing,compactAuto,phone&&local.saver))){if(measuring)skipped++;return}
    const adaptAt=measuring?performance.now():0
    w.adapt(Math.min(.15,Math.max(.0001,idleTime)),true,true,phoneCadence,pacer.callbackRate)
    const begin=performance.now(),sim=simSinceDraw,frame=w.renderer.info.render.frame
    if(measuring)adaptGaps.add(begin-adaptAt)
    w.draw(race,false,'chase',Math.min(.1,idleTime),0,false)
    idleTime=simSinceDraw=0
    if(w.renderer.info.render.frame<=frame){if(measuring)unsubmitted++;return}
    const submit=performance.now()-begin
    if(stage==='preparing'){
      state('ready');receipt(seq,'complete',{build,scenario:cfg,station:stationOf(race),...renderReceipt(w)});seq=0;return
    }
    if(stage==='ready')return
    if(stage==='maneuver'){
      if(now>=nextProgress){nextProgress=now+1000;progress(seq,{meters:Math.round(stationOf(race)-cfg.station),ticks:maneuver.ticks,total:maneuver.total,phase:maneuver.name})}
      if(maneuver.done){receipt(seq,'complete',{build,scenario:cfg,isolated:true,...maneuver.report(),wallMs:Math.round(elapsed),interruptions,adaptationChanged:initialRevision!==w.adaptationVersion});seq=0;maneuver=null;state('ready')}
      return
    }
    if(stage==='sweeping'){
      sweepCost+=submit
      if(++sweepDraws<sweepFrames)return
      const station=labSweepStations[sweepIndex]
      if(Math.abs(stationOf(race)-station)>.1){stop('Sweep pose mismatch');return}
      if(!startReport)startReport=renderReceipt(w)
      sweepRows.push(sweepSample(w,station,sweepCost/sweepDraws))
      progress(seq,{station,completed:sweepRows.length,total:labSweepStations.length})
      if(++sweepIndex===labSweepStations.length){
        const lastForward=sweepRows[11],final=sweepRows.at(-1),first=sweepRows[0]
        receipt(seq,'complete',{build,scenario:cfg,isolated:true,kind:'residency-sweep',durationMs:Math.round(elapsed),framesPerStation:sweepFrames,
          columns:['stationM','rendererGeometries','cpuSections','built','retiredSections','reopenedSections','draws','triangles','averageSubmitMs'],rows:sweepRows,
          retiredDelta:final[4]-first[4],reopenedDelta:final[5]-first[5],revisitBuildDelta:final[3]-lastForward[3],
          start:startReport,end:renderReceipt(w),adaptationChanged:initialRevision!==w.adaptationVersion})
        seq=0;state('ready');return
      }
      try{placeLabCar(race,cfg,labSweepStations[sweepIndex])}catch{stop('Sweep pose unavailable');return}
      sweepDraws=sweepCost=0;return
    }
    if(stage==='warming'&&stationOf(race)-cfg.station>=220){
      reset();state('measuring');layout=innerWidth+'x'+innerHeight;return
    }
    if(stage==='measuring'){
      if(!startReport){startReport=renderReceipt(w);initialRevision=w.adaptationVersion}
      if(drawAt)gaps.add(now-drawAt)
      drawAt=now;simTotal+=sim;drawTotal+=submit;submits++;simGaps.add(sim);submitGaps.add(submit)
      if(now>=nextProgress){nextProgress=now+1000;progress(seq,{meters:Math.round(stationOf(race)-cfg.station),fps:gaps.report().fps})}
      if(stationOf(race)-cfg.station>=220){
        const result={build,scenario:cfg,isolated:true,warmup:true,ticks:actualTicks,meters:Math.round((stationOf(race)-cfg.station)*100)/100,
          durationMs:Math.round(elapsed),...gaps.report(),callbackRate:callbackGaps.report().fps,callbackIntervals:callbackGaps.count,callbackP95Ms:callbackGaps.pct(.95),pacerSkips:skipped,cityPreparationWaits:cityWaits,unsubmittedFrames:unsubmitted,p95AdaptMs:adaptGaps.pct(.95),averageSimPerDrawMs:Math.round(100*simTotal/submits)/100,averageSubmitMs:Math.round(100*drawTotal/submits)/100,p95SimMs:simGaps.pct(.95),p95SubmitMs:submitGaps.pct(.95),
          start:startReport,end:renderReceipt(w),adaptationChanged:initialRevision!==w.adaptationVersion,interruptions,hits:race.hits}
        receipt(seq,'complete',result);seq=0;state('ready')
      }
    }
  }
  return {apply,draw,stop,get stage(){return stage}}
}
