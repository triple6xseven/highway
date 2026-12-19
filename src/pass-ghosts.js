import {downloadLeader} from './leader-network.js'
import {cityPose} from './leader-recorder.js'
import {wrap} from './city/grid.js'
import {tougeLength} from './touge-track.js'

const pose=()=>({rack:{}})
function sample(g,run,tape,out,metric){
  if(!tape||tape.index!==run.index||tape.direction!==run.direction||run.elapsed>tape.duration+800)return
  if(g.city)cityPose(tape,run.elapsed,out)
  else{
    tape.sample(run.elapsed,out)
    out.s=run.lap*tougeLength+out.a
    out.x=out.b
    out.airY=out.height
  }
  out.gap=out.a-run.previous
  if(Math.abs(out.gap)>142)return
  out.separation=g.city?Math.hypot(wrap(out.x-g.player.x),wrap(out.z-g.player.z)):Math.hypot(out.gap,out.x-g.player.x)
  out.rack.angle=out.steer
  out.rack.frontSpin=out.rack.rearSpin=out.a/.34
  out.metric=metric
  out.tape=tape
  out.other=null
  return out
}

// The two titles have independent clocks on the same road. One finish can
// own both, and then needs just one binary, one sampled pose and one car.
export class PassGhosts{
  clips=new Map()
  fast=pose()
  slide=pose()
  constructor(download=downloadLeader){this.download=download}
  async read(b,metric){
    const id=b.ghosts?.[metric],leader=b.world?.[metric]?.[0]
    if(!id||!leader)throw Error('Missing leader')
    let task=this.clips.get(id)
    if(!task){
      task=this.download(b.id,metric,id,leader)
      if(this.clips.size===2)this.clips.delete(this.clips.keys().next().value)
      this.clips.set(id,task)
    }
    try{
      const data=await task
      if(data.index!==b.index||data.direction!==b.direction||data.leader.name!==leader.name||
          data.duration!==leader.time||data.points!==leader.drift||data.leader.car!==leader.car||
          data.leader.handling!==leader.handling||data.weather!==leader.weather)throw Error('Stale title')
      return metric===data.key?data:{...data,key:metric}
    }catch(error){
      if(this.clips.get(id)===task)this.clips.delete(id)
      throw error
    }
  }
  clear(){this.time=this.drift=null}
  prune(b){
    if(!this.has(b,'time'))this.time=null
    if(!this.has(b,'drift'))this.drift=null
  }
  has(b,key){
    const t=this[key]
    return !!(t&&b&&b.index===t.index&&b.direction===t.direction&&b.ghosts?.[key]===t.id)
  }
  pace(g,run){
    if(!run?.active||run.waiting&&run.previous>0||g.lookBack)return
    const both=this.time&&this.time.id===this.drift?.id
    const a=sample(g,run,this.time,this.fast,both?'both':'time')
    const b=!both&&sample(g,run,this.drift,this.slide,'drift')
    if(!a)return b||undefined
    a.other=b||null
    return a
  }
}
