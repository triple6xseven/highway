import { travelLimit } from './physics/version.js'
import { warpGap } from './arcade.js'

// Cabin signals go through the seated host. The owner chooses and reserves
// catch-up locations, and the receiving device checks the lane again.
const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=0x7fffffff
const fresh=(driver,now)=>!driver.away&&driver.previous&&now-driver.lastReceived<650
const active=(race,match)=>race.match===match&&match.arcade&&!match.finished&&!match.paused
const available=(car,race)=>car&&car.s<=race.time*travelLimit(race.match?.rules?.physics)+200&&car.s>=0&&car.s<4e6
const message=(match,kind,seq)=>({type:'convoy',id:match.id,kind,seq})

export function convoy(match,{send,spread,direct,current,notify,horn,arrived}){
  let seq=0,pending=null,requestAt=-Infinity,roll=-Infinity
  const received=new Int32Array(4),lastHorn=new Float64Array(4).fill(-Infinity)
  const reservations=new Map()
  const lookup=seat=>match.drivers.find(link=>link.remoteSeat===seat)
  function honk(seat){
    const now=performance.now()
    const other=seat===match.seat?null:lookup(seat)
    if(seat!==match.seat&&!other||now-lastHorn[seat]<1000)return false
    lastHorn[seat]=now
    const gap=other?Math.abs(other.remote.s-current().player.s):0
    if(gap<95){
      horn(1/(1+gap*.056))
      if(other)notify(other.friend.nick+'   ·   Beep beep',900)
    }
    return true
  }
  function allocate(seat,request){
    const race=current(),now=performance.now()
    const caller=seat===0?null:lookup(seat)
    if(seat!==0&&(!caller||!fresh(caller,now)))return false
    const p=caller?caller.previous.car:race.player
    let leader=match.localAway?p:race.player
    if(!available(p,race))return false
    const cars=[]
    if(caller)cars.push({previous:{car:race.player}})
    for(const entry of match.drivers){
      if(entry===caller)continue
      cars.push(entry)
      const car=entry.previous?.car
      if(fresh(entry,now)&&available(car,race)&&car.s>leader.s)leader=car
    }
    if(!available(leader,race)||leader.s-p.s<warpGap)return false
    const held=[]
    for(const [owner,value] of reservations){
      if(now-value.at>1500)reservations.delete(owner)
      else if(owner!==seat)held.push(value.slot)
      else return false
    }
    const slot=race.landing(leader,cars,held)
    if(!slot)return false
    if(!caller){
      if(!race.place(slot))return false
      arrived()
    }else{
      const data={...message(match,'arrive',request),slot,lead:leader.s,lane:leader.x,time:race.time}
      if(!direct(seat,data))return false
    }
    reservations.set(seat,{slot,at:now})
    return true
  }
  function action(kind){
    const race=current()
    if(!active(race,match))return
    const packet=message(match,kind,++seq)
    if(kind==='horn'){
      if(honk(match.seat))spread({...packet,seat:match.seat})
    }else if(kind==='roll'&&match.host&&race.time-roll>1){
      roll=race.time+3
      spread({...packet,time:roll})
    }else if(kind==='catch'&&!match.localAway&&race.canCatchUp(performance.now())){
      if(match.host){
        if(!allocate(0,seq))notify('No clear lane yet. Try again.')
      }else if(performance.now()-requestAt>1250){
        const request={seq:packet.seq,race,warps:race.warps,awaySeq:match.awaySeq}
        if(send(packet)){
          pending=request
          requestAt=performance.now()
        }else notify('Could not reach the host.')
      }
    }
  }
  function receive(m,from){
    const race=current()
    if(!active(race,match)||m.id!==match.id||!valid(m.seq))return
    if(match.host){
      if(!lookup(from)||lookup(from).away||m.seq<=received[from])return
      received[from]=m.seq
      if(m.kind==='horn'){
        if(honk(from))spread({...message(match,'horn',++seq),seat:from})
      }else if(m.kind==='catch'){
        const driver=lookup(from),now=performance.now()
        if(now-(driver.requestAt??-Infinity)<850)return
        driver.requestAt=now
        if(!allocate(from,m.seq))direct(from,message(match,'blocked',m.seq))
      }
      return
    }
    if(m.kind==='arrive'||m.kind==='blocked'){
      if(m.seq!==pending?.seq)return
      const request=pending
      pending=null
      // An accepted catch-up belongs to the car pose and driving interval
      // that requested it. Neither Recover nor resuming revives that request.
      if(race!==request.race||race.warps!==request.warps||
        match.localAway||match.awaySeq!==request.awaySeq||performance.now()-requestAt>1250)return
      const {slot,lead,lane,time}=m
      const validSlot=m.kind==='arrive'&&slot&&[slot.x,slot.s,slot.v,lead,lane,time].every(Number.isFinite)&&
        Math.abs(lane)<=16&&Math.abs(time-race.time)<.8&&lead<=race.time*travelLimit(race.match?.rules?.physics)+200&&
        slot.v>=0&&slot.v<=84&&lead-race.player.s>=warpGap-36&&
        match.drivers.some(link=>fresh(link,performance.now())&&Math.abs(link.previous.car.s-lead)<74)
      if(validSlot){
        const verified=race.landing({s:lead,v:slot.v,x:lane},match.drivers,[],slot)
        if(verified&&race.place(verified)){arrived();return}
      }
      notify('No clear lane yet. Try again.')
      return
    }
    if(m.seq<=received[0])return
    received[0]=m.seq
    if(m.kind==='horn'&&Number.isInteger(m.seat)&&m.seat!==match.seat&&lookup(m.seat))honk(m.seat)
    if(m.kind==='roll'&&Number.isFinite(m.time)&&m.time>race.time&&m.time<=race.time+4&&race.time-roll>1)roll=m.time
  }
  return {action,receive,get roll(){return roll}}
}

// A short lift in the pocket behind a moving teammate refills the local tank.
// No score or shared distance is created. A hit or teleport breaks the link.
export function draft(race,dt,now){
  const m=race.match,p=race.player
  let partner=null,gap=32
  if(p.v>14&&!p.airborne&&p.invulnerable<=0)for(const d of m.drivers){
    const other=d.previous?.car
    if(!fresh(d,now)||other.airborne||other.invulnerable>0||other.v<14)continue
    const ahead=other.s-p.s
    if(ahead<6||ahead>=gap||Math.abs(other.x-p.x)>2.22||Math.abs(other.v-p.v)>8)continue
    gap=ahead
    partner=d
  }
  if(m.draft!==partner){m.draft=partner;m.linkTime=0}
  if(!partner)return false
  m.linkTime+=dt
  if(m.linkTime<.55)return false
  if(p.nitro<.1)p.tank=Math.min(1,p.tank+dt*.11)
  return m.linkTime-dt<.55
}
