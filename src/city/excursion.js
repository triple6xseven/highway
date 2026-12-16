import {tougeLength as length,passes} from '../touge-track.js'

// The city transport owns the entire trip. Only the host commits a new
// leg. A revision separates delayed poses and simultaneous route requests.
const limits={s:length,x:7,v:145,yaw:3.15,steer:1.01,brake:1,nitro:1,roll:1,pitch:1,airY:140,airPitch:2,slip:3.15}
const fields=Object.keys(limits)
const valid=i=>Number.isInteger(i)&&i>=0&&i<passes.length
export class Excursion{
  revision=0
  direction=0
  constructor(match){this.match=match}
  request(pass){
    if(this.direction?pass!==-1:!valid(pass))return
    const m=this.match
    if(m.host)this.commit(pass,pass===-1?0:-1)
    else m.send({type:'passRequest',id:m.id,pass,revision:this.revision})
  }
  commit(pass,direction){
    const m=this.match
    const message={type:'passLeg',id:m.id,revision:this.revision+1,pass,direction}
    if(m.send(message)!==false)this.enter(message)
  }
  enter({revision,pass,direction}){
    const m=this.match
    if(revision!==this.revision+1||!m.onLeg)return
    if(!this.direction?direction!==-1||!valid(pass):
      !(direction===0&&pass===-1||direction===1&&this.direction===-1&&pass===this.pass))return
    this.revision=revision
    this.direction=direction
    this.pass=pass
    this.arrived=false
    m.lastSend=-Infinity
    for(const d of m.drivers){
      if(!this.inPass)d.parked=d.remote
      d.remote=direction?{s:0,x:d.remoteSeat%2?1.9:-1.9,v:0,alive:false,yaw:0,steer:0,slip:0,airY:0}:d.parked
      d.previous=null
      d.remoteDistance=0
      d.gap=Infinity
    }
    this.inPass=!!direction
    m.onLeg(pass,direction)
  }
  receive(packet,from){
    const m=this.match
    if(packet.id!==m.id)return
    if(packet.type==='passLeg'){
      if(!m.host)this.enter(packet)
      return
    }
    const seat=m.host?from:packet.via??0
    const d=m.drivers.find(driver=>driver.remoteSeat===seat)
    if(!d||packet.revision!==this.revision)return
    if(packet.type==='passRequest'){
      if(m.host)this.request(packet.pass)
      return
    }
    const {seq,car}=packet
    if(!this.direction||packet.type!=='passPose'||!Number.isSafeInteger(seq)||seq<1||seq<=(d.previous?.seq??0)||!car)return
    const pose={}
    for(const key of fields){
      if(!Number.isFinite(car[key])||Math.abs(car[key])>limits[key])return
      pose[key]=car[key]
    }
    if(pose.s<0||pose.v<0||pose.nitro<0||pose.brake<0||pose.airY<0)return
    if(!d.previous)Object.assign(d.remote,pose,{alive:true})
    d.previous={seq,car:pose}
    d.lastReceived=performance.now()
    if(m.host&&m.extras.length)m.send({type:'passPose',id:m.id,revision:this.revision,via:seat,seq,car:pose},seat)
  }
  update(race,dt,now){
    const m=this.match,p=race.player
    if(now-m.lastSend>=(m.localAway||this.arrived?200:40)){
      const car={}
      for(const key of fields)car[key]=Math.round((p[key]||0)*1000)/1000
      if(!this.arrived)car.s=Math.min(length-.001,car.s)
      if(m.localAway||this.arrived)car.v=car.nitro=0
      if(m.send({type:'passPose',id:m.id,revision:this.revision,seq:++m.seq,car})!==false)m.lastSend=now
    }
    const k=1-Math.exp(-dt*24)
    for(const d of m.drivers){
      if(!d.previous)continue
      const a=d.remote,b=d.previous.car
      for(const key of fields)a[key]+=(b[key]-a[key])*k
      a.s+=Math.min(.11,(now-d.lastReceived)/1000)*b.v*k
      d.remoteDistance=a.s=Math.min(length,a.s)
      d.gap=Math.abs(a.s-p.s)
    }
    if(m.host&&this.arrived&&m.drivers.every(d=>d.previous?.car.s===length)){
      if(this.direction<0)this.commit(this.pass,1)
      else this.commit(-1,0)
    }
  }
}
