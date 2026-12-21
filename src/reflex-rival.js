// A worker owns the opponent's input/physics/score. The main thread samples
// only completed snapshots and never submits a rival as a network player.
import {mountainRoute,tougeLength} from './mountain-contract.js'
import {wrap} from './city/grid.js'
import {isSoloNitroPractice} from './nitro-practice.js'

const workerFactory=()=>new Worker(new URL('./reflex-rival-worker.js',import.meta.url),{type:'module'})
const period=4,maxLag=720 // 30 Hz exchange; never replay seconds of stale inputs after resume
function eligible(g,r){
  const route=mountainRoute(r?.index)
  // An advertised room with a lone host still has one driver. As soon as
  // a guest is attached main sets g.match; give the human the road.
  return route&&r.owner===g&&g.player&&!g.match&&(!g.openLAN||g.openLAN.host===true)&&!g.splitTags&&!g.localRiders?.length&&
    !g.trial&&!g.lesson&&!g.cinematic&&!g.player.prototype&&!g.arena?.active&&!isSoloNitroPractice(g)&&
    (g.city?route.pose===g.player.ridge:g.course?.index===r.index&&g.pass?.event==='practice')&&
    r.active&&(r.waiting?r.armed:r.valid)
}
const angle=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f
const blend=(a,b,f)=>a+(b-a)*f
const linear=['s','station','v','airY','altitude','climb','roll','pitch','airPitch','steer','brake','slip']
export class ReflexRival{
  constructor(makeWorker=workerFactory){this.makeWorker=makeWorker}
  stop(){
    if(this.worker){this.worker.onmessage=this.worker.onmessageerror=this.worker.onerror=null;this.worker.terminate();this.worker=null}
    this.previous=this.latest=null;this.busy=false;this.sent=-1;this.out=this.init=this.launch=null
  }
  clear(){this.stop();this.owner=this.run=null}
  tick(g,r){
    if(!eligible(g,r)){if(this.owner)this.clear();return}
    const elapsed=r.waiting?0:Math.round(r.elapsed*120/1000)
    const changed=this.owner!==g||this.run!==r||this.index!==r.index||this.direction!==r.direction||
      this.warp!==r.warp||this.lap!==r.lap||(!r.waiting&&this.started!=null&&this.started!==r.started)||
      (r.waiting&&this.started!=null)
    if(changed){
      this.clear()
      this.owner=g;this.run=r;this.index=r.index;this.direction=r.direction;this.lap=r.lap;this.warp=r.warp
      this.started=null
      // Enabling halfway down a mountain (or resuming after suspension)
      // cannot teleport a "live" opponent to a fabricated distance.
      if(elapsed>period*2)return
      try{
        const w=this.worker=this.makeWorker()
        w.onmessage=({data})=>{
          if(this.worker!==w)return
          this.busy=false
          this.previous=this.latest
          this.latest=data
        }
        w.onerror=w.onmessageerror=()=>{if(this.worker===w)this.stop()}
      }catch{this.stop();return}
      this.init={city:!!g.city,index:r.index,direction:r.direction,seed:g.seed,weather:g.weather??null,
        clock:g.time,trafficOffset:g.trafficOffset??0,lane:g.city?g.ground?.side??0:g.player.x,
        entrySpeed:g.city?g.player.v:0}
    }
    if(!r.waiting&&this.started==null){
      this.started=r.started
      this.launch={clock:r.started,trafficOffset:g.trafficOffset??0,weather:g.weather??null,
        entrySpeed:g.city?g.player.v:0}
    }
    this.clock=elapsed
    const w=this.worker
    if(!w||this.latest?.pose.finished)return
    if(elapsed-(this.latest?.ticks??0)>maxLag){this.stop();return}
    if(this.busy||this.sent>=0&&elapsed-this.sent<period)return
    this.busy=true
    const init=this.init,launch=this.launch
    this.init=this.launch=null
    // A cold worker or a slow device can only have ONE bounded job pending.
    this.sent=Math.min(elapsed,(this.latest?.ticks??0)+32)
    try{
      w.postMessage({init,launch,target:this.sent,other:{station:r.previous,lane:g.city?g.ground?.side??0:g.player.x}})
    }catch{this.stop()}
  }
  pose(g,r){
    if(this.owner!==g||this.run!==r||!this.latest)return
    const b=this.latest, a=this.previous
    const out=this.out??={rack:{}},p=b.pose
    const f=!a||b.ticks===a.ticks||p.finished?1:Math.max(0,Math.min(1,(this.clock-period-a.ticks)/(b.ticks-a.ticks)))
    const q=a?.pose??p
    for(const k of ['name','metric','variant','ridge','elapsed','drift','hits','finished','valid'])out[k]=p[k]
    for(const k of linear)out[k]=Number.isFinite(p[k])?blend(q[k],p[k],f):undefined
    out.x=g.city?wrap(q.x+wrap(p.x-q.x)*f):blend(q.x,p.x,f)
    out.z=g.city?wrap(q.z+wrap(p.z-q.z)*f):undefined
    out.yaw=angle(q.yaw,p.yaw,f)
    out.azimuth=g.city?angle(q.azimuth,p.azimuth,f):undefined
    for(const k of ['angle','frontSpin','rearSpin'])out.rack[k]=blend(q.rack[k],p.rack[k],f)
    if(!g.city)out.s+=this.lap*tougeLength
    out.gap=out.station-r.previous
    return out
  }
}
