import {tougeLength} from './touge-track.js'
import {crest} from './city/climbs.js'
import {drivingUp} from './city/ridge-road.js'
import {carAt} from './city/records.js'
import {stepSeconds} from './physics/version.js'

// Both free Downhill and the matching city road have the same endpoints.
// Keep the odometer, pace clock and points independent of the endless road
// coordinate. The furthest sample is a watermark, including after reversing.
const L=tougeLength
export const descentEnabled=g=>g.city||g.course?.direction===1&&!g.match?.tandem&&
  (g.pass?.event==='practice'||g.match?.versus&&g.match.practice)
export const passDivision=g=>g.handling==='adrenaline'?'adrenaline':'standard'
export const passForecast=g=>g.weather?.mode??'clear'

export class PassRun{
  constructor(finish){
    this.finish=finish
    this.index=-1
    this.displayUntil=-1
    this.active=false
    this.score=0
    this.elapsed=0
  }
  resetSlide(){
    this.side=this.hold=this.lastSide=this.links=this.until=0
  }
  bind(g,index){
    const p=g.player
    this.result=null
    this.warp=g.warps||0
    this.index=index
    this.city=!!g.city
    this.lap=this.city?0:Math.floor(p.s/L)
    const s=this.city?crest-p.climb:p.s-this.lap*L
    this.active=!this.city&&s<=.2||this.city&&s<=0&&index>=0
    this.armed=index>=0&&this.active
    this.valid=false
    this.waiting=true
    this.displayUntil=-1
    this.reset(g,s)
  }
  reset(g,s){
    this.previous=s
    this.high=Math.max(0,s)
    this.score=this.points=this.elapsed=0
    this.hits=g.hits
    this.slip=g.player.slip
    this.who=g.player.variant
    this.preset=g.handling
    this.mode=passForecast(g)
    this.revision=g.weather?.revision??0
    this.resetSlide()
  }
  tick(g){
    const p=g.player
    const index=this.city?p.ridge-1:this.index
    if(index!==this.index||this.warp!==(g.warps||0)){
      this.bind(g,index)
      if(!this.city)this.armed=false
    }
    if(index<0)return
    const s=this.city?crest-p.climb:p.s-this.lap*L
    if(this.city&&s<=0){
      if(!this.waiting||!this.armed)this.reset(g,s)
      if(!this.waiting||!this.armed)this.valid=false
      this.active=this.armed=this.waiting=true
      this.previous=s
      return
    }
    if(s<0){this.valid=false;this.armed=false;return}
    if(this.waiting){
      if(this.city&&s>=L){this.active=false;return}
      if(!this.armed&&this.city&&drivingUp(p)){this.previous=s;return}
      this.active=true
      if(s<=.001||s<=this.previous+.000001){this.previous=s;return}
      this.valid=this.armed&&s<2&&this.previous<=.21
      this.started=g.time-stepSeconds*Math.min(1,s/(s-this.previous))
      this.reset(g,this.valid?0:s)
      this.waiting=false
    }
    const ds=s-this.previous
    this.previous=s
    if(!Number.isFinite(s)||Math.abs(ds)>2.1||g.player.variant!==this.who||g.handling!==this.preset||
        this.mode!==passForecast(g)||this.revision!==(g.weather?.revision??0))this.valid=false
    const distance=Math.max(0,Math.min(L,s)-this.high)
    this.high+=distance
    const now=g.time
    this.elapsed=Math.max(0,Math.round((now-this.started)*1000))
    if(this.elapsed>1800000)this.valid=false
    const angle=Math.abs(p.slip),side=Math.sign(p.slip),d=p.dynamics
    const stable=Math.abs(p.slip-this.slip)<.08
    this.slip=p.slip
    const hit=this.hits!==g.hits
    this.hits=g.hits
    const bad=hit||p.impact>.02||p.airborne||p.reverse||p.reverseSpeed>0||angle>1.12||!stable||
      !d||d.recovering||Math.abs(d.yawRate)>3.6||ds<-.02
    if(bad||now>this.until)this.resetSlide()
    if(!bad&&distance>.062&&ds<=2.1&&p.v>10&&d.rearLoad>0&&angle>.145&&angle<1.04&&
        -side*d.rearSlip>.067&&d.longitudinal>6){
      if(this.side!==side){this.side=side;this.hold=0}
      this.hold+=stepSeconds
      this.until=now+1.24
      if(this.hold>=.13){
        if(this.lastSide&&this.lastSide!==side&&this.high-this.linkAt>=9){
          this.links=Math.min(6,this.links+1)
          this.points+=52+18*this.links
        }
        if(this.lastSide!==side)this.linkAt=this.high
        this.lastSide=side
        const quality=Math.min(angle,.7)*Math.max(.15,1-Math.max(0,angle-.7)*2.65)
        this.points+=distance*(2+16*quality)*(1+.31*this.links)*(.82+Math.min(.6,p.v/82))
        this.score=Math.min(999999,Math.floor(this.points))
      }
    }else this.hold=0
    if(s<L)return
    this.elapsed=Math.round(1000*(now-this.started-stepSeconds*Math.max(0,Math.min(1,(s-L)/Math.max(ds,.00001)))))
    this.valid=this.valid&&this.elapsed>=14500&&this.elapsed<=1800000
    this.result={index:this.index,time:this.elapsed,drift:this.score,valid:this.valid,
      handling:this.preset,car:carAt(this.who),forecast:this.mode}
    this.displayUntil=now+4.5
    this.finish?.(this.result)
    this.active=this.armed=false
    this.waiting=true
    if(!this.city){
      this.lap++
      this.active=this.armed=true
      this.valid=false
      this.reset(g,0)
      g.score=g.points=g.bestChain=0
      g.resetChain()
      if(g.judge)Object.assign(g.judge,{sideDistance:0,held:0,sectorDrift:0,clean:0,neutral:false})
    }else this.resetSlide()
  }
}
