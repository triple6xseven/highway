// Offline reference drives, using the same vehicle, traffic and judges as
// the game. Nothing is submitted from this script or from CI.
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {DailyAttempt,dailyRide,dailyBook} from '../src/city/daily.js'
import {angle,clamp,eventById,activities} from '../src/city/atlas.js'
import {carAt,localBook,validScore} from '../src/city/records.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'

import {StreetRecorder} from '../src/leader-recorder.js'
import {readTape} from '../src/world-ghost.js'
const ghosts=process.argv.includes('--ghosts')
const driver='ReflexCore'
const day=dailyRide(process.argv[2]?Date.parse(process.argv[2]):Date.now())
const marks=new Map()
function gates(p,route,pace){
  // Aim for the inside half of each gate and smoothly cross to the
  // next one. Leave some room for a faster driver to straighten the line.
  const [speed,apex,ahead,gain,extra,pull,initiation]=pace
  const look=clamp(p.v*ahead,6,24)
  const list=route.gates
  const next=list.findIndex(g=>g.z<p.z-look-extra)
  const from=list[next<0?list.length-1:Math.max(0,next-1)],to=list[next]||from
  const u=from===to?0:clamp((from.z-p.z+look+extra)/(from.z-to.z),0,1)
  const target=route.x+apex*(from.x-route.x+(to.x-from.x)*(.5-.5*Math.cos(Math.PI*u)))
  const error=angle(Math.atan2(target-p.x,look)-p.azimuth)
  const gate=pull&&list.find(g=>g.z<p.z&&g.z>p.z-initiation)
  return {
    throttle:clamp(.17+(speed-p.v)*.25,0,.94),
    brake:clamp(.23*(p.v-speed-.12),0,.8),
    steer:gate?(gate.order%2?-.86:.86):clamp(gain*error,-1,1),
    handbrake:gate?pull:0
  }
}

function trial(id,pace,daily=false){
  const route=eventById[id]
  const commands=[]
  function run(replay){
    const game=new City(1,1,'sport'),p=game.player
    setWeather(game,'cycle')
    const book=localBook(null,undefined,'cycle')
    const events=game.events=new CityChallenges(book,driver,true,()=>{})
    if(ghosts)game.recorder=new StreetRecorder()
    const results=[]
    const save=(kind,value,spot)=>{
      const bytes=game.recorder?.finish(game,kind,value)
      if(ghosts)assert(readTape(bytes.buffer,kind,null,{value,weather:'cycle',handling:game.handling,car:carAt(p.variant)}))
      results.push({kind,value,spot,tape:bytes&&Buffer.from(bytes).toString('base64')})
    }
    events.submitGlobal=(kind,value,_,spot)=>{
      if(!daily&&validScore(kind,value))save(kind,value,spot)
    }
    game.travel(id)
    assert.equal(p.v,0)
    const start=game.warps
    if(daily)game.daily=new DailyAttempt(day,game,dailyBook(null),(value,spot)=>save('daily',value,spot))
    for(let i=0;i<(replay?commands.length:6000);i++){
      if(!replay){
        if(pace)commands.push(gates(p,route,pace))
        else commands.push({throttle:1,nitro:Math.abs(p.z-route.z)>=(id==='long'?125:175)})
      }
      game.step(stepSeconds,commands[i])
      if(replay)continue
      if(id==='drift'?p.z<=-160:results.some(r=>r.kind===(daily?'daily':route.card)))break
    }
    assert.equal(game.hits,0,id+' contact')
    assert.equal(game.warps,start)
    if(daily)assert.equal(game.daily.status,'done')
    else assert(results.some(r=>r.kind===route.card&&r.spot===id),id+' did not finish')
    return {results,handling:game.handling,car:carAt(p.variant)}
  }
  const clean=run(false)
  assert.deepEqual(run(true),clean)
  const {results,handling,car}=clean
  for(const {kind,value,spot,tape} of results){
    const suffixes=daily?[spot]:eventById[spot]?.card===kind?['',spot]:['']
    for(const suffix of suffixes){
      const board=[kind,'cycle','standard',suffix].filter(Boolean).join('/')
      const old=marks.get(board)
      const timed=['pulse','slalom','daily'].includes(kind)
      if(!old||(timed?value<old.entry.value:value>old.entry.value))
        marks.set(board,{board,course:daily?day.title:route.title,entry:{name:driver,value,handling,car},tape})
    }
  }
}

for(const route of activities)if(['radar','jump'].includes(route.card))trial(route.id)
const pulse=[32,.34,.58,3.3,6],slalom=[27,.45,.59,3.2,4]
trial('pulse',pulse)
trial('slalom',slalom)
trial('drift',[27,.46,.62,3,0,.43,17])
trial('drift',[25,.46,.62,3,0,.325,16])
trial('drift',[29,.46,.62,3,0,.6,19])
trial(day.spot,day.spot==='pulse'?pulse:day.spot==='slalom'?slalom:[45,.5,.62,3.3,6],true)
console.log(JSON.stringify([...marks.values()],null,2))
