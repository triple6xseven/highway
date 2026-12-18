// Offline reference driver. Print clean, replayed results only. There are
// no network requests here or in CI. Never submit synthetic UI fixtures.
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {ridgePoint,validLocation} from '../src/city/ridge-road.js'
import {climbs,crest} from '../src/city/climbs.js'
import {wrap,clamp,angle} from '../src/city/atlas.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'
import {selectPass,tougeCurvature,tougeLength} from '../src/touge-track.js'
import {PassRun} from '../src/pass-run.js'
import {passTable,validFinish} from '../src/pass-standings.js'

const weather=process.argv[2]||'cycle'
assert(['cycle','clear','rain','mist'].includes(weather))
const driver='ReflexCore'
const cards=[]
for(const gate of climbs){
  selectPass(gate.index)
  const commands=[],finishes=[]
  const bearing=gate.dir>0?Math.PI:0
  // Only steer, accelerate and brake. Stay on the main lane, turn
  // around on the actual summit apron, and return to the city.
  function drive(playback){
    const game=new City(1,1,'sport'),p=game.player
    setWeather(game,weather)
    game.travel(gate.id)
    const start=game.warps
    const results=[],run=new PassRun(card=>results.push(card))
    run.bind(game,-1)
    let stage=0
    const limit=playback?commands.length:54000
    for(let i=0;i<limit;i++){
      if(!playback){
        if(stage===2&&!p.ridge)break
        if(stage===0&&p.climb>=crest+6)stage=1
        if(stage===1&&Math.abs(angle(p.azimuth-bearing))>Math.PI-.14)stage=2
        let target=stage===1?6.6:Math.min(26,7+Math.max(0,Math.abs(p.climb-crest)-9)*.26)
        // Estimate a comfortable entry speed from the next sixty metres.
        const sign=stage===2?-1:1
        for(let d=0;d<=60&&stage!==1;d+=6){
          const s=clamp(crest-p.climb-sign*d,0,tougeLength)
          const bend=Math.abs(tougeCurvature(s))
          target=Math.min(target,Math.sqrt(9*(game.weather?.grip??1)/(bend+.00005)+Math.max(d-7,0)*10))
        }
        const aim=ridgePoint(gate,p.climb+sign*clamp(p.v*.63,5,17),stage===0&&p.climb>crest-28?-4.5:0)
        const err=angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
        commands.push({throttle:clamp(.19+(target-p.v)*.17,0,.7),brake:clamp((p.v-target-.04)*.18,0,.54),
          steer:stage===1?1:clamp(err*3.1,-.97,.97)})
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
    const entry=validFinish({...record,name:driver},'standard')
    assert(entry&&record.forecast===weather)
    cards.push({board:[passTable(record.direction),weather,'standard',gate.index].join('/'),course:gate.name,entry})
  }
}
console.log(JSON.stringify(cards,null,2))
