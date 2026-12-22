import {roadPulse} from './curbs.js'
import {clamp,wrap} from './atlas.js'
import {sites,contactsAt} from './street-plan.js'
import {streetTouches,streetQueryRange} from './street-footprints.js'
import {cityShelters,inShelterArea,shelterImpactSpeed,shelterRubbleSeconds} from './tape-beach-shelter-plan.js'

// Hangar rides don't run City challenges. Their invisible course markers
// must not generate local hits or knock down another driver's visible gate.
export const challengeGatesActive=(p,enabled)=>enabled&&!p.prototype
export const regrow=16
const simultaneous=128
export const streetHitLifetime=regrow+.58
const restore=streetHitLifetime
const live=(hit,t)=>hit&&t>=hit.at&&t-hit.at<restore
const packed=hit=>[hit.id,hit.vx,hit.vz]
const emptyShelters=()=>cityShelters.map(()=>null)
// Eight changes per site exceed the replay window even at the earliest
// permitted rebuild (48 s). A car parked next to rubble may defer that
// rebuild indefinitely: churn at other stops must not evict this event.
function appendShelterChange(log,change){
  log.push(change)
  let count=0
  for(let i=log.length-1;i>=0;i--){
    if(log[i].id===change.id&&++count>8){log.splice(i,1);break}
  }
}
function rememberShelter(state,id,at,event){
  state.events[id]=event
  appendShelterChange(state.log,{id,at,event,seq:++state.revision})
}
const finiteSpeed=v=>Number.isSafeInteger(v)&&Math.abs(v)<=145

// The same immutable break event animates every fragment in the renderer.
// Fragments are cosmetic and cannot collide again, add points, or stack
// damage during recovery. The physics path checks a single street block.
export class StreetState {
  active=new Map()
  queue=[]
  total=0
  revision=0
  audio=null
  until=0
  shelterState={events:emptyShelters(),log:[],revision:0}
  get shelters(){return this.shelterState.events}
  fractureShelter(solid,at,normalSpeed,vx,vz){
    const id=solid.shelterId,state=this.shelterState
    if(!cityShelters[id]||state.events[id]||normalSpeed<shelterImpactSpeed||
      Math.hypot(vx,vz)<shelterImpactSpeed)return false
    const event={id,at,x:solid.x,z:solid.z,vx,vz,sound:'stone',seq:state.revision+1}
    rememberShelter(state,id,at,event)
    this.audio=event
    return true
  }
  restoreShelters(game){
    const drivers=game.localRiders??game.match?.drivers
    for(const shade of cityShelters){
      const event=this.shelters[shade.id]
      if(event&&game.time-event.at>=shelterRubbleSeconds&&!inShelterArea(shade,game.player)&&
        !drivers?.some(d=>inShelterArea(shade,d.remote))){
        rememberShelter(this.shelterState,shade.id,game.time,null)
      }
    }
  }
  knock(site,at,vx,vz,local){
    const old=this.active.get(site.id)
    if(live(old,at)||site.sibling!==undefined&&live(this.active.get(site.sibling),at))return false
    const hit={id:site.id,at,sound:local?site.sound:null,vx:Math.round(vx),vz:Math.round(vz),seq:++this.revision}
    if(old)this.active.delete(site.id)
    if(this.active.size>=simultaneous)this.active.delete(this.active.keys().next().value)
    this.active.set(site.id,hit)
    if(local){
      this.total++
      if(this.queue.length>=4)this.queue.shift()
      this.queue.push(hit)
      this.audio=hit
    }
    return true
  }
  tick(game,dt){
    const p=game.player,t=game.time
    if(t>=this.until){
      this.until=t+.5
      this.restoreShelters(game)
      for(const [id,hit] of this.active)if(t-hit.at>=restore)this.active.delete(id)
    }
    if(p.v<1.6||p.airY>5.8)return
    const f=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
    const reach=1.41+Math.min(.65,p.v*dt*.5)
    for(const o of contactsAt(p.x,p.z)){
      if(o.kind==='post'&&!challengeGatesActive(p,game.events?.enabled))continue
      const dx=wrap(o.x-p.x),dz=wrap(o.z-p.z)
      const range=streetQueryRange(o.kind)
      if(Math.abs(dx)>range||Math.abs(dz)>range||p.altitude>o.y+o.h||p.altitude+1.1<o.y)continue
      // Test the swept car centreline against the visible lower surfaces.
      if(!streetTouches(o,dx,dz,f,c,reach)||!this.knock(o,t,p.mx,p.mz,true))continue
      const tree=o.kind==='pine'||o.kind==='palm',mast=o.kind==='signal'
      const side=clamp(dx*c+dz*f,-1,1)
      const loss=Math.min(.12,(tree?1.64:mast?1.46:1)*o.mass/(game.setup.mass+o.mass))
      if(tree||mast){
        const force=clamp(p.v/32,.18,1)*(mast?1.16:1)
        p.dynamics.heaveRate-=.67*force
        p.rollRate+=.39*force*side
        p.pitchRate-=.22*force
        roadPulse(p,-1.64*force,-1.22*force*side)
      }
      p.mx*=1-loss
      p.mz*=1-loss
      p.v*=1-loss
      p.vx*=1-loss
      p.dynamics.yawRate+=clamp((dx*c+dz*f)*loss*p.v*.064,-.19,.19)
      p.pitchRate-=Math.min(.31,loss*p.v*.14)
    }
  }
  // Repeat a short trail across coalesced pose packets. A driver can
  // affect only known objects near the car and only once per lifetime.
  outgoing(time){
    while(this.queue.length&&time-this.queue[0].at>.16)this.queue.shift()
    return this.queue.length?this.queue.map(packed):undefined
  }
  receive(rows,car,now,peer){
    if(!Array.isArray(rows)||!rows.length||rows.length>4)return
    const v=Math.hypot(car.mx,car.mz)
    if(v<.5)return
    if(peer.burstUntil==null||now>=peer.burstUntil){
      peer.burstUntil=now+1
      peer.burstCount=0
    }
    const accepted=[]
    for(const row of rows){
      if(peer.burstCount>=16||!Array.isArray(row)||row.length!==3)continue
      const [id,vx,vz]=row
      if(!Number.isSafeInteger(id)||!finiteSpeed(vx)||!finiteSpeed(vz))continue
      const site=sites[id]
      if(!site||Math.hypot(vx, vz)>Math.min(150,v*1.45+12))continue
      // Challenge visibility is local, so check the sender's ride, not the
      // receiver's settings. A garage car can break a post for the room.
      if(site.kind==='post'&&!challengeGatesActive(car,true))continue
      const dx=wrap(car.x-site.x),dz=wrap(car.z-site.z)
      const delay=clamp((dx*car.mx+dz*car.mz)/(v*v),0,.19)
      if(Math.hypot(dx-delay*car.mx,dz-delay*car.mz)>5.6||Math.abs(car.altitude-site.y)>7)continue
      if(this.knock(site,now,vx,vz,false)){
        peer.burstCount++
        accepted.push([id,vx,vz])
      }
    }
    return accepted.length?accepted:undefined
  }
  snapshot(time){
    const items=[]
    for(const hit of this.active.values())if(live(hit,time))items.push([...packed(hit),Math.round(100*(time-hit.at))])
    return items.slice(-48)
  }
  join(items,time){
    if(!Array.isArray(items)||items.length>48)return
    for(const row of items){
      if(!Array.isArray(row)||row.length!==4)continue
      const [id,vx,vz,age]=row
      if(Number.isSafeInteger(id)&&sites[id]&&finiteSpeed(vx)&&finiteSpeed(vz)&&
        Number.isSafeInteger(age)&&age>=0&&age<restore*100)
        this.knock(sites[id],time-age*.01,vx,vz,false)
    }
  }
}

// A fixed-size event stream retains the seconds before the oldest frame
// too, so scrubbing backwards does not resurrect objects too early.
export class StreetReplay {
  log=[]
  revision=0
  active=new Map()
  cursor=-Infinity
  next=0
  shelters=emptyShelters()
  shelterLog=[]
  shelterRevision=0
  record(source,time){
    if(!source)return
    const state=source.shelterState
    if(state&&state.revision!==this.shelterRevision){
      for(const change of state.log)if(change.seq>this.shelterRevision)appendShelterChange(this.shelterLog,change)
      this.shelterRevision=state.revision
    }
    if(source.revision===this.revision)return
    let insert=false
    for(const hit of source.active.values())if(hit.seq>this.revision){
      // Late admission brings a short history from the host.
      if(hit.at<this.log.at(-1)?.at)insert=true
      this.log.push({...hit})
    }
    if(insert)this.log.sort((a,b)=>a.at-b.at)
    this.revision=source.revision
    while(this.log.length>768||this.log.length&&time-this.log[0].at>regrow+31)this.log.shift()
    this.cursor=-Infinity
  }
  seek(time,cut=false){
    this.audio=null
    const recent=!cut&&time>=this.cursor&&time-this.cursor<.32?this.cursor:time
    this.shelters.fill(null)
    for(const {id,at,event} of this.shelterLog){
      if(at>time)break
      this.shelters[id]=event
      if(event&&at>recent)this.audio=event
    }
    if(time<this.cursor||this.cursor===-Infinity){this.active.clear();this.next=0}
    this.cursor=time
    for(const [id,event] of this.active)if(!live(event,time))this.active.delete(id)
    while(this.next<this.log.length&&this.log[this.next].at<=time){
      const event=this.log[this.next++]
      if(live(event,time))this.active.set(event.id,event)
      if(event.sound&&event.at>recent)this.audio=event
    }
  }
}
