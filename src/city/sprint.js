import {block,half,wrap,distance,clamp,elevation} from './atlas.js'
import {insideSolid} from './blocks.js'

// Casual rolling sprints. Each of four seats can belong to at most one
// pair. Never accept a position, driver name, score or win from a request.
export const hornRange=24
export const finishRadius=11
const windowMs=950
const seat=n=>Number.isInteger(n)&&n>=0&&n<4
const integer=n=>Number.isSafeInteger(n)&&n>0&&n<=0x7fffffff
const clock=g=>g.time+(g.trafficOffset||0)
const gap=(a,b)=>distance(a.x,a.z,b.x,b.z)
const grid=n=>Number.isInteger(n)&&n%block===0&&Math.abs(n)<half
const lookup=(m,n)=>m.drivers.find(d=>d.remoteSeat===n)
const pose=(g,d)=>d?d.previous?.car:g.player
const clear=(g,d,now)=>d?!d.away&&!!d.previous&&now-d.lastReceived<1550:!g.match.localAway
const warp=(g,d)=>d?d.previous?.warp:g.warps
const participants=(row,id)=>row.a===id||row.b===id
const other=(row,id)=>id===row.a?row.b:row.a

// Pick open road junctions, never the top of a tower. The same candidate
// generator can target a smaller circle in a survival round.
export function junction(start,random=Math.random,ring=null,min=450,max=920){
  let fallback,score=-Infinity
  const side=Math.floor(half/block)-1
  const cell=()=>block*(Math.floor(random()*(2*side+1))-side)
  for(let i=0;i<80;i++){
    const x=cell(),z=cell()
    if(ring&&distance(x,z,ring.x,ring.z)>ring.radius-12)continue
    const d=distance(start.x,start.z,x,z)
    if(d<95||insideSolid(x,elevation(x,z)+.65,z,6))continue
    if(d>=min&&d<=max)return {x,z}
    const s=Math.min(d-min,max-d)
    if(s>score){fallback={x,z};score=s}
  }
  return fallback
}

// Entry time along a motion segment, including a wrap at the map seam.
// Two consecutive snapshots must describe plausible continuous movement.
export function crossing(previous,p,goal,radius=finishRadius){
  const u=wrap(previous.x-goal.x),v=wrap(previous.z-goal.z)
  const x=wrap(p.x-previous.x),z=wrap(p.z-previous.z)
  const d=x*x+z*z,c=u*u+v*v-radius*radius
  if(c<=0)return 0
  if(!d)return -1
  const dot=u*x+v*z
  if(dot>=0||dot*dot<d*c)return -1
  const t=(-dot-Math.sqrt(Math.max(0,dot*dot-d*c)))/d
  return t<=1?t:-1
}

export class StreetDuel {
  pairs=[]
  current=null
  last=0
  serial=0
  recorded=0
  revision=0
  sequence=0
  toneAt=-1e8
  constructor(match,sound,random=Math.random){
    this.m=match
    this.random=random
    this.sound=sound
  }
  packet(op,more){return {type:'cityDuel',id:this.m.id,version:this.m.protocol,op,...more}}
  get incoming(){return this.current?.phase==='invite'&&this.current.b===this.m.seat}
  get running(){return this.current?.phase==='run'}
  get opponent(){
    const d=this.current
    return d?lookup(this.m,other(d,this.m.seat))?.friend?.nick??'Driver':''
  }
  get goal(){return this.running?this.current:null}
  soundNear(g,n,now){
    const d=lookup(this.m,n),p=g.player,o=d?.previous?.car
    if(!d||!o||!clear(g,d,now)||o.ridge!==p.ridge||now<(d.nextTone??0))return
    const r=gap(o,p)
    if(r>96||Math.abs(o.altitude-p.altitude)>16)return
    d.nextTone=now+650
    this.sound?.(1/(1+.049*r))
  }
  honk(g,now=performance.now()){
    if(this.m.finished||this.m.localAway)return
    if(now-(this.localToneAt??-Infinity)<335)return
    this.localToneAt=now
    this.sound?.(1)
    if(now-this.toneAt<windowMs)return
    this.toneAt=now
    if(this.m.host)this.signal(g,0,this.incoming?this.current.key:0,now)
    else this.m.send(this.packet('honk',{seq:++this.sequence,key:this.incoming?this.current.key:0}))
  }
  answer(g,yes,now=performance.now()){
    if(!this.incoming||this.m.localAway)return
    const key=this.current.key
    if(this.m.host)this.reply(g,0,key,yes,now)
    else this.m.send(this.packet(yes?'accept':'decline',{seq:++this.sequence,key}))
  }
  receive(g,m,link,now){
    if(m.id!==this.m.id||m.version!==this.m.protocol||this.m.finished||!g.city)return
    if(this.m.host){
      if(!['honk','accept','decline'].includes(m.op)||!integer(m.seq)||m.seq<=(link.duelSeq||0)||
          !clear(g,link,now)||!(integer(m.key)||m.op==='honk'&&m.key===0))return
      link.duelSeq=m.seq
      if(m.op==='honk'){
        if(now<(link.nextSignal??0))return
        link.nextSignal=now+windowMs-150
        this.signal(g,link.remoteSeat,m.key,now)
      }else this.reply(g,link.remoteSeat,m.key,m.op==='accept',now)
      return
    }
    if(link.remoteSeat!==0||m.via!=null)return
    if(m.op==='tone'&&seat(m.n)&&m.n!==this.m.seat)this.soundNear(g,m.n,now)
    if(m.op!=='state'||!integer(m.rev)||m.rev<=this.last||!integer(m.key)||!seat(m.a)||!seat(m.b)||m.a===m.b||
       !participants(m,this.m.seat)||!grid(m.x)||!grid(m.z)||!Number.isFinite(m.until)||
       m.until<clock(g)-2||m.until>clock(g)+100||!['invite','run','won','void'].includes(m.phase))return
    if(m.phase==='won'&&(!participants(m,m.winner)||!Number.isFinite(m.elapsed)||m.elapsed<0||m.elapsed>90.5))return
    this.last=m.rev
    const {a,b,key,phase,x,z,until,winner,elapsed}=m
    this.current={a,b,key,phase,x,z,until,winner,elapsed}
    this.record(g,this.current)
  }
  signal(g,n,key,now){
    const m=this.m,d=n?lookup(m,n):null
    if(n)this.soundNear(g,n,now)
    m.send(this.packet('tone',{n}),n)
    const car=pose(g,d)
    if(!car||car.ridge||car.prototype||car.airY>1)return
    if(g.arena?.inSeat(n)){g.arena.honk(n);return}
    if(key){this.reply(g,n,key,true,now);return}
    if(this.pairs.some(row=>participants(row,n)))return
    let best=hornRange,target=-1
    for(let i=0;i<4;i++){
      if(i===n||g.arena?.inSeat(i)||this.pairs.some(row=>participants(row,i)))continue
      const link=i?lookup(m,i):null
      if(i&&!link||!clear(g,link,now))continue
      const p=pose(g,link)
      if(!p||p.ridge||p.prototype||p.airY>1||Math.abs(car.altitude-p.altitude)>2.6)continue
      const distance=gap(p,car)
      if(distance<=best){best=distance;target=i}
    }
    if(target<0)return
    const goal=junction(car,this.random)
    if(!goal)return
    const row={...goal,key:++this.serial,a:n,b:target,phase:'invite',until:clock(g)+8}
    this.pairs.push(row)
    this.publish(row,now)
  }
  reply(g,n,key,yes,now){
    const row=this.pairs.find(d=>d.key===key&&d.b===n&&d.phase==='invite')
    if(!row||row.until<clock(g))return
    const pair=[row.a,row.b].map(i=>i?lookup(this.m,i):null)
    if(!yes||pair.some(d=>d===undefined||!clear(g,d,now)||pose(g,d).ridge||pose(g,d).prototype)||
       gap(pose(g,pair[0]),pose(g,pair[1]))>135){
      this.finish(g,row,now)
      return
    }
    // A rolling start. Display the destination on acceptance. If the
    // pair travelled towards the original target choose another junction.
    if(pair.some(d=>gap(pose(g,d),row)<330)){
      const dest=junction(pose(g,pair[0]),this.random)
      if(!dest){this.finish(g,row,now);return}
      Object.assign(row,dest)
    }
    row.phase='run'
    row.until=clock(g)+90
    row.tracks=pair.map(d=>{
      const p=pose(g,d)
      return {d,x:p.x,z:p.z,at:0,stamp:d?.previous,warp:warp(g,d),hit:Infinity}
    })
    this.publish(row,now)
  }
  publish(r,now){
    const {a,b,key,phase,x,z,until,winner,elapsed}=r
    const packet=this.packet('state',{a,b,key,phase,x,z,until,winner,elapsed,rev:++this.revision})
    for(const n of [a,b]){
      if(n===0)this.current=packet
      else this.m.direct(n,packet)
    }
    r.repeat=now+1350
  }
  record(g,row){
    if(row.phase!=='won'||row.key<=this.recorded||!participants(row,this.m.seat))return
    this.recorded=row.key
    g.onStreetResult?.(row.winner===this.m.seat)
  }
  finish(g,r,now,winner,elapsed){
    r.phase=winner===undefined?'void':'won'
    r.until=clock(g)+3.6
    r.winner=winner
    r.elapsed=elapsed
    r.tracks=null
    this.record(g,r)
    this.publish(r,now)
  }
  tick(g,now){
    const t=clock(g)
    if(this.current&&t>this.current.until+(this.current.phase==='run'?1:0))this.current=null
    if(!this.m.host)return
    for(let i=this.pairs.length-1;i>=0;i--){
      const row=this.pairs[i]
      if(t>=row.until){
        if(row.phase==='run')this.finish(g,row,now)
        else this.pairs.splice(i,1)
        continue
      }
      if(now>=row.repeat)this.publish(row,now)
      if(row.phase!=='run')continue
      const elapsed=t-(row.until-90)
      let invalid=false
      for(const path of row.tracks){
        const {d}=path,p=pose(g,d)
        if(!clear(g,d,now)||d&&!this.m.drivers.includes(d)||path.warp!==warp(g,d)||p.ridge||p.prototype){
          invalid=true
          break
        }
        if(d&&path.stamp===d.previous)continue
        const lag=d?clamp((now-d.lastReceived)*.001+(d.lead||0),0,.135):0
        const stamp=Math.max(path.at,elapsed-lag)
        const move=gap(path,p)
        if(move>150*Math.max(0,stamp-path.at)+10){invalid=true;break}
        if(move>0){
          const hit=crossing(path,p,row)
          if(hit>=0&&p.airY<4&&Math.abs(p.altitude-elevation(p.x,p.z))<5.5){
            path.hit=Math.min(path.hit,path.at+hit*(stamp-path.at))
          }
          path.x=p.x;path.z=p.z
        }
        path.at=stamp
        path.stamp=d?.previous
      }
      if(invalid){this.finish(g,row,now);continue}
      const [a,b]=row.tracks
      const best=Math.min(a.hit,b.hit)
      // Give one network update the chance to report a closer finish.
      if(elapsed>=best+.185)this.finish(g,row,now,a.hit<=b.hit?row.a:row.b,Math.max(0,best))
    }
  }
}
