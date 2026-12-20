import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {mountainZoom} from '../src/mountain-camera.js'
import {passChase} from '../src/city/pass-camera.js'
import {climbs} from '../src/city/climbs.js'
import {sampleRoad} from '../src/city/ridge-road.js'

const zoom=slip=>mountainZoom(slip,0,0,0,0,1)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} vs ${b}`)

test('mountain lens ignores tiny countersteer and keeps the road framed through a spin',()=>{
  const base=zoom(0),working=zoom(.45)-base
  assert.ok(zoom(.01)-base<.00005)
  assert.ok(working>.03&&working<.04,'ordinary drifts retain their framing cue')
  assert.ok(zoom(Math.PI)-base<.072)
  for(const slip of [.01,.45,Math.PI/2,Math.PI-1e-4]){
    near(zoom(slip),zoom(-slip))
    near(zoom(slip),zoom(slip+2*Math.PI))
  }
  near(mountainZoom(.45,.5,.5,.2,.1,1)-zoom(.45),.5*.137+.5*.116+.2*.032-.1*.07)
})

test('Foxfire chase holds the reduced-motion lens in both directions, including look-back',()=>{
  const gate=climbs.find(g=>g.name==='Foxfire Steps'),d=658,road=sampleRoad(gate,d,{})
  for(const dir of [-1,1]){
    const azimuth=Math.atan2(dir*road.fx,-dir*road.fz)
    const chase=passChase(),cam=new PerspectiveCamera()
    for(const lookBack of [false,true])for(const slip of [0,.45,-.66,Math.PI]){
      const player=Object.freeze({ridge:gate.index+1,climb:d,azimuth,slip,v:59,nitro:.8,roll:.04,airY:.1,strut:.04,x:road.x,z:road.z})
      chase({player,ground:{side:0},lookBack},cam,896,414,null,false,false,1/60,0,1,false,true)
      near(cam.fov,2*Math.atan(.493*zoom(0))*180/Math.PI)
    }
  }
})
