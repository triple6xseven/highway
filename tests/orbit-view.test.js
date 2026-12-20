import test from 'node:test'
import assert from 'node:assert/strict'
import {makeOrbitView} from '../src/orbit-pass/view.js'
import {earthLand,paintEarth} from '../src/orbit-pass/earth.js'
import {orbitTrack} from '../src/orbit-pass/track.js'
import {groundHeight,obstaclePose,OrbitRun} from '../src/orbit-pass/engine.js'

test('Earth uses original bounded local pixels and visibly maps land and sea',()=>{
  for(const [lon,lat] of [[-98,39],[-61,-9],[25,8],[42,53],[134,-25],[-47,73]])assert(earthLand(lon,lat))
  for(const [lon,lat] of [[-141,20],[-36,31],[60,-23],[100,-58]])assert(!earthLand(lon,lat))
  const a=paintEarth(64,32),b=paintEarth(64,32)
  assert.deepEqual(a,b)
  assert.equal(a.length,64*32*4)
  assert(a.every((value,i)=>i%4!==3||value===255))
  const at=(lon,lat)=>a.slice((Math.floor((lat+90)/180*32)*64+Math.floor((lon+180)/360*64))*4).slice(0,3)
  const [lr,lg,lb]=at(-98,39),[wr,wg,wb]=at(-141,20)
  assert(lg>lb&&wb>wg&&lr>wr,'Land and open ocean remain different even at small texture resolution')
})
test('Orbit scene shares simulation wheel height, hazard movement and gap clearance without a WebGL context',()=>{
  const view=makeOrbitView(orbitTrack)
  try{
    const car=view.scene.getObjectByName('ORBIT · local driver')
    const station=view.scene.getObjectByName('ORBIT · opaque station decks')
    assert(station&&!station.material.transparent)
    const points=station.geometry.getAttribute('position')
    const centreSegments=[]
    for(let i=0;i<points.count;i+=3){
      const ids=[i,i+1,i+2]
      const a=ids.map(j=>-points.getZ(j)),b=ids.map(j=>points.getX(j))
      if(Math.min(...b)<0&&Math.max(...b)>0)centreSegments.push([Math.min(...a),Math.max(...a)])
    }
    for(let i=1;i<orbitTrack.platforms.length;i++){
      const lo=orbitTrack.platforms[i-1].to,hi=orbitTrack.platforms[i].from
      assert(centreSegments.every(([a,b])=>b<=lo||a>=hi),'No art may suggest a driveable crossing over a gap')
    }

    const run=new OrbitRun(orbitTrack)
    const item=orbitTrack.obstacles.find(o=>o.axis==='x')
    for(const elapsed of [0,.5,1.33,4]){
      const pose=obstaclePose(orbitTrack,item,elapsed)
      const snap={...run.snapshot,x:-2.2,s:pose.s-4,y:groundHeight(orbitTrack,pose.s-4),elapsed}
      view.update(snap,1/60,{width:390,height:844})
      const prop=view.scene.getObjectByName('ORBIT · '+item.style+' '+item.s)
      assert.deepEqual(prop.position.toArray(),[pose.x,pose.y,-pose.s])
      assert.equal(car.position.x,snap.x)
      assert.equal(car.position.y,snap.y+.012)
      assert.equal(car.position.z,-snap.s)
      assert.equal(view.camera.aspect,390/844)
    }
    const ramp=orbitTrack.ramps[0],s=(ramp.from+ramp.to)/2
    view.update({...run.snapshot,s,y:groundHeight(orbitTrack,s)},1/60,{width:844,height:390})
    assert(car.rotation.x>.09,'A car on a takeoff ramp pitches in the actual uphill direction')
  }finally{view.dispose()}
})
test('Disposing an Orbit view releases even shared Earth and wheel resources once',()=>{
  const view=makeOrbitView(orbitTrack),resources=new Set(),calls=new Map()
  view.scene.traverse(node=>{
    if(node.geometry)resources.add(node.geometry)
    if(node.material)resources.add(node.material)
    if(node.material?.map)resources.add(node.material.map)
  })
  for(const item of resources)item.addEventListener('dispose',()=>calls.set(item,(calls.get(item)??0)+1))
  view.dispose()
  view.dispose()
  assert.equal(calls.size,resources.size)
  assert([...calls.values()].every(count=>count===1))
  assert.equal(view.scene.children.length,0)
})
