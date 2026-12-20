import assert from 'node:assert/strict'
import test from 'node:test'
import {Object3D,Scene} from 'three'
import {makeEffects} from '../src/effects.js'
import {NitroView} from '../src/nitro-view.js'

const approach=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,`${a} vs ${b}`)

test('visual nitro eases into a quick pulse and preserves held feedback at 30, 60 and 120 Hz',()=>{
  const traces=[]
  for(const fps of [30,60,120]){
    const view=new NitroView(),dt=1/fps,trace=[]
    let last=0,biggest=0
    for(let i=1;i<=fps*2;i++){
      const requested=i<=fps||i>fps*1.7?1:0
      const cue=view.update(requested,dt,true)
      biggest=Math.max(biggest,Math.abs(cue-last))
      last=cue
      if(i%(fps/30)===0)trace.push(cue)
    }
    assert(biggest<.30)
    assert(trace[2]>.5&&trace[2]<.7,'a quick press retains an obvious but eased cue')
    assert(trace[29]>.99,'a held press still reaches full visual strength')
    assert(trace[36]<.15&&trace[36]>0,'release eases to the normal camera')
    traces.push(trace)
    assert.equal(view.update(1,1,false),0,'reduced motion or leaving the drive clears the cue')
    view.update(1,.1,true)
    assert.equal(view.update(0,0,true,true),0,'a new road/warp cannot inherit the old pinch')
    assert.equal(view.update(NaN,.1,true),0)
  }
  for(const trace of traces)trace.forEach((value,i)=>near(value,traces[0][i]))
})

test('City and Downhill keep full exhaust, while boost is a short local pulse instead of a screen-overlay draw',()=>{
  for(const kmh of [43,160])for(const city of [true,false])for(const eco of [true,false]){
    const scene=new Scene(),hero=new Object3D(),fx=makeEffects(scene),view=new NitroView()
    hero.userData.exhaust=[[.3,.4,.5]]
    const [plume,sparks,rush]=scene.children,player={v:kmh/3.6,s:1500,airY:0,pitch:0,roll:0,azimuth:city?0:undefined,nitro:0}
    const speed=(v,min,max)=>{const a=Math.max(0,Math.min(1,(v-min)/(max-min)));return a*a*(3-2*a)}
    const d=1/60
    let physical=0,powerTop=0,ignitionTop=0
    for(let i=0;i<96;i++){
      physical=approach(physical,i<36?1:0,city?37:18,d)
      player.nitro=physical
      const cue=view.update(physical,d,true)
      fx.update(hero,player,d,false,false,false,eco,0,false,cue)
      assert.equal(rush.visible,speed(player.v,city?15:26,city?49:65)>.035)
      if(rush.visible)assert.equal(rush.geometry.instanceCount,eco?12:20)
      if(plume.visible)near(plume.material.uniforms.power.value,physical)
      if(sparks.visible)assert.equal(sparks.geometry.instanceCount,eco?8:24)
      powerTop=Math.max(powerTop,plume.material.uniforms.power.value)
      const ignition=plume.material.uniforms.ignition.value
      ignitionTop=Math.max(ignitionTop,ignition)
      if(i>=42)assert.equal(ignition,0,'feathered tail adds no second ignition')
    }
    assert.equal(scene.children.length,3,'no additional geometry pool or draw pass')
    assert(powerTop>.99&&ignitionTop>.3,`${city?'City':'Downhill'} still gives a clear held boost cue`)
    player.nitro=1
    fx.update(hero,player,d,false,true,false,eco,0,false,view.update(1,d,false))
    assert.equal(rush.visible,false)
    assert.equal(sparks.visible,false)
    assert.equal(plume.visible,true)
    assert.equal(plume.material.uniforms.tech.value,0)
    assert.equal(plume.material.uniforms.ignition.value,0)
    near(plume.material.uniforms.power.value,1)
  }
})

test('a 120 ms physical button tap is visible without jumping to the held framing',()=>{
  const dt=1/120,view=new NitroView()
  let raw=0,peak=0,after=1
  for(let i=1;i<=120;i++){
    raw=approach(raw,i<=14?1:0,18,dt)
    const cue=view.update(raw,dt,true)
    peak=Math.max(peak,cue)
    if(i===14)assert(cue>.3&&cue<.55)
    if(i===60)after=cue
  }
  assert(peak>.45&&peak<.62)
  assert(after>0&&after<.06)
})
