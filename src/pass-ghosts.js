import {rankedReflexFilm} from './reflex-ranked.js'
import {passTable} from './pass-standings.js'
import {readPracticeSlot} from './world-ghost.js'
import {carAt} from './city/record-identity.js'
import {downloadLeader} from './leader-network.js'
import {cityPose} from './leader-recorder.js'
import {wrap} from './city/grid.js'
import {tougeLength,isSharedPass,isLocalPass,sharedPassCount,mountainRoutes,mountainRoute} from './mountain-contract.js'
import {recordedMotion} from './recorded-motion.js'

const pose=()=>({rack:{}})
const packs=[],chooserCars=[]
// The published extra files contain exactly seven routes. Later courses
// need not have a recorded reference yet. Infer the bounded route count
// from the first offset, not the current runtime's course registry.
export function extraPaceDirectory(bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<116||bytes.byteLength>560000)return null
  const v=new DataView(bytes),base=v.getUint32(0),count=(base-4)/16
  if(!Number.isInteger(count)||count<7||count>mountainRoutes.length-sharedPassCount||
    base>bytes.byteLength||v.getUint32(base-4)!==bytes.byteLength)return null
  let previous=base
  for(let i=4;i<base;i+=4){
    const offset=v.getUint32(i)
    if(offset<previous||offset>bytes.byteLength)return null
    previous=offset
  }
  return {base,count}
}
// A missing historical replay cannot be reconstructed from a score.
// Use a separate, clearly identified practice run. Never enter it into a
// ranked board, attach it to the winner's name or offer it as Watch #1.
function practicePack(city,extra=false){
  const k=(extra?2:0)+(city?1:0)
  const file=extra?(city?'city-extra-paces.hwg':'solo-extra-paces.hwg'):city?'paces.hwg':'solo-paces.hwg'
  packs[k]??=fetch(new URL(file,document.baseURI)).then(async response=>{
    if(!response.ok)throw Error('Missing practice runs')
    const data=await response.arrayBuffer()
    if(data.byteLength>560000||(extra?!extraPaceDirectory(data):data.byteLength<132))throw Error('Invalid practice pack')
    return data
  }).catch(error=>{packs[k]=null;throw error})
  return packs[k]
}
function readPractice(bytes,index,direction,city){
  const lines=unpackLines(bytes,index,direction,city,true)
  // The chooser only needs two model IDs. Do not retain pose copies or
  // a mutable sampler beyond the lifetime of the board that owns them.
  if(index===0&&direction===1)chooserCars[city?1:0]={time:lines.time?.variant,drift:lines.drift?.variant}
  return lines
}
const decodeNow=decode=>decode()
export async function practiceLines(index,direction,city=false,ready=decodeNow){
  const extra=!isSharedPass(index)
  if(extra&&(!isLocalPass(index)||city&&mountainRoute(index).pose===null||![-1,1].includes(direction)))return ready(()=>null)
  const bytes=await practicePack(city,extra)
  return ready(()=>extra?unpackExtraLines(bytes,index,direction,city,true):readPractice(bytes,index,direction,city))
}
// Share the raw fetch above. After it resolves, the first interested seat
// (or ranked film) decodes both lines synchronously; everyone else reuses
// them. No owner means no copies and no cached "missing" result on re-entry.
export function readBoardPractice(b,current){
  return practiceLines(b.index,b.direction,b.city,decode=>{
    if(current()&&b.lines===undefined)b.lines=decode()
  })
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
// The session owns fetch().arrayBuffer() results and never mutates them.
// External callers retain ownership of their buffer: snapshot one film, not
// a view into mutable caller memory. No change to network tape validation.
function unpackSlot(v,a,b,index,direction,city,local,borrow){
  const leader={name:'ReflexCore',handling:'sport',weather:'clear',car:carAt(v.getUint8(a+6)),
    time:v.getUint32(a+8),drift:v.getUint32(a+12)}
  const pack=borrow?v.buffer:v.buffer.slice(a,b)
  return readPracticeSlot(pack,borrow?a:0,borrow?b:b-a,passTable(direction,city),index,leader,local)
}
export function unpackLines(bytes,index,direction,city=false,borrow=false){
  if(!isSharedPass(index))return {time:null,drift:null}
  const v=new DataView(bytes)
  const read=(key,n)=>{
    const slot=(4*index+(direction===1?1:0)+n)*4
    const a=v.getUint32(slot),b=v.getUint32(slot+4)
    if(a<132||b>v.byteLength||b-a<64)return
    const tape=unpackSlot(v,a,b,index,direction,city,false,borrow)
    if(tape)return {...tape,id:'reference-'+slot,key,reference:true}
  }
  return {time:read('time',0),drift:read('drift',2)}
}
// Local-only routes have four optional slots each, in the same metric and
// direction order as the base pack. The tape binds its exact layout and car.
export function unpackExtraLines(bytes,index,direction,city=false,borrow=false){
  const directory=extraPaceDirectory(bytes)
  if(!directory||!isLocalPass(index)||index-sharedPassCount>=directory.count||
    city&&mountainRoute(index).pose===null||![-1,1].includes(direction))return null
  const v=new DataView(bytes)
  const read=(key,n)=>{
    const slot=(4*(index-sharedPassCount)+(direction===1?1:0)+n)*4
    const a=v.getUint32(slot),b=v.getUint32(slot+4)
    if(a<directory.base||b>v.byteLength||b-a<64)return undefined
    const tape=unpackSlot(v,a,b,index,direction,city,true,borrow)
    if(tape&&(key!=='drift'||tape.points>0))return {...tape,id:'reference-extra-'+(city?'city-':'solo-')+slot,key,reference:true}
  }
  const time=read('time',0),drift=read('drift',2)
  return time||drift?{time,drift}:null
}
function distinct(a,b){
  return !a||!b||a.duration!==b.duration||a.points!==b.points||a.variant!==b.variant
}
function sameFinish(a,b){
  if(!a||!b||a.official!==b.official)return false
  if(a.id===b.id)return true
  // Our local PB may also be this Global title under a server-assigned
  // clip ID. Render one ghost when both tapes describe that exact finish.
  return !a.reference&&!b.reference&&!!a.personal!==!!b.personal&&!distinct(a,b)&&
    a.leader.name===b.leader.name&&a.leader.handling===b.leader.handling&&a.weather===b.weather
}
function sample(g,run,tape,out,metric,showName){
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
  recordedMotion(tape).sample(run.elapsed,out)
  out.showName=showName
  out.metric=metric
  out.filmMs=run.elapsed
  out.tape=tape
  out.other=null
  return out
}

export async function readRankedReflexFilm(b,leader,metric){
  if(!b.lines)await practiceLines(b.index,b.direction,b.city,decode=>{b.lines??=decode()})
  const data=rankedReflexFilm(b,leader,metric,b.lines)
  if(!data)throw Error('Official recording unavailable')
  return data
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
      task=leader.official===true?readRankedReflexFilm(b,leader,metric):this.download(b.id,metric,id,leader)
      if(this.clips.size===2)this.clips.delete(this.clips.keys().next().value)
      this.clips.set(id,task)
    }
    try{
      const data=await task
      if(data.id!==id||data.kind!==passTable(b.direction,b.city)||data.index!==b.index||data.direction!==b.direction||data.leader.name!==leader.name||
          data.duration!==leader.time||data.points!==leader.drift||data.leader.car!==leader.car||
          data.leader.handling!==leader.handling||data.weather!==leader.weather)throw Error('Stale title')
      return metric===data.key?data:{...data,key:metric}
    }catch(error){
      if(this.clips.get(id)===task)this.clips.delete(id)
      throw error
    }
  }
  clear(){
    this.time=this.drift=this.timeLocal=this.driftLocal=this.timeRef=this.driftRef=null
    this.localSource=null
    // Reuse the two scratch poses, not their last recordings (whose
    // samplers own motion prefixes and can outlive an evicted board).
    this.fast.tape=this.slide.tape=this.fast.other=this.slide.other=null
  }
  local(lines,time,drift){
    this.timeLocal=time?lines?.time??null:null
    this.driftLocal=drift?lines?.drift??null:null
  }
  selected(key){
    return key==='time'?this.time??this.timeLocal??this.timeRef:this.drift??this.driftLocal??this.driftRef
  }
  // Keep the verified leaderboard clips independent of fallbacks so a
  // later fetch or a per-category toggle can replace one line at a time.
  practice(lines,time,drift){
    this.timeRef=this.driftRef=null
    if(!lines)return
    const fast=this.time??this.timeLocal,slide=this.drift??this.driftLocal
    if(time&&!fast)this.timeRef=distinct(slide,lines.time)?lines.time:lines.drift
    if(drift&&(!slide||sameFinish(fast,slide))){
      this.driftRef=distinct(fast??this.timeRef,lines.drift)?lines.drift:lines.time
    }
  }
  prune(b){
    this.timeRef=this.driftRef=null
    if(!this.has(b,'time'))this.time=null
    if(!this.has(b,'drift'))this.drift=null
    const scope=this.localSource?.board
    if(scope!==b){this.localSource=null;this.local(null,false,false)}
  }
  has(b,key){
    const t=this[key]
    return !!(t&&b&&t.kind===passTable(b.direction,b.city)&&b.index===t.index&&b.direction===t.direction&&b.ghosts?.[key]===t.id)
  }
  pace(g,run,showNames=true){
    if(!run?.active||run.waiting&&run.previous>0)return
    const time=this.selected('time'),drift=this.selected('drift')
    const both=time&&!time.reference&&sameFinish(time,drift)
    const a=sample(g,run,time,this.fast,both?'both':'time',showNames)
    const b=sample(g,run,both?this.driftRef:drift,this.slide,'drift',showNames)
    if(!a)return b||undefined
    a.other=b||null
    return a
  }
}
