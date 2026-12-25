import { clamp } from './assists.js'
import { hasCatchRules } from './version.js'

// The judge observes the simulation. It never writes to the car or its inputs.
// Only numbers and booleans are stored so a saved chain can resume mid-corner.
export function createJudge(p) {
  return {
    s:p.s, x:p.x, slip:p.slip, side:0, rejoin:false, neutral:false, held:0, lockout:0,
    reason:0, until:0, smooth:0, clean:0, cleanSectors:0, sectorDrift:0,
    sideDistance:0, arc:0, arcs:0, clipped:false, clips:0, transitionAt:-1
  }
}

const reasons=['','Hold angle','Smooth slide','Apex line','Clip zone','Rail proximity','Clean sector','Transition','Chain lost','Straighten up','Hold the line','Rejoin cleanly']
export function driftFeedback(race) {
  const j=race.judge
  return j && race.time<=j.until ? reasons[j.reason]||'' : ''
}

function explain(race,reason,duration) {
  const j=race.judge
  if(j.reason>reason && race.time<j.until)return
  j.reason=reason
  j.until=race.time+duration
}

function breakChain(race,reason) {
  const j=race.judge
  if(race.direction || race.entry || race.drifting)race.resetChain()
  j.held=j.side=j.sideDistance=j.sectorDrift=j.clean=j.arcs=0
  j.clipped=j.neutral=false
  j.transitionAt=-1
  if(reason)explain(race,reason,.6)
}

const corridor={min:0,max:0,lane:0}
export function scoreDrift(race,dt,hitRail=false,landing=null,angularProof=false) {
  const p=race.player,d=p.dynamics,j=race.judge
  const ds=p.s-j.s, dx=p.x-j.x, angle=Math.abs(p.slip)
  const rawDelta=p.slip-j.slip
  // Slip is canonical on a circle. The same 2-degree physical motion at
  // the ±pi seam must not become a 358-degree fraudulent pose jump.
  // Non-canonical injected values must still fail the original gate.
  const circular=hasCatchRules(race.surface?.version)&&Math.abs(p.slip)<=Math.PI&&Math.abs(j.slip)<=Math.PI
  const delta=circular?(rawDelta>Math.PI?rawDelta-2*Math.PI:rawDelta< -Math.PI?rawDelta+2*Math.PI:rawDelta):rawDelta
  j.s=p.s
  j.x=p.x
  j.slip=p.slip
  const k=race.curvature
  const advance=ds*(1-k*p.x)
  const touched=hasCatchRules(race.surface?.version)&&landing!=null
  const contactProof=touched&&!hitRail&&landing.s===p.s&&landing.x===p.x&&
    Number.isFinite(landing.v)&&Number.isFinite(landing.vx)
  const expectedV=contactProof?landing.v:p.v,expectedVX=contactProof?landing.vx:p.vx
  const angularWitness=hasCatchRules(race.surface?.version)&&angularProof===true
  const plausible=dt>0 && dt<=.05 && advance>=0 &&
    Math.abs(advance-expectedV*dt)<.018+dt*dt*60 && Math.abs(dx-expectedVX*dt)<.018+dt*dt*60 &&
    (Math.abs(delta)<.03+dt*6 || angularWitness) && Math.abs(Math.atan2(p.vx,p.v)-p.heading)<.012 &&
    Math.cos(p.yaw-p.heading-p.slip)>.99992
  if(!plausible || race.cooldown>0 || !p.alive || p.airborne || touched || (angularWitness&&Math.abs(delta)>=.03+dt*6) || d.recovering ||
     angle>1.08 || Math.abs(d.yawRate)>3.6 || p.v<5 || Math.abs(p.heading)>.65) {
    // Side impacts project the car onto the rail after integration. The
    // normal impulse can change pose discontinuously, never forward progress.
    const impact=hitRail && ds>=0 && ds<=dt*155 && Math.abs(dx)<dt*155+.2
    if(!plausible && !impact){j.lockout=.8;j.rejoin=true}
    breakChain(race,race.cooldown>0?8:!plausible?11:angle>1.08||d.recovering?9:0)
    return
  }
  j.lockout=Math.max(0,j.lockout-dt)
  if(angle<.07)j.rejoin=false
  if(j.lockout || j.rejoin)return
  const sign=Math.sign(p.slip)
  const natural=angle>.145 && angle<1 && -d.rearSlip*sign>.082 && d.rearLoad>0 &&
    d.longitudinal>6 && Math.abs(p.heading)<.51 && p.v>10 && advance>dt*8
  if(angle<.07)j.neutral=true
  if(j.side!==sign || !natural) {
    j.side=sign
    race.entry=0
  }
  // Score only a sustained slide. A flick across zero by itself is not a link.
  race.entry=natural?race.entry+dt:0
  race.drifting=race.entry>=.125
  if(!race.drifting) {
    if(natural)explain(race,1,.25)
    if(race.direction && (race.grace-=dt)<=0)breakChain(race,0)
    return
  }
  let bonus=0
  if(race.direction && sign!==race.direction) {
    if(j.neutral && j.held>=.16 && j.sideDistance>=2.4 && race.grace>.15) {
      race.links++
      race.switches++
      j.transitionAt=race.time
      bonus+=Math.round(45+45*clamp(race.grace/1.6,0,1))
      explain(race,7,.82)
    }else{
      breakChain(race,0)
      return
    }
    j.held=j.sideDistance=0
    j.clipped=false
  }
  race.direction=sign
  j.neutral=false
  race.grace=1.6
  j.held+=dt
  j.sideDistance+=advance
  race.comboTime+=dt
  race.multiplier=Math.min(5,1+race.links+Math.floor(race.comboTime/2.5))

  const extent=Math.abs(Math.cos(p.yaw))+2.16*Math.abs(Math.sin(p.yaw))
  let width=race.course?.halfWidth??8.4,across=p.x
  if(race.course?.divided){
    const {min,max}=race.course.corridorBounds(p.s,p.x,corridor)
    width=(max-min)*.5
    across=p.x-(min+max)*.5
  }
  const margin=width-Math.abs(across)-extent
  const aligned=k*sign>.004
  const onLine=aligned && across*sign>.23*width
  if(aligned && j.arc!==sign) {
    j.arc=sign
    j.arcs++
    j.clipped=false
  }
  const clip=onLine && k*sign>.011 && margin>.28 && margin<1.6
  if(clip && !j.clipped) {
    j.clipped=true
    j.clips++
    bonus+=75
    explain(race,4,.78)
  }
  const rail=margin>.20 && margin<.84 && Math.abs(p.vx)<2.1
  j.clean+=advance
  j.sectorDrift+=dt
  if(j.clean>=36 && j.sectorDrift>=1) {
    j.clean=j.sectorDrift=0
    j.cleanSectors++
    bonus+=110
    explain(race,6,.86)
  }
  const stable=1-clamp(Math.abs(delta)/dt/1.7,0,1)
  j.smooth+=(stable-j.smooth)*Math.min(1,dt*11)
  const control=clamp(1-Math.max(0,angle-.68)*2.8,.12,1)
  const quality=1+(aligned?.14:0)+(onLine?.16:0)+(rail?.20:0)+.20*j.smooth
  const credit=advance*(3+15*Math.min(angle,.68))*quality*control
  race.points+=(credit+bonus)*race.multiplier
  const total=Math.floor(race.points)
  race.chain+=total-race.score
  race.score=total
  race.bestChain=Math.max(race.bestChain,race.chain)
  if(rail)explain(race,5,.36)
  else if(onLine)explain(race,3,.32)
  else if(j.smooth>.65)explain(race,2,.25)
  else explain(race,1,.20)
}

export function validJudge(state) {
  const j=state.judge
  return j && j.s===state.player.s && j.x===state.player.x && j.slip===state.player.slip &&
    [-1,0,1].includes(j.side) && [-1,0,1].includes(j.arc) &&
    Number.isInteger(j.reason) && j.reason>=0 && j.reason<reasons.length &&
    j.smooth>=0 && j.smooth<=1 && j.lockout>=0 && j.lockout<=.8 &&
    [j.held,j.sideDistance,j.clean,j.sectorDrift,state.comboTime,state.entry].every(n=>n>=0) &&
    [j.clips,j.cleanSectors,j.arcs,state.switches,state.links,state.chain,state.bestChain].every(n=>Number.isSafeInteger(n)&&n>=0) &&
    state.chain<=state.bestChain && state.bestChain<=state.score && state.points>=0 &&
    state.links<=state.switches && state.grace<=1.6 && j.held<=state.comboTime
}
