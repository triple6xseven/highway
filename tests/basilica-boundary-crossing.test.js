import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Euler,Matrix4,Scene,Vector3} from 'three'
import {City} from '../src/city/drive.js'
import {angle,clamp,elevation,roofs} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid} from '../src/city/blocks.js'
import {bells,keep,statues} from '../src/city/keep-plan.js'
import {makeKeep} from '../src/city/keep.js'
import {streetscape} from '../src/city/monuments.js'
import {sites} from '../src/city/street-plan.js'

const west=240,east=720,road=240
const lanes=[-7.5,-5,0,5,7.5]
const low=road-9,high=road+9
const bodyMargin=1.2

test('The Glassline–Basilica boundary crossing has a continuous 18m carriageway with visible stone set back',()=>{
  for(let x=west;x<=east;x++)for(let z=low;z<=high;z+=.75){
    assert.equal(insideSolid(x,elevation(x,z)+.7,z,bodyMargin),false,'solid intrudes at '+x+', '+z)
  }

  // Check generated mesh vertices, not just the collision boxes. The two
  // nearest naves are deliberately left on the shoulder behind the lane.
  const scene=new Scene()
  for(const step of makeKeep(scene,{},()=>{}))void step
  const [tower,nave,arch,gate,vault]=scene.children.filter(m=>m.isInstancedMesh)
  const models={tower,nave,arch,gate,vault,spire:tower}
  const matrix=new Matrix4(),euler=new Euler(0,0,0,'YXZ'),p=new Vector3()
  for(const site of keep.filter(s=>models[s.model]&&Math.abs(s.z-road)<56)){
    matrix.makeRotationFromEuler(euler.set(0,site.turn,0,'YXZ'))
    const position=models[site.model].geometry.attributes.position
    let min=Infinity,max=-Infinity
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(matrix).multiplyScalar(site.scale)
      const x=p.x+site.x,z=p.z+site.z
      if(x<west||x>east||p.y+site.rise-elevation(x,z)>3.5)continue
      min=Math.min(min,z)
      max=Math.max(max,z)
    }
    assert(max<low||min>high,'stone intrudes at '+site.model+' '+site.x+', '+site.z)
  }

  const guards=statues.filter(s=>Math.abs(s.z-road)<28)
  assert.equal(guards.length,2,'Keep both lantern-bearing landmarks')
  for(const guard of guards){
    const verts=[]
    const painter={quad(a,b,c,d){verts.push(a,b,c,d)},box(){},brush(){},glow(){}}
    streetscape(painter,chunks[chunkIndex(guard.x,guard.z)])
    const plinth=verts.filter(([x,y,z])=>Math.abs(x-guard.x)<3&&Math.abs(z-guard.z)<4&&y<2.5)
    assert(plinth.length>=32,'Verify the actual guardian plinth has geometry')
    assert(plinth.every(([, , z])=>z>high),'Guardian art must actually leave the crossing')
  }
})

test('Ten actual lane drives cross both flanks, without impacts or a detour',()=>{
  for(const offset of lanes)for(const dir of [-1,1]){
    const z=road+offset,entry=dir>0?west:east,exit=dir>0?east:west
    const game=new City(173,0,'sport'),p=game.player,heading=dir*Math.PI/2
    assert(game.travel('keep',0,{x:entry,z,altitude:elevation(entry,z),azimuth:heading}))
    let peak=0,excursion=0
    for(let n=0;n<2600&&(exit-p.x)*dir>0;n++){
      // Anticipate half a second of actual cross-lane velocity on the camber.
      // Heading alone lags downhill tyre drift, especially under full nitro.
      // Only the ordinary, bounded steering command is fed back to the game.
      const laneError=z-p.z-.5*p.mz
      const steer=clamp(angle(heading-p.azimuth)*.90+laneError*dir*.035,-.21,.21)
      game.step(1/120,{throttle:1,nitro:true,steer})
      peak=Math.max(peak,p.v)
      excursion=Math.max(excursion,Math.abs(p.z-z))
      assert.equal(game.hits,0,'collision at '+p.x+', '+p.z)
    }
    assert((exit-p.x)*dir<=0,'unevaluated far junction')
    assert(peak>45,'normal driving must reach speed')
    assert(excursion<1.6,'the lane must not be bypassed off-road')
  }
})

function turnAlong(path){
  const [x,z]=path[0],azimuth=Math.atan2(path[1][0]-x,z-path[1][1])
  const game=new City(173,0,'sport'),p=game.player
  assert(game.travel('keep',0,{x,z,altitude:elevation(x,z),azimuth}))
  const distance=n=>Math.hypot(path[n][0]-p.x,path[n][1]-p.z)
  let pos=0,peak=0
  for(let i=0;i<3200;i++){
    while(pos<path.length-1&&distance(pos+1)<distance(pos))pos++
    if(pos>=path.length-12)break
    let j=pos
    while(j<path.length-1&&distance(j)<Math.max(4.3,p.v*.51))j++
    const heading=Math.atan2(path[j][0]-p.x,p.z-path[j][1])
    const steer=clamp(angle(heading-p.azimuth)*1.48,-1,1)
    const throttle=clamp(.19+(7.9-p.v)*.13,0,.68)
    game.step(1/120,{throttle,steer})
    peak=Math.max(peak,p.v)
    assert.equal(game.hits,0,'corner hit at '+p.x+', '+p.z)
    assert(distance(pos)<1.55,'corner relies on leaving the street')
  }
  assert(pos>=path.length-12&&peak>6,'ordinary city-speed turn must complete')
}

test('Both side avenues and the final Seven Bells gate connect to the crossing',()=>{
  const r=13
  for(const side of [-1,1])for(const direction of [-1,1]){
    const x=480+side*120,toCross=[],toGate=[]
    for(let n=100;n>0;n--){
      toCross.push([x,road+direction*(r+n*.25)])
      toGate.push([480+side*(r+n*.25),road])
    }
    for(let i=0;i<=80;i++){
      const a=i/80*Math.PI/2
      toCross.push([x-side*r*(1-Math.cos(a)),road+direction*r*(1-Math.sin(a))])
      toGate.push([480+side*r*(1-Math.sin(a)),road+direction*r*(1-Math.cos(a))])
    }
    for(let n=1;n<165;n++){
      toCross.push([x-side*(r+n*.25),road])
      toGate.push([480,road+direction*(r+n*.25)])
    }
    turnAlong(toCross)
    turnAlong(toGate)
  }
  assert.deepEqual(bells,[648,606,554,480,391,329,264])
  assert.deepEqual(keep.filter(p=>p.model==='gate').map(p=>[p.x,p.z]),[[480,606],[480,392],[480,264]])
  assert.equal(roofs.filter(p=>p.stage).length,3)
})

test('Moving the sculpture never adds or renumbers persisted street object IDs',()=>{
  // Later authored landmarks may append street IDs. Protect every ID
  // that existed when this boundary was designed, not array length today.
  const legacy=sites.slice(0,11308)
  assert.equal(legacy.length,11308)
  // Replays refer to the ID and kind, not a stored world transform. The
  // two forecourts now intentionally move their lamps; the cross-street
  // regression checks the full old records for all 11,292 untouched props.
  const digest=createHash('sha256').update(JSON.stringify(legacy.map(o=>[o.id,o.kind]))).digest('hex')
  assert.equal(digest,'4da43dc738ccfb85e30bf4e262a45bb9dfd58947032f07b50248c91b50ee701c')
})
