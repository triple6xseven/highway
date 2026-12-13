// Both phones simulate the same traffic. The other car is a non-contact
// challenger, so a late network packet can never cause a collision.
import { courseLength } from './drift-track.js'
import { models,paints,rims } from './garage.js'

export const heroes=['ZXC','Manta','Shark']
const limit=(n,min,max)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):min
const choice=(n,list)=>Number.isInteger(n)&&n>=0&&n<list.length?n:0
export function profile(data){
  const nick=typeof data?.nick==='string'?Array.from(data.nick.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,14).join(''):''
  return {nick:nick||'Driver',hero:choice(data?.hero,heroes),variant:choice(data?.variant,models),
    paint:choice(data?.paint,paints),rim:choice(data?.rim,rims),stripe:data?.stripe===true}
}

export function matchRules(data){
  return {abyss:data?.abyss==='crown'?'crown':data?.abyss===true,lives:data?.lives===1?1:3,
    traffic:data?.traffic!==false,length:[1000,3000,0,-1].includes(data?.length)?data.length:1000}
}
export const number=n=>Math.floor(n).toLocaleString('en-US')
export const metric=(n,drift)=>number(n)+(drift?' pts':' m')
const keys={s:[0,1e8],x:[-8,8],v:[0,85],vx:[-20,20],yaw:[-1.6,1.6],steer:[-1,1],
  airY:[0,9],airPitch:[-.65,.65],pitch:[-.5,.5],roll:[-.6,.6],brake:[0,1],nitro:[0,1],
  invulnerable:[0,3],lives:[0,3],impact:[0,1],slip:[-.8,.8]}
function pose(p){
  const o={}
  for(const [k,range] of Object.entries(keys))o[k]=Math.round(limit(p?.[k]??0,...range)*1000)*.001
  o.s=limit(p?.s,0,1e8)
  return o
}

export class Duel {
  constructor(id,rules,host,friend,goAt,send,onFinish){
    this.id=id
    this.rules=matchRules(rules)
    this.drift=rules.length===-1
    this.host=host
    this.friend=friend
    this.goAt=goAt
    this.send=send
    this.onFinish=onFinish
    this.remote={...pose({v:this.drift?22:31.5,x:host?1.9:-1.9,lives:rules.lives}),alive:true}
    this.previous=null
    this.lastSend=-1e6
    this.remoteDistance=0
    this.theirs=this.mine=null
    this.finished=false
    this.paused=false
  }

  update(race,dt,now){
    const p=race.player
    if(this.finished)return
    if(this.previous){
      const o=this.previous
      const t=o.done?0:Math.min(.12,Math.max(0,(now-this.lastReceived)*.001))
      const weight=1-Math.exp(-dt*22)
      for(const key of Object.keys(keys)){
        const target=o.car[key]+(key==='s'?o.car.v*t:key==='x'?o.car.vx*t:0)
        this.remote[key]+=(target-this.remote[key])*weight
      }
      this.remote.alive=o.alive
    }
    const distance=this.drift?courseLength:this.rules.length
    const done=!p.alive || (distance>0 && p.s>=distance)
    const value=this.drift?race.score:Math.floor(p.s)
    const state={value,done,alive:p.alive,time:Math.round(race.time*1000)}
    if(!this.mine?.done && (done||now-this.lastSend>=40)){
      if(this.send({type:'state',id:this.id,...state,car:pose(p)})){
        this.lastSend=now
        this.mine=state
      }
    }
    this.check()
  }

  receive(o){
    if(o.id!==this.id||this.finished)return
    if(o.type==='result'&&!this.host&&Number.isInteger(o.winner)&&[-1,0,1].includes(o.winner)){
      this.finished=true
      this.onFinish(o.winner===-1?-1:1-o.winner,limit(o.away,0,1e8),limit(o.home,0,1e8))
      return
    }
    if(o.type!=='state'||this.theirs?.done||!o.car||!Number.isFinite(o.time)||o.time<(this.theirs?.time??0))return
    const car=pose(o.car)
    const value=this.drift?limit(o.value,0,1e8):Math.floor(car.s)
    this.theirs={value,done:o.done===true,alive:o.alive===true,time:limit(o.time,0,1e9)}
    this.previous={...this.theirs,car}
    this.remoteDistance=car.s
    this.lastReceived=performance.now()
    this.check()
  }

  check(){
    if(!this.host||this.finished||!this.mine||!this.theirs)return
    const a=this.mine,b=this.theirs
    let winner=-1
    if(this.drift){
      if(!a.done||!b.done)return
    }else if(a.done&&a.alive||b.done&&b.alive){
      // Wait until both simulations cover the finish instant before
      // breaking a photo finish. Time is simulation time on each phone.
      if(!a.done&&a.time<b.time||!b.done&&b.time<a.time)return
      if(a.done&&a.alive&&b.done&&b.alive)winner=a.time===b.time?-1:a.time<b.time?0:1
      else winner=a.done&&a.alive?0:1
    }else if(!(a.done&&b.done||a.done&&b.value>a.value||b.done&&a.value>b.value))return
    if(winner===-1 && (this.drift||!a.alive||!b.alive))winner=a.value===b.value?-1:a.value>b.value?0:1
    if(!this.send({type:'result',id:this.id,winner,home:a.value,away:b.value}))return
    this.finished=true
    this.onFinish(winner,a.value,b.value)
  }
}
