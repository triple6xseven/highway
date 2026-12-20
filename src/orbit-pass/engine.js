const HZ=120
export const orbitStep=1/HZ
const gravity=18,maxSpeed=30,jumpSpeed=8
const bodyHalfWidth=.61,bodyHalfLength=1.04,bodyHeight=.93
const fallback={s:0,x:0}
const neutral={}
const tau=2*Math.PI
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const analog=(v,lo=0)=>Number.isFinite(v)?clamp(v,lo,1):Number(v===true)

export function platformAt(track,s){
  for(const p of track.platforms){
    if(s<p.from)return null
    if(s<p.to)return p
  }
  return null
}

function runsOn(ramp,platform){
  return ramp.from>=platform.from&&ramp.to<=platform.to
}

function rampAt(track,s,platform){
  for(const ramp of track.ramps){
    if(s<ramp.from)return null
    if(s<ramp.to&&runsOn(ramp,platform))return ramp
  }
  return null
}

// Pass in the specific platform when meshing its end cap. The exact
// endpoint itself is outside a half-open deck during contact queries.
export function groundHeight(track,s,platform=platformAt(track,s)){
  if(!platform)return null
  let height=platform.y+(platform.slope??0)*(s-platform.from)
  for(const ramp of track.ramps){
    if(s<ramp.from)break
    if(runsOn(ramp,platform))height+=ramp.rise*clamp((s-ramp.from)/(ramp.to-ramp.from),0,1)
  }
  return height
}

function slopeAt(platform,ramp){
  return (platform?.slope??0)+(ramp?ramp.rise/(ramp.to-ramp.from):0)
}

// Motion belongs to the simulation clock, which pauses with the run.
// Both the renderer and collision solver ask for the same pose.
export function obstaclePose(track,obstacle,elapsed,out={}){
  const axis=obstacle.axis,period=obstacle.period
  const motion=axis&&period>0?(obstacle.amplitude??0)*Math.sin(tau*elapsed/period+(obstacle.phase??0)):0
  out.s=obstacle.s+(axis==='s'?motion:0)
  out.x=obstacle.x+(axis==='x'?motion:0)
  out.y=(obstacle.y??groundHeight(track,out.s)??0)+(axis==='y'?motion:0)
  return out
}

export class OrbitRun{
  #track
  #p
  #targets
  #below
  #clock=0
  #remainder=0
  #jumpHeld=false
  #jumpPending=false
  #safeUntil=0
  #pose={}

  constructor(track){
    this.#track=track
    this.#targets=[fallback,...track.checkpoints.filter(c=>c.s>0)]
    this.#below=Math.min(...track.platforms.map(p=>Math.min(p.y,groundHeight(track,p.to,p))))-12
    this.retry()
  }
  get snapshot(){return {...this.#p}}
  get status(){return this.#p.status}

  #place(checkpoint){
    const target=this.#targets[checkpoint],s=target.s,x=target.x??0
    const p=this.#p
    p.s=s;p.x=x;p.y=groundHeight(this.#track,s)??0
    p.vx=p.vs=p.vy=0
    p.airborne=false
  }
  retry(){
    this.#p={x:0,s:0,y:0,vx:0,vs:0,vy:0,hearts:3,elapsed:0,status:'ready',checkpoint:0,airborne:false,hits:0}
    this.#clock=this.#remainder=this.#safeUntil=0
    this.#jumpHeld=this.#jumpPending=false
    this.#place(0)
  }
  start(){
    if(this.status!=='ready')return false
    this.#p.status='drive'
    return true
  }
  step(dt,input=neutral){
    if(this.status!=='drive'||!Number.isFinite(dt)||dt<=0)return
    input??=neutral
    const jump=input.jump===true
    this.#jumpPending||=jump&&!this.#jumpHeld
    this.#jumpHeld=jump
    const steer=analog(input.steer,-1),throttle=analog(input.throttle),brake=analog(input.brake)
    // Drop suspended wall time. Grouping ordinary frames differently must
    // not change the simulation tick count or obstacle phase.
    this.#remainder+=Math.min(.25,dt)
    while(this.#remainder+1e-10>=orbitStep&&this.status==='drive'){
      this.#remainder-=orbitStep
      this.#tick(steer,throttle,brake)
    }
  }

  #ground(x,s){
    return Math.abs(x)<=this.#track.width*.5-.16?platformAt(this.#track,s):null
  }
  #damage(){
    const p=this.#p
    ++p.hits
    if(--p.hearts<=0){
      p.status='failed'
      p.vx=p.vs=p.vy=0
      return
    }
    this.#place(p.checkpoint)
    this.#safeUntil=p.elapsed+.8
  }
  #hazard(){
    const {x,s,y,elapsed}=this.#p,track=this.#track
    for(const o of track.obstacles){
      const offset=o.axis==='s'?Math.abs(o.amplitude??0):0
      if(Math.abs(s-o.s)>o.depth*.5+bodyHalfLength+offset)continue
      const pose=obstaclePose(track,o,elapsed,this.#pose)
      if(Math.abs(s-pose.s)<o.depth*.5+bodyHalfLength&&Math.abs(x-pose.x)<o.width*.5+bodyHalfWidth&&
         y<pose.y+o.height&&y+bodyHeight>pose.y)return true
    }
    return false
  }
  #recordCheckpoint(platform){
    const p=this.#p
    for(let i=this.#targets.length-1;i>p.checkpoint;i--){
      const target=this.#targets[i]
      if(p.s>=target.s&&platformAt(this.#track,target.s)===platform){
        p.checkpoint=i
        break
      }
    }
  }
  #tick(steer,throttle,brake){
    const p=this.#p,t=this.#track,dt=orbitStep
    p.elapsed=++this.#clock/HZ
    const beforeS=p.s,beforeY=p.y
    const beforeDeck=this.#ground(p.x,p.s)
    const onGround=!p.airborne&&Boolean(beforeDeck)
    if(this.#jumpPending&&onGround){p.airborne=true;p.vy=jumpSpeed}
    this.#jumpPending=false

    const drag=.36+.0037*p.vs*p.vs
    const acceleration=brake>0?-brake*(onGround?24:5):throttle*(onGround?13:4.7)-drag
    p.vs=clamp(p.vs+dt*acceleration,0,maxSpeed)
    p.vx+=(steer*(onGround?8.8:6.4)-p.vx)*(1-Math.exp(-dt*(onGround?12:6)))
    p.x+=dt*p.vx
    p.s+=dt*p.vs
    const deck=this.#ground(p.x,p.s)
    const floor=groundHeight(t,p.s,deck)
    if(onGround&&!p.airborne){
      const ramp=rampAt(t,beforeS,beforeDeck)
      if(ramp&&p.s>=ramp.to&&p.vs>=8){
        p.airborne=true
        p.y=groundHeight(t,ramp.to,beforeDeck)
        p.vy=clamp(p.vs*slopeAt(beforeDeck,ramp)+1.4,4,13)
      }else if(deck===beforeDeck||deck&&Math.abs(floor-beforeY)<.18){
        p.y=floor
        p.vy=0
      }else{
        p.airborne=true
        p.vy=p.vs*slopeAt(beforeDeck,ramp)
      }
    }
    if(p.airborne){
      p.vy-=gravity*dt
      p.y+=p.vy*dt
      if(deck){
        const previousFloor=deck===beforeDeck?groundHeight(t,beforeS,beforeDeck):floor
        if(beforeY>=previousFloor-.04&&p.y<=floor&&p.y-beforeY<=floor-previousFloor){
          p.airborne=false
          p.y=floor
          p.vy=0
        }
      }
    }
    if(p.y<this.#below||p.elapsed>=this.#safeUntil&&this.#hazard()){
      this.#damage()
      return
    }
    if(!p.airborne){
      this.#recordCheckpoint(deck)
      if(p.s>=t.finish){
        p.status='finished'
        p.vx=p.vs=p.vy=0
      }
    }
  }
}
