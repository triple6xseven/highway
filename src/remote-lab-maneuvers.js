import {stepSeconds} from './physics/version.js'

// All physics programs are authored here, not transmitted as executable
// code or an unbounded sequence. Every phase has a finite 120 Hz budget.
const warm={name:'accelerate',ticks:420,target:14}
const recover={name:'recover',ticks:240,target:10}
const programs=Object.freeze({
  brake:[warm,{name:'full-brake',ticks:180,target:0,throttle:0,brake:1},{name:'settle',ticks:120,target:0,throttle:0,brake:.3}],
  slalom:[warm,{name:'left',ticks:42,target:12,steer:-.20},{name:'right',ticks:42,target:12,steer:.20},{name:'left',ticks:42,target:12,steer:-.20},{name:'right',ticks:42,target:12,steer:.20},recover],
  drift:[warm,{name:'handbrake-turn',ticks:60,target:12,steer:.38,throttle:.65,brake:0,handbrake:1},{name:'balance',ticks:90,target:12,steer:-.13,throttle:.4,handbrake:0},recover],
  'city-drift':[warm,{name:'handbrake-turn',ticks:48,target:12,steer:.65,throttle:.65,brake:0,handbrake:1},{name:'balance',ticks:60,target:12,steer:-.20,throttle:.4,handbrake:0},{...recover,safeRecovery:true}],
  pulse:[warm,...Array.from({length:6},(_,i)=>({name:i%2?'release':'pedal-pulse',ticks:30,target:12,throttle:i%2?0:1,brake:i%2?.65:0})),recover]
})
const abs=n=>Math.abs(Number.isFinite(n)?n:0),round=n=>Math.round(n*1000)/1000
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const heave=p=>Number.isFinite(p.dynamics?.deflection??p.strut)?(p.dynamics?.deflection??p.strut):0
function snapshot(p,out={}){out.speedMs=round(Math.max(0,Number.isFinite(p.v)?p.v:0));out.slipRad=round(abs(p.slip));out.rollRad=round(abs(p.roll));out.pitchRad=round(abs(p.pitch));out.suspensionM=round(abs(heave(p)));out.airborne=!!p.airborne;return out}
function phaseStats(phase,p){return {name:phase.name,plannedTicks:phase.ticks,ticks:0,start:snapshot(p),end:snapshot(p),lastHeave:heave(p),prevHeave:heave(p),peakHeaveStep:0,peakHeaveSecond:0,peakSpeed:0,peakSlip:0,peakRoll:0,peakPitch:0,peakSuspension:0,peakYawRate:0,peakAx:0,peakAy:0,driftTicks:0,airborneTicks:0,hits:0}}
function record(row,p,hits){
  const d=p.dynamics??{}
  row.ticks++;row.peakSpeed=Math.max(row.peakSpeed,abs(p.v));row.peakSlip=Math.max(row.peakSlip,abs(p.slip));row.peakRoll=Math.max(row.peakRoll,abs(p.roll));row.peakPitch=Math.max(row.peakPitch,abs(p.pitch));row.peakSuspension=Math.max(row.peakSuspension,abs(d.deflection??p.strut));row.peakYawRate=Math.max(row.peakYawRate,abs(d.yawRate));row.peakAx=Math.max(row.peakAx,abs(d.ax));row.peakAy=Math.max(row.peakAy,abs(d.ay));row.driftTicks+=+(abs(p.slip)>.20&&abs(p.v)>5&&!p.airborne);row.airborneTicks+=+!!p.airborne;row.hits+=hits;snapshot(p,row.end)
  const h=heave(p);row.peakHeaveStep=Math.max(row.peakHeaveStep,Math.abs(h-row.lastHeave));if(row.ticks>=2)row.peakHeaveSecond=Math.max(row.peakHeaveSecond,Math.abs(h-2*row.lastHeave+row.prevHeave));row.prevHeave=row.lastHeave;row.lastHeave=h
}
function receiptRow(row){
  const {driftTicks,airborneTicks,lastHeave,prevHeave,...rest}=row
  for(const key of ['peakSpeed','peakSlip','peakRoll','peakPitch','peakSuspension','peakYawRate','peakAx','peakAy'])rest[key]=round(rest[key])
  rest.peakHeaveStep=Math.round(rest.peakHeaveStep*1e6)/1e6;rest.peakHeaveSecond=Math.round(rest.peakHeaveSecond*1e6)/1e6
  return {...rest,driftSeconds:round(driftTicks*stepSeconds),airborneSeconds:round(airborneTicks*stepSeconds)}
}
export function labManeuver(cmd,race,station){
  const manual=cmd.action==='manual',phases=manual?[{name:'manual',ticks:Math.round(cmd.durationMs/1000/stepSeconds),control:cmd.control}]:programs[cmd.test]
  if(!phases)return null
  const total=phases.reduce((n,p)=>n+p.ticks,0),rows=[],input={steer:0,throttle:0,brake:0,handbrake:0}
  let index=0,done=false,reason='',ticks=0,phase=phases[index],row=phaseStats(phase,race.player),start=station(race),hitCount=race.hits??0
  rows.push(row)
  return {
    get ticks(){return ticks},get total(){return total},get done(){return done},get reason(){return reason},get name(){return phase.name},get wallLimit(){return total*stepSeconds*4000+3000},
    step(pilot,advance){
      if(done)return
      if(manual)Object.assign(input,phase.control)
      else{
        const slipping=phase.safeRecovery&&abs(race.player.slip)>.5
        const c=pilot(slipping?6:phase.target)
        input.steer=limit(c.steer+(phase.steer??0),-1,1);input.throttle=phase.throttle??c.throttle;input.brake=phase.brake??c.brake;input.handbrake=phase.handbrake??0
        if(slipping){input.throttle=0;input.brake=Math.max(input.brake,.25)}
      }
      let legal=false
      try{legal=advance(input)}catch{reason='Simulation failed';done=true;return}
      ticks++;const hits=race.hits??0
      record(row,race.player,Math.max(0,hits-hitCount));hitCount=hits
      if(!legal||row.hits>0){reason=legal?'Collision':'Left legal test area';done=true;return}
      if(row.ticks===phase.ticks){
        if(++index===phases.length){done=true;return}
        phase=phases[index];row=phaseStats(phase,race.player);rows.push(row)
      }
    },
    report(extraReason=''){
      const phases=rows.map(receiptRow),outcome=extraReason||reason||(done?'complete':'partial')
      const observedSideslipSeconds=round(rows.reduce((n,r)=>n+r.driftTicks,0)*stepSeconds)
      const controlledDrift=(cmd.test==='drift'||cmd.test==='city-drift')?outcome==='complete'&&observedSideslipSeconds>=.15&&Math.max(...phases.map(p=>p.peakSlip))<.9&&phases.at(-1).end.slipRad<.18&&phases.at(-1).end.speedMs>5:undefined
      return {kind:manual?'manual-drive':'physics-test',test:manual?'manual':cmd.test,plannedTicks:total,actualTicks:ticks,simSeconds:round(ticks*stepSeconds),
        startM:round(start),endM:round(station(race)),meters:round(station(race)-start),outcome,observedSideslipSeconds,controlledDrift,phases}
    }
  }
}
