import {profiles} from './physics/profiles.js'
import { Drift } from './drift.js'
import { configureDrive } from './physics/session.js'
import { stepSeconds,ruleset,axleRuleset,hasAxleRules } from './physics/version.js'
import {tougeVersion,mountainRoute} from './mountain-contract.js'
import { tougeCourse,passIndex } from './touge-track.js'

const range=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const frameLimit=120*360
const ghostVersion=1
// An accepted UI ticket owns only its immutable source, never the verifier's
// simulation. Retrying it creates a fresh ghost even if another check finished.
const checkedTapes=new WeakMap()
const copyCommand=()=>({steer:0,throttle:0,brake:0,handbrake:0,nitro:false})
export const events=['practice','attack','slide']
const ghostLayout=index=>(mountainRoute(index)?.layout??1)>1?{index,layout:mountainRoute(index).layout}:{}
export const tougeKey=(event,direction,index=passIndex)=>{
  const {layout}=ghostLayout(index)
  return 'highway.touge.'+tougeVersion+'.'+axleRuleset+(layout?'.pass'+index+'.layout'+layout:'')+'.'+event+'.'+direction
}
export function formatTime(ticks) {
  const ms=Math.round(1000*ticks/120)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}

// Reuse the same course and setup for the runner and a replay. Time Attack
// records the precise quantized commands that were consumed, not a path.
export function setupPass(game,direction,options={}) {
  const version=options.version??ruleset
  if(game.handling || ![1,-1].includes(direction) || !hasAxleRules(version))return false
  game.course=tougeCourse(direction,options.index??passIndex)
  Object.assign(game.player,{s:0,x:0,v:0,gear:1,rpm:900})
  game.curvature=game.course.curvature(0)
  return configureDrive(game,options.preset==='pro'||options.preset==='noobies'?options.preset:'sport',options.tuning,options.analog,version)
}

function write(buffer,index,command) {
  buffer[index]=Math.round(127*Math.max(-1,Math.min(1,command.steer||0)))+127
  buffer[index+1]=Math.round(255*Math.max(0,Math.min(1,command.throttle||0)))
  buffer[index+2]=Math.round(255*Math.max(0,Math.min(1,command.brake||0)))
  buffer[index+3]=Math.round(255*Math.max(0,Math.min(1,command.handbrake||0)))
  buffer[index+4]=command.nitro?1:0
}

function read(buffer,index,out) {
  out.steer=(buffer[index]-127)/127
  out.throttle=buffer[index+1]/255
  out.brake=buffer[index+2]/255
  out.handbrake=buffer[index+3]/255
  out.nitro=!!buffer[index+4]
  return out
}

export function startPass(race,event,direction,options={},record=null) {
  if(!events.includes(event) || !setupPass(race,direction,event==='practice'?options:{}))return false
  race.surface.practice=event==='practice'
  race.pass={event,direction,ticks:0,started:false,finished:false,invalid:false,
    command:copyCommand(),input:event==='attack'?new Uint8Array(frameLimit*5):null,
    target:null,lead:null}
  const run=race.pass
  if(record && event==='attack') {
    const index=race.course.index,proof=checkedTapes.get(record)
    const source=proof?(proof.direction===direction&&proof.index===index?proof.json:null):
      typeof record==='string'&&verifyPass(record,direction,index)?record:null
    const target=source?decodePass(source,direction,index):null
    if(target) {
      run.target=target
      race.ghost={remote:target.game.player,friend:{...target.profile,nick:'Best run'},rules:{length:0}}
    }
  }
  return true
}

export function activatePass(race,command) {
  const run=race.pass
  if(!run.started && (command.throttle>.01 || command.nitro))run.started=true
  return run.started
}

export function passCommand(race,command) {
  const r=race.pass
  if(!r.input || r.ticks>=frameLimit)return command
  write(r.input,5*r.ticks,command)
  return read(r.input,5*r.ticks,r.command)
}

export function stepPass(race) {
  const run=race.pass
  if(run.finished || !run.started)return
  const index=run.ticks++
  if(run.target){
    const t=run.target
    if(index<t.ticks)t.game.step(stepSeconds,read(t.bytes,index*5,t.command))
    run.lead=race.player.s-t.game.player.s
    if(index+1===t.ticks && Math.abs(t.game.player.s-race.course.length)>2){
      run.target=null
      race.ghost=null
      run.lead=null
    }
  }
  if(run.event==='practice')return
  if(run.ticks>frameLimit || race.judge.lockout || race.judge.rejoin)run.invalid=true
  run.finished=race.player.s>=race.course.length
}

function hash(data) {
  let n=2166136261
  for(let i=0;i<data.length;i++)n=Math.imul(n^data[i],16777619)
  return n>>>0
}

export function encodePass(race,paint) {
  const r=race.pass
  if(!r?.finished || r.invalid || r.event!=='attack' || r.ticks>frameLimit)return ''
  const data=r.input.subarray(0,r.ticks*5)
  let text=''
  for(let i=0;i<data.length;i+=4096)text+=String.fromCharCode(...data.subarray(i,i+4096))
  return JSON.stringify({format:ghostVersion,course:tougeVersion,...ghostLayout(race.course.index),ruleset:race.surface.version,direction:r.direction,
    ticks:r.ticks,hits:race.hits,profile:{variant:race.player.variant,paint:paint?.paint??0,rim:paint?.rim??0,stripe:!!paint?.stripe},
    check:hash(data),inputs:btoa(text)})
}

export function decodePass(json,direction,index=passIndex) {
  if(typeof json!=='string'||json.length>frameLimit*7||!json)return null
  try{
    const {format,course,index:storedIndex,layout,ruleset:version,direction:d,ticks,hits,profile,check,inputs}=JSON.parse(json)
    const expected=ghostLayout(index)
    if(storedIndex!==expected.index || layout!==expected.layout || format!==ghostVersion || course!==tougeVersion || !hasAxleRules(version) ||
       direction!==d || ![1,-1].includes(d) || !range(ticks,2400,frameLimit)||!range(hits,0,Math.floor(ticks/60)) ||
       !range(profile.variant,0,profiles.length-1)||!range(profile.rim,0,3)||!range(profile.paint,0,6)||
       typeof profile.stripe!=='boolean'||typeof inputs!=='string'||
       inputs.length!==4*Math.ceil(ticks*5/3))return null
    const binary=atob(inputs)
    if(binary.length!==5*ticks)return null
    // TypedArray.from on a string first materialises its iterable. A full
    // six-minute tape is 216,000 bytes; allocate only the final byte slab.
    const bytes=new Uint8Array(binary.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
    if(hash(bytes)!==check)return null
    for(let i=0;i<bytes.length;i+=5)if(bytes[i]>254||bytes[i+4]>1)return null
    const game=new Drift(668,profile.variant)
    setupPass(game,direction,{index,version})
    return {game,ticks,expectedHits:hits,profile:{variant:profile.variant,rim:profile.rim,paint:profile.paint,stripe:profile.stripe},
      command:copyCommand(),bytes}
  }catch{return null}
}

// Bounded, offline verification for tests, importers and saved best runs.
// A checksum catches accidental damage. It is not evidence of a trusted score.
// A retry or reopening the pass menu should not run all 43,200 ticks again.
// Reuse only a positive verification of the exact immutable input string.
let checked='',checkedDirection=0,checkedIndex=-1,checkedTime=null
const cached=(json,direction,index)=>!!checked&&json===checked&&direction===checkedDirection&&index===checkedIndex
function simulate(t,first,end){
  for(let i=first;i<end;i++){
    t.game.step(stepSeconds,read(t.bytes,5*i,t.command))
    if(t.game.player.s>=t.game.course.length&&i<t.ticks-2)return false
  }
  return true
}
function finishCheck(t,json,direction,index){
  if(t.game.hits!==t.expectedHits || t.game.judge.rejoin || t.game.player.s<t.game.course.length-.012 ||
    t.game.player.s>t.game.course.length+1.6)return null
  checked=json
  checkedDirection=direction
  checkedIndex=index
  return checkedTime=t.ticks+240*t.expectedHits
}
const later=()=>new Promise(resolve=>setTimeout(resolve,0))
const always=()=>true
// One cursor per job. The chooser and result screen yield between small
// batches, even when the browser clock is rounded. If the driver backgrounds
// right after finishing, flush() only simulates the *remaining* inputs.
export function passCheck(json,direction,index=passIndex){
  let t,i=0,time,ticket,done=false
  function advance(sliced){
    if(done)return
    if(!t){
      if(cached(json,direction,index)){done=true;time=checkedTime;return}
      t=decodePass(json,direction,index)
      if(!t){done=true;time=null;return}
    }
    const limit=sliced?Math.min(t.ticks,i+512):t.ticks
    const deadline=sliced?performance.now()+3:0
    do{
      const end=sliced?Math.min(limit,i+32):limit
      if(!simulate(t,i,end)){done=true;time=null;return}
      i=end
    }while(i<limit&&(!sliced||performance.now()<deadline))
    if(i===t.ticks){
      done=true
      time=finishCheck(t,json,direction,index)
    }
  }
  return {
    flush(){advance(false);return time},
    get replay(){
      if(!done||time===null)return null
      if(!ticket){ticket={};checkedTapes.set(ticket,{json,direction,index})}
      return ticket
    },
    async read(active=always,yieldTask=later){
      if(!json||!active())return null
      if(cached(json,direction,index)){done=true;return time=checkedTime}
      while(!done){
        await yieldTask()
        if(!active())return null
        advance(true)
      }
      return time
    }
  }
}
export function verifyPass(json,direction,index=passIndex){
  return passCheck(json,direction,index).flush()!==null
}
