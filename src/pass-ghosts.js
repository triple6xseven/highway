import {passTable} from './pass-standings.js'
import {readTape} from './world-ghost.js'
import {downloadLeader} from './leader-network.js'
import {cityPose} from './leader-recorder.js'
import {wrap} from './city/grid.js'
import {tougeLength,isSharedPass} from './mountain-contract.js'

const pose=()=>({rack:{}})
const packs=[],chooserCars=[]
// A missing historical replay cannot be reconstructed from a score.
// Use a separate, clearly identified practice run. Never enter it into a
// board, attach it to the winner's name or offer it as Watch #1.
function practicePack(city){
  const k=city?1:0
  packs[k]??=fetch(new URL(city?'paces.hwg':'solo-paces.hwg',document.baseURI)).then(async response=>{
    if(!response.ok)throw Error('Missing practice runs')
    const data=await response.arrayBuffer()
    if(data.byteLength<132||data.byteLength>560000)throw Error('Invalid practice pack')
    return data
  }).catch(error=>{packs[k]=null;throw error})
  return packs[k]
}
function readPractice(bytes,index,direction,city){
  const lines=unpackLines(bytes,index,direction,city)
  // The chooser only needs two model IDs. Do not retain pose copies or
  // a mutable sampler beyond the lifetime of the board that owns them.
  if(index===0&&direction===1)chooserCars[city?1:0]={time:lines.time?.variant,drift:lines.drift?.variant}
  return lines
}
export async function practiceLines(index,direction,city=false){
  if(!isSharedPass(index))return null
  return readPractice(await practicePack(city),index,direction,city)
}
export async function chooserPracticeCars(city,active){
  const k=city?1:0
  // City enters the pass page immediately before dialog.showModal().
  // Check visibility after the handoff, even when the pack is cached.
  const bytes=await practicePack(city)
  if(!active())return null
  // Slow storage may finish after a quick Summit tap. Only an active
  // chooser may copy/validate two fallback runs; another can reuse IDs.
  if(!chooserCars[k])readPractice(bytes,0,1,city)
  return chooserCars[k]
}
export function unpackLines(bytes,index,direction,city=false){
  if(!isSharedPass(index))return {time:null,drift:null}
  const v=new DataView(bytes)
  const read=(key,n)=>{
    const slot=(4*index+(direction===1?1:0)+n)*4
    const a=v.getUint32(slot),b=v.getUint32(slot+4)
    if(a<132||b>v.byteLength||b-a<64)return
    const leader={name:'ReflexCore',handling:'sport',weather:'clear',car:'Kaido',
      time:v.getUint32(a+8),drift:v.getUint32(a+12)}
    const tape=readTape(bytes.slice(a,b),passTable(direction,city),index,leader)
    if(tape)return {...tape,id:'reference-'+slot,key,reference:true}
  }
  return {time:read('time',0),drift:read('drift',2)}
}
function distinct(a,b){
  return !a||!b||a.duration!==b.duration||a.points!==b.points||a.variant!==b.variant
}
function sample(g,run,tape,out,metric){
  if(!tape||tape.kind!==passTable(run.direction,g.city)||tape.index!==run.index||tape.direction!==run.direction||run.elapsed>tape.duration+800)return
  if(g.city){
    if(!cityPose(tape,run.elapsed,out,run.previous,142))return
  }else{
    if(!tape.sample(run.elapsed,out,run.previous,142))return
    out.s=run.lap*tougeLength+out.a
    out.x=out.b
    out.airY=out.height
  }
  out.gap=out.a-run.previous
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
      if(data.kind!==passTable(b.direction,b.city)||data.index!==b.index||data.direction!==b.direction||data.leader.name!==leader.name||
          data.duration!==leader.time||data.points!==leader.drift||data.leader.car!==leader.car||
          data.leader.handling!==leader.handling||data.weather!==leader.weather)throw Error('Stale title')
      return metric===data.key?data:{...data,key:metric}
    }catch(error){
      if(this.clips.get(id)===task)this.clips.delete(id)
      throw error
    }
  }
  clear(){this.time=this.drift=this.timeRef=this.driftRef=null}
  // Keep the verified leaderboard clips independent of fallbacks so a
  // later fetch or a per-category toggle can replace one line at a time.
  practice(lines,time,drift){
    this.timeRef=this.driftRef=null
    if(!lines)return
    if(time&&!this.time)this.timeRef=distinct(this.drift,lines.time)?lines.time:lines.drift
    if(drift&&(!this.drift||this.time&&this.time.id===this.drift.id)){
      this.driftRef=distinct(this.time??this.timeRef,lines.drift)?lines.drift:lines.time
    }
  }
  prune(b){
    this.timeRef=this.driftRef=null
    if(!this.has(b,'time'))this.time=null
    if(!this.has(b,'drift'))this.drift=null
  }
  has(b,key){
    const t=this[key]
    return !!(t&&b&&t.kind===passTable(b.direction,b.city)&&b.index===t.index&&b.direction===t.direction&&b.ghosts?.[key]===t.id)
  }
  pace(g,run){
    if(!run?.active||run.waiting&&run.previous>0)return
    const both=this.time&&this.time.id===this.drift?.id
    const a=sample(g,run,this.time??this.timeRef,this.fast,both?'both':'time')
    const b=sample(g,run,both?this.driftRef:this.drift??this.driftRef,this.slide,'drift')
    if(!a)return b||undefined
    a.other=b||null
    return a
  }
}
