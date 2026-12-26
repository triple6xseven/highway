import {Drift} from './drift.js'
import {City} from './city/drive.js'
import {angle,wrap} from './city/atlas.js'
import {climbs,ridgeOf,crest} from './city/climbs.js'
import {ridgePoint} from './city/ridge-road.js'
import {startPass,activatePass,passCommand,stepPass} from './touge-run.js'
import {resetPassCar} from './ride-contact.js'
import {stepSeconds,TickClock} from './physics/version.js'
import {Pacer} from './graphics.js'
import {mobileRideDelta} from './mobile-frame-recovery.js'
import {scenario} from './remote-lab-protocol.js'

const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const emptyStorage={getItem:()=>null,setItem:()=>{throw Error('Lab storage write')}}
export function labCar(input){
  const cfg=scenario(input)
  if(!cfg)throw Error('Unknown test scenario')
  let race
  if(cfg.mode==='city'){
    race=new City(2412,0,'sport',null,{},null,null,null,emptyStorage)
    const gate=climbs.find(g=>g.index===cfg.route),pose=ridgePoint(gate,crest-cfg.station,0)
    pose.azimuth+=Math.PI
    if(!race.travel(gate.id,0,pose)||ridgeOf(race.player)!==gate||Math.abs(crest-race.player.climb-cfg.station)>.1)
      throw Error('City station unavailable')
  }else{
    race=new Drift(2412,0)
    if(!startPass(race,'practice',1,{index:cfg.route,preset:'sport'}))throw Error('Course unavailable')
    resetPassCar(race,true,0)
    race.player.s=cfg.station
    race.curvature=race.course.curvature(cfg.station)
  }
  if(race.player.v!==0||race.match||race.openLAN)throw Error('Invalid lab car')
  return race
}
export const stationOf=r=>r.city?crest-r.player.climb:r.player.s
export function labPilot(race,target=14){
  const p=race.player,d=p.dynamics
  if(!race.city){
    const k=race.course.curvature(p.s+5),turn=k*p.v*p.v-.92*p.x-2.9*p.vx
    const a=turn*race.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
    return {steer:clamp((a+(p.slip+.13*d.yawRate)*.65)/(race.setup.lock*scale),-1,1),
      throttle:clamp(.13+.5*(target-p.v)),brake:clamp(.3*(p.v-target-.25),0,.5)}
  }
  const gate=ridgeOf(p)
  if(!gate)throw Error('Left the test pass')
  const q=ridgePoint(gate,Math.max(-15,p.climb-5-.28*p.v),-2.15),dx=wrap(q.x-p.x),dz=wrap(q.z-p.z)
  const e=angle(Math.atan2(dx,-dz)-p.azimuth),v=p.v
  const wheel=Math.atan2(2*race.setup.wheelbase*Math.sin(e),Math.max(1.7,Math.hypot(dx,dz)))
  const scale=.86*(1-.91*v*v/(135+v*v))
  return {steer:clamp((wheel+.51*p.slip+.02*d.yawRate)/(race.setup.lock*scale),-1,1),
    throttle:clamp(.19+.44*(target-p.v)),brake:clamp(.45*(p.v-target-.35),0,.55)}
}
export function stepLab(r){
  const c=labPilot(r)
  if(r.pass)activatePass(r,c)
  r.step(stepSeconds,r.pass?passCommand(r,c):c)
  if(r.pass)stepPass(r)
  if(r.city&&!ridgeOf(r.player)||!r.player.alive||!Number.isFinite(stationOf(r)))throw Error('Test car left route')
}

// Bounded fixed-size histogram of actual submitted frame gaps. No GPU
// query, screenshots, per-frame network sends, or persistent ride records.
class Gaps{
  bins=new Uint32Array(501)
  count=0;total=0;long=0;peak=0
  add(ms){if(ms>=0&&Number.isFinite(ms)){this.count++;this.total+=ms;this.long+=+(ms>=50);this.peak=Math.max(this.peak,ms);this.bins[Math.min(500,Math.round(ms))]++}}
  pct(q){if(!this.count)return null;let n=0;for(let i=0;i<501;i++)if((n+=this.bins[i])>=Math.ceil(this.count*q))return i===500?'500+':i}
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
    passResident:r.passStream?.resident,passBuilt:r.passStream?.built}
}
export function createLabDrive({world,phone=false,settings,receipt,progress,status,build}){
  let race,cfg,interruptions=0,actualTicks=0,stage='idle',seq=0,last=0,drawAt=0,phaseAt=0,gaps,simGaps,submitGaps,simTotal=0,drawTotal=0,submits=0,startReport,layout,initialRevision,clock=new TickClock(),pacer=new Pacer(),nextProgress=0,idleTime=0,simSinceDraw=0
  function state(next){stage=next;status(next,cfg)}
  function reset(){
    race=labCar(cfg);clock=new TickClock();pacer=new Pacer()
    last=drawAt=phaseAt=nextProgress=idleTime=simSinceDraw=0;gaps=new Gaps();simGaps=new Gaps();submitGaps=new Gaps();simTotal=drawTotal=submits=0
    startReport=null;initialRevision=null;interruptions=actualTicks=0
  }
  function stop(reason='aborted'){
    if(stage!=='idle'&&seq)receipt(seq,'aborted',{reason,scenario:cfg,...(stage==='measuring'?{partial:gaps.report(),meters:Math.round(stationOf(race)-cfg.station),interruptions}:null)})
    race=null;cfg=null;seq=0;state('idle')
  }
  function apply(cmd){
    if(cmd.action==='status'){receipt(cmd.seq,'complete',{build,stage,scenario:cfg,...renderReceipt(world())});return}
    if(stage!=='idle'&&stage!=='ready'){receipt(cmd.seq,'rejected',{reason:'Test already running'});return}
    cfg=cmd.scenario;seq=cmd.seq
    try{reset();state(cmd.action==='prepare'?'preparing':'warming')}catch{race=null;state('idle');receipt(seq,'rejected',{reason:'Invalid test pose'});seq=0}
  }
  function draw(now){
    if(!race)return
    const w=world(),local=settings()
    if(!w||w.renderer.getContext().isContextLost()){stop('Graphics unavailable');return}
    if(!phaseAt)phaseAt=now
    const elapsed=now-phaseAt,dt=last?Math.max(0,(now-last)/1000):0
    last=now
    if(stage!=='ready'&&elapsed>60000){stop('Test timeout');return}
    if(stage==='measuring'&&layout!==innerWidth+'x'+innerHeight){stop('Viewport changed');return}
    if(race.city&&w.requestCityVisuals(6)!=='ready')return
    const simulation=performance.now()
    if(stage==='warming'||stage==='measuring'){
      const ticks=clock.add(phone?mobileRideDelta(race,dt):dt)
      if(ticks<0)interruptions++ // production TickClock drops an interrupted callback, but record its presentation gap
      try{for(let i=0;i<ticks&&stationOf(race)-cfg.station<220;i++){stepLab(race);actualTicks++}}catch{stop('Left the route');return}
      if(race.hits>0){stop('Collision in test');return}
    }
    simSinceDraw+=performance.now()-simulation;idleTime+=dt
    const fps=w.target,phoneCadence=phone&&local.target==='auto'&&!local.saver
    if(!pacer.due(now,fps||0,fps===30&&phoneCadence?w.widePassPacing?'wide':true:false))return
    w.adapt(Math.min(.15,Math.max(.0001,idleTime)),true,true,phoneCadence,pacer.callbackRate)
    const begin=performance.now(),sim=simSinceDraw,frame=w.renderer.info.render.frame
    w.draw(race,false,'chase',Math.min(.1,idleTime),0,false)
    idleTime=simSinceDraw=0
    if(w.renderer.info.render.frame<=frame)return
    const submit=performance.now()-begin
    if(stage==='preparing'){
      state('ready');receipt(seq,'complete',{build,scenario:cfg,station:stationOf(race),...renderReceipt(w)});seq=0;return
    }
    if(stage==='ready')return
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
          durationMs:Math.round(elapsed),...gaps.report(),averageSimPerDrawMs:Math.round(100*simTotal/submits)/100,averageSubmitMs:Math.round(100*drawTotal/submits)/100,p95SimMs:simGaps.pct(.95),p95SubmitMs:submitGaps.pct(.95),
          start:startReport,end:renderReceipt(w),adaptationChanged:initialRevision!==w.adaptationVersion,interruptions,hits:race.hits}
        receipt(seq,'complete',result);seq=0;state('ready')
      }
    }
  }
  return {apply,draw,stop,get stage(){return stage}}
}
