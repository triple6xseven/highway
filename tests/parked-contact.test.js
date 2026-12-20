import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Scene} from 'three'
import {buildMeets} from '../src/city/meet-view.js'
import {parked,parkedHidden} from '../src/city/parked.js'
import {TrafficPasses} from '../src/city/traffic.js'
import {SplitGame} from '../src/split-game.js'

const dt=1/120
const car=parked.at(-1)
const {x,y,z,id}=car

test('only an entering driver on the right deck pops a decorative car without changing a score',()=>{
  const flow=new TrafficPasses()
  const player={x,z:z-3.98,altitude:y-3.5,azimuth:Math.PI,mx:0,mz:13,v:13,tank:.71,closePasses:4}
  const game={player,trafficFlow:flow}
  flow.combo=3
  flow.until=100
  const scene=new Scene()
  const updateView=buildMeets(scene,new MeshBasicMaterial())
  const oneCar={intersectsSphere:({center:p})=>p.x===x&&p.z===z&&Math.abs(p.y-y-.81)<.01}
  const visible=()=>{
    updateView(game,oneCar,false)
    return scene.children.reduce((sum,mesh)=>sum+(mesh.visible?mesh.count:0),0)
  }
  flow.update(game,x,z-4.1,dt)
  assert.equal(visible(),1)
  assert.equal(flow.destroyed,0)
  player.altitude=y
  flow.update(game,x,player.z,dt)
  assert.equal(flow.destroyed,0,'starting inside the car does not count as a strike')
  flow.update(game,x,z-4.1,dt)
  assert.equal(flow.destroyed,1)
  assert.equal(flow.bursts[0].y,y)
  assert.equal(visible(),0)
  assert.deepEqual([flow.combo,flow.serial,flow.reward,player.closePasses,player.tank],[3,0,0,4,.71])
  flow.clock=9
  flow.update(game,x,player.z,dt)
  assert.equal(flow.destroyed,1)
  assert.equal(visible(),0,'an occupied bay stays hidden after the respawn timer')
  player.z=z-6
  flow.clock=9.3
  flow.update(game,x,z-3.98,dt)
  assert.equal(visible(),1)
  player.z=z-3.98
  flow.update(game,x,z-4.1,dt)
  assert.equal(flow.destroyed,2)
})

test('both local seats see one shared decorative impact, not damage to a second driver',()=>{
  const drivers=[{variant:0,nick:'One'},{variant:1,nick:'Two'}]
  const run=new SplitGame('city',0,drivers,{handling:'sport',weather:'clear'},97)
  const [a,b]=run.games
  a.travel('deck',0,{x,z:z-7,altitude:y,azimuth:Math.PI})
  b.travel('deck',0,{x:x-10,z:z-15,altitude:y,azimuth:Math.PI})
  for(let i=0;i<220&&!parkedHidden(a.trafficFlow,id);i++)run.advance(dt,[{throttle:.6},{}],run.now+dt*1000)
  assert.ok(parkedHidden(a.trafficFlow,id)&&parkedHidden(b.trafficFlow,id))
  assert.equal(a.trafficFlow.bursts,b.trafficFlow.bursts)
  assert.equal(a.trafficFlow.bursts.length,1)
  assert.equal(a.hits+b.hits,0)
  assert.equal(b.player.impact,0)
})
