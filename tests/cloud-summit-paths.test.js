import test from 'node:test'
import assert from 'node:assert/strict'
import {Fog,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {City} from '../src/city/drive.js'
import {climbs,crest,entryGate} from '../src/city/climbs.js'
import {ridgePoint,summitSpeed} from '../src/city/ridge-road.js'
import {makeRidge} from '../src/city/ridge-view.js'
import {passIndex,selectPass} from '../src/touge-track.js'

const gate=climbs[5]
const valley=247.16 // Ultra Auto draw distance, level 4 (122 × .28 + 213).
function sceneFor(game){
  const scene=new Scene(),menu=new Scene(),material=new MeshBasicMaterial()
  const camera=new PerspectiveCamera(54,16/9,.23,915)
  scene.fog=new Fog(0)
  const u={rough:{value:null},clock:{value:0},valleyRange:{value:valley},storm:{value:new Vector4()},
    reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:0},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  const ridge=makeRidge(scene,u,material,material)
  const preview=scene.children.at(-1),owners=scene.children[0].children[0]
  return {
    ready(){return u.passStream.resident},
    snapshot(visibleOnly=false){return owners.children.filter(chunk=>!visibleOnly||chunk.visible).flatMap(chunk=>chunk.children.map(node=>node.geometry))},
    resume(park){
      const ready=ridge.resume(park,valley),uploaded=ridge.menu(menu)
      ridge.finish()
      return {ready,uploaded}
    },
    frame(summit){
      const p=game.player,sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
      camera.position.set(p.x-6*sn,p.altitude+2.3,p.z+6*cs)
      camera.lookAt(p.x+5*sn,p.altitude+.9,p.z-5*cs)
      camera.updateMatrixWorld()
      const active=ridge(game,camera,{valley},false,summit)
      const uploaded=preview.visible
      ridge.finish()
      return {active,uploaded}
    },
    close(){ridge.release();material.dispose()}
  }
}

// Only the PC-independent scenery/launch logic is involved. No GL calls.
test('Cloud Orchard confirms City chooser eligibility, not Summit arrival provenance',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const prior=passIndex
  const outcomes=[]
  for(const kind of ['map parked','map fast','map moving','map from ridge approach','map from active ridge','retry','physical lens','physical lens from aim','saved summit cold','saved summit cached']){
    const g=new City(1234),f=sceneFor(g)
    let uploads=0
    const prep=n=>{for(let i=0;i<n;i++){now+=16;if(f.frame(gate).uploaded)uploads++}}
    try{
      if(kind==='map parked'||kind==='map fast'||kind==='map moving'){
        if(kind==='map moving')Object.assign(g.player,{mx:1.3})
        prep(kind==='map fast'?6:96)
      }else if(kind==='physical lens from aim'){
        const x=gate.x-entryGate.side*gate.dir,z=gate.z-10*gate.dir
        assert.equal(g.travel(gate.id,0,{x,z,azimuth:Math.PI}),true)
        Object.assign(g.player,{v:summitSpeed,mx:0,mz:gate.dir*summitSpeed})
        for(let i=0;i<600&&!g.portalStart;i++){
          g.step(1/120,{throttle:.25})
          if(i%4===0&&!g.portalStart&&f.frame(null).uploaded)uploads++
        }
        assert.equal(g.portalStart,true,'drove the full approach into the bottom lens')
      }else if(kind==='map from ridge approach'||kind==='map from active ridge'||kind==='retry'||kind==='physical lens'){
        const active=kind==='map from active ridge'||kind==='retry'
        const d=active?crest-1260:kind==='physical lens'?entryGate.d-.08:9
        const q=ridgePoint(gate,d,kind==='physical lens'?entryGate.side:0)
        assert.equal(g.travel(gate.id,0,q),true)
        if(active||kind==='map from ridge approach')prep(96)
        if(kind==='physical lens'){
          Object.assign(g.player,{v:summitSpeed,mx:0,mz:gate.dir*summitSpeed})
          for(let i=0;i<20&&!g.portalStart;i++)g.step(1/120,{throttle:.25})
          assert.equal(g.portalStart,true,'crossed the real lower lens')
        }
      }else{
        assert.equal(g.travel(gate.id,0,ridgePoint(gate,crest+9,0)),true)
        if(kind==='saved summit cached'){
          for(let i=0;i<20;i++){
            const state=f.resume(g.player)
            if(state.uploaded)uploads++
            if(state.ready)break
          }
        }
      }
      const resident=f.ready(),builtBefore=f.snapshot()
      if(!kind.startsWith('physical lens')&&!kind.startsWith('saved summit'))assert.equal(g.startRidge(gate,1),true)
      if(!kind.startsWith('saved summit')){
        assert.equal(g.portalStart,true)
        assert.equal(g.player.v,summitSpeed)
        assert.ok(Math.abs(g.player.climb-(crest+9))<.01)
      }
      assert.equal(f.frame(null).active,true)
      const startupBuilt=f.ready()-resident
      outcomes.push({kind,resident,startupBuilt,uploads,newVisible:f.snapshot(true).filter(o=>!builtBefore.includes(o)).length/3,reused:f.snapshot().filter(o=>builtBefore.includes(o)).length/3})
    }finally{f.close();selectPass(prior);now+=2000}
  }
  t.diagnostic(JSON.stringify(outcomes))
  const by=Object.fromEntries(outcomes.map(o=>[o.kind,o]))
  assert.equal(by['map parked'].resident,3)
  assert.equal(by['map parked'].uploads,3)
  assert.equal(by['map parked'].reused,3)
  assert.equal(by['map parked'].newVisible,0,'extra first-draw work does not draw the newly built chunk')
  for(const name of ['map fast','map moving','map from ridge approach','physical lens','saved summit cold']){
    assert.equal(by[name].resident,0,name)
    assert.equal(by[name].uploads,0,name)
    assert.ok(by[name].startupBuilt>by['map parked'].startupBuilt,name)
  }
  assert.ok(by['physical lens from aim'].uploads>0,'an ordinary aimed approach has its own, separate warming')
  assert.ok(by['physical lens from aim'].newVisible<by['physical lens'].newVisible)
  assert.equal(by['map from active ridge'].uploads,0)
  assert.equal(by.retry.uploads,0)
  assert.ok(by['saved summit cached'].resident>0)
  assert.equal(by['saved summit cached'].uploads,by['saved summit cached'].resident)
  assert.equal(by['saved summit cached'].startupBuilt,0)
})
