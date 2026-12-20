import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Euler,Scene,Vector3} from 'three'
import {City} from '../src/city/drive.js'
import {angle as bearingDelta,clamp,elevation} from '../src/city/atlas.js'
import {bells,keep} from '../src/city/keep-plan.js'
import {makeKeep} from '../src/city/keep.js'
import {insideSolid} from '../src/city/blocks.js'
import {sites} from '../src/city/street-plan.js'

const west=240,east=720
const lanes=[592.5,596,600]
const outside=[lanes[0]-1.2,lanes.at(-1)+1.2]

test('The Bell court cross street clears both collision and the rendered stone',()=>{
  for(let x=west;x<=east;x++)for(let z=lanes[0];z<=lanes.at(-1);z+=.5){
    assert.equal(insideSolid(x,elevation(x,z)+.7,z,1.2),false,'collision at '+x+', '+z)
  }

  const scene=new Scene()
  for(const step of makeKeep(scene,{},()=>{}))void step
  const [tower,nave,arch,gate,vault]=scene.children.filter(m=>m.isInstancedMesh)
  const model={tower,nave,arch,gate,vault,spire:tower,inverted:tower}
  const matrix=new Matrix4(),angle=new Euler(0,0,0,'YXZ'),p=new Vector3()
  for(const site of keep){
    if(Math.abs(site.z-600)>65)continue
    matrix.makeRotationFromEuler(angle.set(0,site.turn,site.model==='inverted'?Math.PI:0,'YXZ'))
    const position=model[site.model].geometry.attributes.position
    let min=Infinity,max=-Infinity
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(matrix).multiplyScalar(site.scale)
      const x=p.x+site.x,z=p.z+site.z
      if(x<west-2.4||x>east+2.4)continue
      // An inverted chapel floats well above even the roofs of the cars.
      if(site.model==='inverted'&&p.y+130>4)continue
      min=Math.min(min,z)
      max=Math.max(max,z)
    }
    assert.ok(max<outside[0]||min>outside[1],`${site.model} at ${site.x}, ${site.z} still overlaps the paved corridor`)
  }
  // The new tower placement must not remove either approach bollard:
  // old replays and LAN impacts address props by this sequential ID.
  for(const [id,x] of [[6533,521.5],[6537,536.5]]){
    const s=sites[id]
    assert.deepEqual([s.kind,s.x,s.z],['bollard',x,576])
  }
  assert.deepEqual(bells,[648,606,554,480,391,329,264])
  assert.deepEqual(keep.filter(p=>p.model==='gate').map(p=>[p.x,p.z]),[[480,606],[480,392],[480,264]])
})

test('All three cross-street lanes run both ways beyond both cathedral flanks from a stopped car',()=>{
  for(const z of lanes)for(const dir of [-1,1]){
    const from=dir>0?west:east,to=dir>0?east:west
    const game=new City(173,0,'sport')
    assert(game.travel('keep',0,{x:from,z,altitude:elevation(from,z),azimuth:dir*Math.PI/2}))
    let peak=0
    for(let i=0; i<2600&&(to-game.player.x)*dir>0;i++){
      game.step(1/120,{throttle:1,nitro:true})
      peak=Math.max(peak,game.player.v)
      assert.equal(game.hits,0,`heading ${dir} on lane ${z}, x=${game.player.x}`)
    }
    assert((to-game.player.x)*dir<=0,`lane ${z} heading ${dir} did not reach ${to}`)
    assert(Math.abs(game.player.z-z)<.25,'straight road should not force a detour')
    assert(peak>38,'this drive must exercise more than the slow collision check')
  }
})


// Ordinary City steering follows a swept 13 m corner. After spawning at
// rest, position, yaw and velocity are all integrated by the shipping car.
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
    const steer=clamp(bearingDelta(heading-p.azimuth)*1.48,-1,1)
    const throttle=clamp(.19+(7.9-p.v)*.13,0,.68)
    game.step(1/120,{throttle,steer})
    peak=Math.max(peak,p.v)
    assert.equal(game.hits,0,`intersection collision at ${p.x}, ${p.z}`)
    assert(distance(pos)<1.55,'corner relies on drifting out of the street')
  }
  assert(pos>=path.length-12&&peak>6,'corner was not completed at city speed')
}

test('Both side streets connect, and turns into the ancient gate and central avenue stay open',()=>{
  const r=13,mid=596
  for(const side of [-1,1])for(const direction of [-1,1]){
    const x=480+side*120
    const toCross=[],toGate=[]
    for(let n=100;n>0;n--){
      toCross.push([x,mid+direction*(r+n*.25)])
      toGate.push([480+side*(r+n*.25),mid])
    }
    for(let i=0;i<=80;i++){
      const a=i/80*Math.PI/2
      toCross.push([x-side*r*(1-Math.cos(a)),mid+direction*r*(1-Math.sin(a))])
      toGate.push([480+side*r*(1-Math.sin(a)),mid+direction*r*(1-Math.cos(a))])
    }
    for(let n=1;n<165;n++){
      toCross.push([x-side*(r+n*.25),mid])
      toGate.push([480,mid+direction*(r+n*.25)])
    }
    turnAlong(toCross)
    turnAlong(toGate)
  }
})
