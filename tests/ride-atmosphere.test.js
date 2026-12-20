import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {depthAt,magicAt,routeAtmosphere,worldAt} from '../src/districts.js'
import {climbs,crest} from '../src/city/climbs.js'
import {drivingUp,ridgePoint,roadLabel} from '../src/city/ridge-road.js'

test('one atmosphere sample preserves the three independent readings, including boundary values',()=>{
  const scratch={}
  const edges=[-2520,0,2520]
  for(const gate of [470,1260,2100])for(const offset of [-68,0,68])
    for(const nudge of [-1e-10,0,1e-10])for(const lap of [-2,-1,0,1,2])
      edges.push(gate+offset+nudge+lap*2520)
  for(const start of [false,true,'crown',undefined]){
    for(const s of [...edges,...Array.from({length:2081},(_,i)=>(i-1040)*7.321)]){
      assert.equal(routeAtmosphere(s,start,scratch),scratch)
      assert.equal(scratch.stage,worldAt(s,start))
      assert.equal(scratch.sea,depthAt(s,start))
      assert.equal(scratch.magic,magicAt(s,start))
    }
  }
})

test('the actual City HUD branch takes one heading sample and preserves both labels',()=>{
  const text=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const start=text.indexOf('    const ride=p.prototype,up=')
  const end=text.indexOf('\n    if(match)text(el(\'rival\')',start)
  assert(start>=0&&end>start)
  const run=runInNewContext('(env)=>{const {p,race,crest,drivingUp,roadLabel,flightHud,isSoloNitroPractice,showFlightHud,bike,text,el,localPocket,districtName}=env;'+
    text.slice(start,end)+'}')
  const panel={firstElementChild:{}},flightHud={}
  let samples=0
  for(const gate of climbs)for(const d of [4,110,crest-35,crest-34,crest-2,crest+2]){
    for(const reverse of [false,true]){
      const p=ridgePoint(gate,d)
      p.mx=0;p.mz=0;p.prototype=0
      if(reverse)p.azimuth+=Math.PI
      const up=drivingUp(p)
      samples=0
      run({p,race:{},crest,drivingUp(p){samples++;return drivingUp(p)},
        roadLabel,flightHud,isSoloNitroPractice:()=>false,showFlightHud:assert.fail,bike:1,
        text(el,data){el.value=data},el:()=>panel,localPocket:assert.fail,districtName:assert.fail})
      assert.equal(samples,1)
      assert.equal(panel.firstElementChild.value,d>=crest-34&&up?'← City portal':(up?'↑ ':'↓ ')+gate.name)
      assert.equal(flightHud.value,up?Math.min(100,Math.floor(d*100/crest))+'% up':Math.round(d)+' m to city')
    }
  }
})
