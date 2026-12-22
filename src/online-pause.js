import {stepWeather} from './conditions.js'
import {stepSeconds} from './physics/version.js'

// A pause is a status of one seat. The match object also represents the
// primary remote car, so keep localAway and away distinct even in pairs.
export const pauseVersion=1
const graceMs=1250
export const freePause=m=>!!(m?.arcade||m?.city||m?.openLAN)
// Open road and street cruising do not depend on a second player's
// clock. A timed duel, ranked ridge or other competitive mode still does.
export const peerSilenceMs=10000
// A local rendering stall should not park an untimed Free Roam driver.
// Manual rooms do not populate race.openLAN, but match.arcade identifies
// the same untimed road mode. Trial and ranked clocks keep the old policy.
export function mayDropDriveTime(race){
  return (!race.match||race.city||race.openLAN||race.match.arcade===true)&&
    !race.trial&&(!race.pass||race.pass.event==='practice')
}
const openCruise=(m,g)=>!!(m?.openLAN&&g?.match===m&&!g.trial&&
  (m.arcade||m.city&&!g.player.ridge&&!m.battle?.running&&!g.arena?.active))

export function peerSilenceAction(age,hidden,m,g){
  if(!hidden&&age>30000)return 'close'
  if(age<=peerSilenceMs||!m||m.finished||m.localAway)return null
  return openCruise(m,g)?'warn':'pause'
}

// Traffic arriving after silence can include a late impact before the new
// pose. Reuse normal resume contact grace, but never touch local input,
// manual pause, clock or scores. Protect both seats on a split client.
export function guardRoamReturn(m,g,now){
  if(!openCruise(m,g)||m.finished)return
  for(const seat of [m,g.companion?.match]){
    if(!seat)continue
    seat.localSafeUntil=Math.max(seat.localSafeUntil||0,now+graceMs)
    if(seat.contact?.pending)seat.contact.pending=null
  }
}
export const protectedDriver=(driver,now)=>driver.away||driver.safeUntil>now
export const protectedSelf=(match,now)=>match.localAway||match.localSafeUntil>now
export const ghostCoverage=(driver,now)=>driver.away ? .36 :
  driver.safeUntil>now?1-.56*(driver.safeUntil-now)/graceMs:1
export const parkedInput=Object.freeze({steer:0,throttle:0,brake:1,handbrake:0,nitro:false,boost:false})

// Reliable channels still refuse new entries while their local queue is busy.
// Keep only the latest state of each sender, and retry only the destinations
// that have not accepted it. This is a queue-admission retry, not a wire ACK.
export function awayDelivery(currentMatch,destinations,{
  later=(fn,ms)=>setTimeout(fn,ms),clear=handle=>clearTimeout(handle)
}={}){
  let owner=null,timer=null
  const pending=new Map()
  const owns=m=>!!m&&owner===m&&currentMatch()===m&&!m.finished
  function stop(){
    if(timer){clear(timer.handle);timer=null}
  }
  function cancel(){
    owner=null
    pending.clear()
    stop()
  }
  function deliver(job){
    const {match,except,packet,targets}=job
    for(const send of targets){
      // A transport close or room change can run inside send().
      if(!owns(match)||pending.get(except)!==job)return
      if(send(packet)===true)targets.delete(send)
    }
    if(!targets.size&&pending.get(except)===job)pending.delete(except)
  }
  function schedule(){
    if(!owns(owner)){cancel();return}
    if(!pending.size){stop();return}
    if(timer)return
    const attempt=timer={}
    attempt.handle=later(()=>{
      if(timer!==attempt)return
      timer=null
      for(const job of [...pending.values()])deliver(job)
      schedule()
    },250)
  }
  // A shared handling change is accepted only while the host is away.
  // Admit its prerequisite to every ordered link before the change itself.
  function flushLocalPause(match){
    if(!owns(match)||!match.localAway)return false
    const seq=match.awaySeq,job=pending.get(undefined)
    if(job){deliver(job);schedule()}
    return owns(match)&&match.localAway&&match.awaySeq===seq&&!pending.has(undefined)
  }
  return {cancel,flushLocalPause,send(packet,except){
    const match=currentMatch()
    if(!match||match.finished||match.id!==packet.id)return
    if(match!==owner){cancel();owner=match}
    const job={match,packet,except,targets:new Set(destinations(except))}
    pending.set(except,job)
    deliver(job)
    schedule()
  }}
}

export function setAway(match,race,away,send,now){
  if(!match||match.finished||!!match.localAway===away)return
  match.resumePending=false
  match.localAway=away
  match.awayTick=now
  match.lastSend=-Infinity
  match.awaySeq=(match.awaySeq||0)+1
  if(match.contact?.pending)match.contact.pending=null
  if(away){
    match.draft=null
    match.linkTime=0
    if(freePause(match)){
      race.events?.reset(race)
      race.line?.reset(race.player)
      race.resetChain?.()
      if(match.arcade){
        race.combo=race.comboTime=0
        race.multiplier=1
      }
    }
  }else{
    // Resuming shortly after Recover must not shorten its contact protection.
    match.localSafeUntil=Math.max(match.localSafeUntil||0,now+graceMs)
    if(match.arcade)match.checkReentry=true
  }
  send({type:'away',version:pauseVersion,id:match.id,away,seq:match.awaySeq})
}

// Guests may change only their own status. The host relays authenticated
// seat numbers, never arbitrary client fields or a client protection period.
export function receiveAway(match,m,from,relay,now){
  if(!match||match.finished||m.id!==match.id||m.version!==pauseVersion||
     typeof m.away!=='boolean'||!Number.isSafeInteger(m.seq)||m.seq<1||m.seq>1e8)return
  const seat=match.host?from:m.via??0
  if(!Number.isInteger(seat)||seat<0||seat>3)return
  const driver=match.drivers?match.drivers.find(d=>d.remoteSeat===seat):
    seat===(match.host?1:0)?match:null
  if(!driver||m.seq<=(driver.remoteAwaySeq||0))return
  driver.remoteAwaySeq=m.seq
  if(!!driver.away!==m.away){
    driver.away=m.away
    if(!m.away)driver.safeUntil=now+graceMs
  }
  // Another guest may still have the older revision even when our state
  // already equals this one. Refresh the relay without repeating grace.
  if(match.host&&match.extras?.length)
    relay({type:'away',version:pauseVersion,id:match.id,away:m.away,seq:m.seq,via:seat},seat)
}

// Free rides park the pose. Only the traffic and weather clocks advance.
// Races keep their normal simulation and collisions with the world. The
// tandem stream must still account for every tick on both devices.
export function idleDrive(race,clock,now,flush=false){
  const m=race.match
  if(!m?.localAway||m.finished||m.paused)return
  const from=Math.max(m.awayTick,m.goAt||0)
  const elapsed=(now-from)*.001
  const free=freePause(m)
  if(elapsed<0||!flush&&elapsed<(free&&!m.extras?.length ? .10 : .014))return
  m.awayTick=now
  if(free){
    race.time+=elapsed
    stepWeather(race)
    m.contact?.step?.(race,m,now) // Other members of a crew can still touch.
  }else if(!m.mine?.done){
    // Retain time debt across late callbacks without an unbounded update.
    // OS background suspension remains subject to the transport timeout.
    const dt=Math.min(.25,elapsed)
    m.awayTick=from+dt*1000
    const ticks=clock.add(dt)
    for(let i=0;i<ticks&&race.player.alive&&!m.mine?.done;i++){
      if(m.mountain)m.advance(race,parkedInput)
      else{
        const before=race.score
        race.step(stepSeconds,parkedInput)
        if(m.drift){race.score=before;race.resetChain()}
        if(m.rules.length>0&&race.player.s>=m.rules.length)break
      }
    }
  }
  m.update(race,Math.min(elapsed,.12),now)
  return !free&&!m.mine?.done&&now-m.awayTick>8
}
