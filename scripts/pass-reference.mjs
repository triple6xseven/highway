// Offline reference driver. Print clean, replayed results only. There are
// no network requests here or in CI. Never submit synthetic UI fixtures.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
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
import {readTape} from '../src/world-ghost.js'
const training=process.argv.includes('--training')
const ghosts=training||process.argv.includes('--ghosts')
const weather=process.argv[2]||'cycle'
assert(['cycle','clear','rain','mist'].includes(weather))
const driver='ReflexCore'
const slides=process.argv.includes('--slides')
if(training)assert(weather==='clear'&&!slides)
// These four legs had no drift mark on the original grip run. The two
// remaining return legs still have to finish cleanly before we print.
const viaduct=3,slidePasses=[viaduct,4,5]
const cards=[]
for(const gate of climbs)for(const route of training?['time','drift']:['record']){
  const slide=route==='drift',pace=route==='time'
  if(slides&&!slidePasses.includes(gate.index))continue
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
      if(!ghosts)return
      assert(readTape(bytes.buffer,passTable(card.direction),card.index,{...card,weather}))
      const encoded=Buffer.from(bytes).toString('base64')
      if(playback)assert.equal(encoded,tapes.get(card.direction))
      else tapes.set(card.direction,encoded)
    },ghosts?new PassRecorder():null)
    run.bind(game,-1)
    let stage=0,hold=0,flick=0,cool=0
    const limit=playback?commands.length:54000
    for(let i=0;i<limit;i++){
      if(!playback){
        if(stage===2&&!p.ridge)break
        if(stage===0&&p.climb>=crest+6)stage=1
        if(stage===1&&Math.abs(angle(p.azimuth-bearing))>Math.PI-.14)stage=2
        let target=stage===1?6.6:Math.min(pace?27:slide?25.2:26,7+Math.max(0,Math.abs(p.climb-crest)-9)*.26)
        // Estimate a comfortable entry speed from the next sixty metres.
        const sign=stage===2?-1:1
        for(let d=0;d<=60&&stage!==1;d+=6){
          const s=clamp(crest-p.climb-sign*d,0,tougeLength)
          const bend=Math.abs(tougeCurvature(s))
          target=Math.min(target,Math.sqrt((pace?8.85:slide?8.55:9)*(game.weather?.grip??1)/(bend+.00005)+Math.max(d-7,0)*10))
        }
        const aim=ridgePoint(gate,p.climb+sign*clamp(p.v*.63,5,17),stage===0&&p.climb>crest-28?-4.5:slide?-.65:0)
        const err=angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
        // Use the entry angle to pick a side. Release the handbrake and
        // steer back towards the line before setting up for another bend.
        const sliding=slide||slides&&(stage===0||stage===2&&gate.index===viaduct)
        if(sliding&&p.ridge&&p.climb>240&&p.climb<crest-160&&p.v>13&&p.v<29&&Math.abs(err)>(slide?.032:.045)&&game.time>=cool){
          hold=game.time+(slide?.192:.22)
          cool=game.time+(slide?4.4:5.4)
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
    if(slides&&record.direction===1&&gate.index!==viaduct)continue
    if(slides||slide)assert(record.drift>0)
    const entry=validFinish({...record,name:driver},'standard')
    assert(entry&&record.forecast===weather)
    cards.push({board:[passTable(record.direction),weather,'standard',gate.index].join('/'),course:gate.name,entry,tape:tapes.get(record.direction)})
  }
}
// The unranked practice file is a directory of 32 exact 5 Hz excerpts.
// Keep the original finish sample even when the last step is shorter.
if(training){
  const offsets=Buffer.alloc(33*4)
  const files=cards.map(({tape,board,entry},i)=>{
    const src=Buffer.from(tape,'base64'),count=(src.length-32)/16
    assert.equal(src.readUInt16BE(16),50)
    const blocks=[src.subarray(0,32)]
    for(let n=0;n<count-1;n+=4)blocks.push(src.subarray(32+16*n,48+16*n))
    blocks.push(src.subarray(src.length-16))
    const result=Buffer.concat(blocks)
    result.writeUInt16BE(200,16)
    const [kind,weather,,gate]=board.split('/')
    const view=readTape(Uint8Array.from(result).buffer,kind,+gate,{...entry,weather})
    assert(view&&view.index===Math.floor(i/4)&&view.direction===(i%2?1:-1))
    return result
  })
  let offset=offsets.length
  for(const [i,file] of files.entries()){offsets.writeUInt32BE(offset,4*i);offset+=file.length}
  offsets.writeUInt32BE(offset,128)
  writeFileSync(new URL('../public/paces.hwg',import.meta.url),Buffer.concat([offsets,...files]))
}
console.log(JSON.stringify(cards,null,2))
