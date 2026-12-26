import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector2} from 'three'
import {rainCurtain} from '../src/rain.js'
import {setWeather,stepWeather} from '../src/conditions.js'

function fixture(mobile,width=1900,height=875){
  const u={resolution:{value:new Vector2(width,height)},clock:{value:0}}
  const streams={}
  const owner=rainCurtain(u,{storm(storm,squall){Object.assign(streams,{storm,squall})}},mobile)
  const scene=new Scene()
  const ride={seed:668,time:2,player:{v:36,steer:.1,s:40},surface:{}}
  const tick=(dt=1/60,eco=false,reduced=false,other=scene)=>{
    u.clock.value+=dt
    owner.apply(other,ride,eco,reduced,dt)
    return owner.report()
  }
  return {u,owner,ride,scene,streams,tick}
}

test('forced rain starts with bounded mobile submissions and preserves authoritative wet road',()=>{
  const {ride,streams,tick,scene}=fixture(true)
  assert.equal(tick().curtain,0)
  assert.equal(scene.children.length,0)
  setWeather(ride,'rain')
  const weather={...ride.weather}
  assert.equal(weather.rain,1)
  assert.equal(ride.surface.grip,.795)
  const first=tick()
  assert(first.curtain>0&&first.curtain<=6)
  assert(first.limit<122,'large drawing buffers lower the mobile effect cap')
  assert.equal(first.pane,0,'avoid the extra animated glass shader at onset')
  assert.equal(scene.children.length,1)
  for(let i=0;i<60;i++)tick()
  const full=tick()
  assert(full.curtain===full.limit&&full.curtain>first.curtain)
  assert.equal(scene.children[0].geometry.instanceCount,full.curtain)
  assert.deepEqual({...ride.weather},weather)
  assert.deepEqual(streams.storm.toArray(),[1,1,.32,.88])
  assert.equal(stepWeather(ride),.795)
})

test('matrix change, tunnel, disabled FX, hide and lost context never carry an already full mobile curtain',()=>{
  const {ride,owner,tick,scene}=fixture(true)
  setWeather(ride,'rain')
  for(let i=0;i<45;i++)tick()
  const warmed=tick().curtain
  assert(warmed>50)
  owner.park()
  assert.equal(scene.children.length,0)
  assert.equal(owner.report().curtain,0)
  assert(tick(55).curtain<=12,'a large suspended frame cannot bypass the onset clamp')
  ride.course={tunnel:()=>true}
  assert.equal(tick().curtain,0)
  assert.equal(scene.children.length,0)
  delete ride.course
  assert(tick().curtain<=6)
  const destination=new Scene()
  assert(tick(1/60,false,false,destination).curtain<=6)
  assert.equal(scene.children.length,0,'mesh has only one render owner')
  owner.enable(false)
  assert.equal(destination.children.length,0)
  assert.equal(tick().curtain,0)
  assert.equal(ride.weather.rain,1)
  owner.enable(true)
  assert(tick().curtain>0)
  owner.releaseGPU()
  assert.equal(scene.children.length,0)
  assert(tick().curtain<=6,'GPU cache disposal does not lose the CPU mesh or restore hot density')
})

test('low graphics and motion settings still keep mobile rain visible at a lower cost',()=>{
  const {ride,tick}=fixture(true,896,414)
  setWeather(ride,'rain')
  const normal=tick()
  const low=tick(1/60,true)
  const quiet=tick(1/60,false,true)
  assert.deepEqual([normal.limit,low.limit,quiet.limit],[176,96,44])
  assert(normal.curtain>0&&low.curtain>0&&quiet.curtain>0)
})

test('desktop keeps full weather, glass, and existing reduced mode budgets',()=>{
  const {ride,tick,scene}=fixture(false)
  setWeather(ride,'rain')
  assert.deepEqual(tick(),{curtain:1120,limit:1120,pane:1,attached:true})
  assert.deepEqual(tick(1/60,true),{curtain:286,limit:286,pane:1,attached:true})
  assert.deepEqual(tick(1/60,false,true),{curtain:93,limit:93,pane:0,attached:true})
  setWeather(ride,'clear')
  assert.equal(tick().curtain,0)
  assert.equal(scene.children.length,0)
})

test('idle rain upload is one optional immutable-geometry attempt per live owner',()=>{
  const {owner,scene,ride,tick}=fixture(true)
  const mesh=owner.shaderMeshes[0],geometry=mesh.geometry
  const bytes=Object.values(geometry.attributes).map(a=>a.array.byteLength)
  assert.deepEqual(bytes,[48,17920])
  owner.enable(false)
  assert(!owner.geometryWarmPending)
  assert(!owner.warmGeometry(()=>assert.fail('disabled rain')))
  owner.enable(true)
  assert(owner.geometryWarmPending)
  assert(owner.warmGeometry(g=>{assert.equal(g,geometry);assert.equal(mesh.parent,null);return true}))
  assert.equal(scene.children.length,0)
  assert.deepEqual(owner.report(),{curtain:0,limit:0,pane:0,attached:false})
  assert(!owner.geometryWarmPending)
  assert(!owner.warmGeometry(()=>assert.fail('duplicate idle upload')))
  owner.park()
  assert(!owner.warmGeometry(()=>assert.fail('weather park is not a GPU generation loss')))
  setWeather(ride,'rain')
  assert(tick().curtain>0)
  assert(!owner.warmGeometry(()=>assert.fail('active rain uploads through rendering')))
  owner.releaseGPU()
  assert(owner.geometryWarmPending)
  assert(owner.warmGeometry(g=>{assert.equal(g,geometry);throw Error('Optional upload unavailable')}))
  assert(!owner.warmGeometry(()=>assert.fail('failed speculative upload must not loop')))
  assert(tick().curtain>0,'failed prewarm never gates rendering')
})

test('real rain is already warm on return to the menu, desktop keeps its existing lifecycle',()=>{
  const {owner,ride,tick}=fixture(true)
  setWeather(ride,'rain')
  assert(tick().curtain>0)
  owner.shaderMeshes[0].onAfterRender()
  owner.park()
  assert(!owner.warmGeometry(()=>assert.fail('geometry already used in a real draw')))
  assert(!fixture(false).owner.warmGeometry(()=>assert.fail('desktop was not part of this prewarm change')))
})
