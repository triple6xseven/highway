import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {climbs,crest} from '../src/city/climbs.js'
import {City} from '../src/city/drive.js'
import {Drift} from '../src/drift.js'
import {passes,selectPass,tougeLength} from '../src/touge-track.js'
import {activatePass,passCommand,startPass,stepPass} from '../src/touge-run.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {downhillPilot} from './downhill-pilot.js'

const flag=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const only=flag('route'),target=Number(flag('target')??14),variant=Number(flag('car')??29)
const reports=[]
for(const gate of climbs){
  const name=gate.name
  if(only&&!name.toLowerCase().includes(only.toLowerCase()))continue
  assert.equal(passes[gate.index][0],name)
  const solo=new Drift(668,variant)
  solo.quickStart=true
  selectPass(gate.index)
  assert(startPass(solo,'practice',1,{preset:'sport'}))
  activatePass(solo,{throttle:1})
  const city=new City(668,variant,'sport')
  assert(city.startRidge(gate,1),name+' missing from real City Summit')
  reports.push(run('connected',city,gate),run('standalone',solo,gate))
}
assert(reports.length,'No matching routes')
const baseline=flag('baseline')?JSON.parse(await readFile(flag('baseline'),'utf8')):null
console.log(JSON.stringify({reports},null,2))
if(baseline)assert.deepEqual(reports,baseline.reports,'A supposedly render-only change altered fixed-step results')
for(const r of reports){
  assert(r.complete,r.mode+' '+r.name+' did not complete')
  assert.equal(r.warps,0,r.mode+' '+r.name+' used an extra warp')
  assert.equal(r.hits,0,r.mode+' '+r.name+' contacted a rail or object')
}

function run(mode,g,gate){
  const city=mode==='connected',p=g.player,warp=g.warps??0
  setWeather(g,'clear')
  const rows=createHash('sha256')
  let peak=0,lateral=0,complete=false,ticks=0
  const gates=[]
  for(;ticks<30000;ticks++){
    const u=downhillPilot(g,target)
    g.step(dt,city?u:passCommand(g,u))
    if(!city)stepPass(g)
    peak=Math.max(peak,p.v*3.6)
    if(!city)lateral=Math.max(lateral,Math.abs(p.x))
    const pose=[p.x,p.s,p.v,p.slip,city?p.z:p.heading,city?p.altitude:p.airY]
    assert(pose.every(Number.isFinite))
    rows.update(JSON.stringify([...pose,p.ridge??null,p.climb??null,p.vx,p.gear,p.rpm,p.boost,p.nitro,p.airborne,g.hits,g.warps??0]))
    const station=city?crest-p.climb:p.s
    for(const d of [60,600,1200,1800,2320,2400])if(station>=d&&!gates.some(x=>x[0]===d))
      gates.push([d,ticks+1,+p.v.toFixed(5)])
    complete=city?!p.ridge:p.s>=tougeLength
    if(complete){ticks++;break}
  }
  return {name:gate.name,mode,car:g.setup.name,complete,ticks,seconds:+(ticks*dt).toFixed(3),
    travelled:+p.s.toFixed(3),peakKmh:+peak.toFixed(3),soloLateralM:city?null:+lateral.toFixed(3),
    hits:g.hits,warps:(g.warps??0)-warp,airLandings:p.landings??0,gates,digest:rows.digest('hex')}
}
