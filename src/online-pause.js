import {stepWeather} from './conditions.js'
import {stepSeconds} from './physics/version.js'

// A pause is a status of one seat. The match object also represents the
// primary remote car, so keep localAway and away distinct even in pairs.
export const pauseVersion=1
const graceMs=1250
export const freePause=m=>!!(m?.arcade||m?.city||m?.openLAN)
export const protectedDriver=(driver,now)=>driver.away||driver.safeUntil>now
export const protectedSelf=(match,now)=>match.localAway||match.localSafeUntil>now
export const ghostCoverage=(driver,now)=>driver.away ? .36 :
  driver.safeUntil>now?1-.56*(driver.safeUntil-now)/graceMs:1
export const parkedInput=Object.freeze({steer:0,throttle:0,brake:1,handbrake:0,nitro:false,boost:false})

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
    match.localSafeUntil=now+graceMs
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
  if(!!driver.away===m.away)return
  driver.away=m.away
  if(!m.away)driver.safeUntil=now+graceMs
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
