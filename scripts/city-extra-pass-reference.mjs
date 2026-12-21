// Offline, unranked native City reference lines for the rebuilt local roads.
// Run with Node after integrating the local HWG decoder. Never posts scores.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {markLocalPassTape,readLocalPassTape,readTape} from '../src/world-ghost.js'
import {City} from '../src/city/drive.js'
import {ridgePoint,validLocation} from '../src/city/ridge-road.js'
import {climbs,crest} from '../src/city/climbs.js'
import {wrap,clamp,angle} from '../src/city/atlas.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'
import {selectPass,tougeCurvature,tougeLength} from '../src/touge-track.js'
import {PassRun} from '../src/pass-run.js'
import {passTable,validFinish} from '../src/pass-standings.js'
import {PassRecorder} from '../src/leader-recorder.js'

const weather='clear',name='ReflexCore',first=8,last=10
// Same sparse route-major directory as standalone local practice. Empty
// slots 11–14 stay empty: they have no native City pose. Each route owns
// [time uphill, time downhill, drift uphill, drift downhill].
const directory=Buffer.alloc(116),tapesOut=new Map()
for(const gate of climbs.filter(g=>g.index>=first&&g.index<=last))
for(const slide of [false,true]){
  // The shorter brake jab gets the deliberate Vesper slide through its
  // shoulder cleanly before the return to the streets.
  const driftSpeed=gate.index===10?24.8:25.2,driftJab=gate.index===10?.180:.192
  selectPass(gate.index)
  const commands=[],finishes=[],tapes=new Map()
  const bearing=gate.dir>0?Math.PI:0
  // Stay on the main lane using ordinary driving inputs, turn
  // around on the actual summit apron, and return to the city.
  function drive(playback){
    const game=new City(1,1,'sport'),p=game.player
    setWeather(game,weather)
    game.travel(gate.id)
    const start=game.warps
    const results=[],run=new PassRun((card,bytes)=>{
      results.push(card)
      assert(bytes,gate.name+' valid 20 Hz recording')
      const encoded=Buffer.from(bytes).toString('base64')
      if(playback)assert.equal(encoded,tapes.get(card.direction))
      else tapes.set(card.direction,encoded)
    },new PassRecorder())
    run.bind(game,-1)
    let stage=0,hold=0,flick=0,cool=0
    const limit=playback?commands.length:54000
    for(let i=0;i<limit;i++){
      if(!playback){
        if(stage===2&&!p.ridge)break
        if(stage===0&&p.climb>=crest+6)stage=1
        if(stage===1&&Math.abs(angle(p.azimuth-bearing))>Math.PI-.14)stage=2
        let target=stage===1?6.6:Math.min(slide?driftSpeed:27,7+Math.max(0,Math.abs(p.climb-crest)-9)*.26)
        // Estimate a comfortable entry speed from the next sixty metres.
        const sign=stage===2?-1:1
        for(let d=0;d<=60&&stage!==1;d+=6){
          const s=clamp(crest-p.climb-sign*d,0,tougeLength)
          const bend=Math.abs(tougeCurvature(s))
          target=Math.min(target,Math.sqrt((slide?8.55:8.85)*(game.weather?.grip??1)/(bend+.00005)+Math.max(d-7,0)*10))
        }
        const aim=ridgePoint(gate,p.climb+sign*clamp(p.v*.63,5,17),stage===0&&p.climb>crest-28?-4.5:slide?-.65:0)
        const err=angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
        // Use the entry angle to pick a side. Release the handbrake and
        // steer back towards the line before setting up for another bend.
        if(slide&&p.ridge&&p.climb>240&&p.climb<crest-160&&p.v>13&&p.v<29&&Math.abs(err)>.032&&game.time>=cool){
          hold=game.time+driftJab
          cool=game.time+4.4
          flick=Math.sign(err)
        }
        const jab=game.time<hold
        commands.push({throttle:clamp(.19+(target-p.v)*.17,0,.7),brake:clamp((p.v-target-.04)*.18,0,.54),
          steer:stage===1?1:jab?.82*flick:clamp(err*3.1,-.97,.97),handbrake:jab?1:0})
      }
      game.step(stepSeconds,commands[i])
      run.tick(game)
      if(p.ridge)assert(validLocation(p))
    }
    assert.equal(p.ridge,0)
    assert.equal(game.hits,0,gate.name+' contact')
    assert.equal(game.warps,start)
    assert.deepEqual(results.map(r=>[r.direction,r.valid]),[[-1,true],[1,true]])
    if(playback)assert.deepEqual(results,finishes)
    else finishes.push(...results)
  }
  drive(false)
  drive(true)
  for(const record of finishes){
    if(slide)assert(record.drift>0,gate.name+' drift must contain a scored slide')
    const entry=validFinish({...record,name},'standard'),kind=passTable(record.direction,true)
    assert(entry&&record.forecast===weather)
    const source=Buffer.from(tapes.get(record.direction),'base64'),count=(source.length-32)/16
    assert.equal(source.readUInt16BE(16),50)
    const frames=[source.subarray(0,32)]
    for(let i=0;i<count-1;i+=4)frames.push(source.subarray(32+16*i,48+16*i))
    frames.push(source.subarray(source.length-16))
    const tape=Buffer.concat(frames)
    tape.writeUInt16BE(200,16)
    const stored=Uint8Array.from(tape)
    assert(markLocalPassTape(stored,kind,gate.index))
    const meta={...entry,weather}
    const view=readLocalPassTape(stored.buffer,kind,gate.index,meta)
    assert(view&&view.direction===record.direction&&view.index===gate.index)
    assert.equal(readTape(stored.buffer,kind,gate.index,meta),null,'No public tape compatibility')
    const slot=(gate.index-first)*4+(slide?2:0)+(record.direction===1?1:0)
    tapesOut.set(slot,stored)
    console.error(JSON.stringify({course:gate.name,metric:slide?'drift':'time',dir:record.direction,...entry}))
  }
}
assert.equal(tapesOut.size,12)
let offset=directory.length
const blocks=[directory]
for(let slot=0;slot<28;slot++){
  directory.writeUInt32BE(offset,slot*4)
  const tape=tapesOut.get(slot)
  if(tape){blocks.push(tape);offset+=tape.length}
}
directory.writeUInt32BE(offset,112)
writeFileSync(new URL('../public/city-extra-paces.hwg',import.meta.url),Buffer.concat(blocks))
