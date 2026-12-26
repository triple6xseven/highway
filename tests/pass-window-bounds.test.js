import assert from 'node:assert/strict'
import test from 'node:test'
import {Box3,Material,Scene,Sphere,Vector3} from 'three'
import {climbs,crest} from '../src/city/climbs.js'
import {makeRidge} from '../src/city/ridge-view.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {makeTouge} from '../src/touge-scenery.js'
import {passIndex,selectPass,mountainSampler} from '../src/touge-track.js'
import {eclipseEmergence} from '../src/course-design/eclipse-cathedral-scenery.js'
const emergenceBase=eclipseEmergence.map(({station,foot})=>mountainSampler(15).height(station)+foot)

// Compare to Three's independent scans of the original packed positions
// and each rendered index group. Neither uses packedWindow's reuse path.
function original(mesh,window,transform=null){
  const geo=mesh.geometry,position=geo.getAttribute('position'),index=geo.index
  const saved=geo.boundingSphere,emergence=geo.getAttribute('eclipseId')
  geo.boundingSphere=new Sphere()
  geo.computeBoundingSphere()
  // In Cathedral, revealed landmarks rise out of fixed plinths. The
  // independent sphere scan must include each tagged vertex at its plinth,
  // not just its published standing position (other routes remain exact).
  if(emergence){
    const {center,radius}=geo.boundingSphere
    let squared=radius*radius
    for(let i=0;i<position.count;i++){
      const slot=emergence.getX(i)%16
      if(slot)squared=Math.max(squared,(position.getX(i)-center.x)**2+(emergenceBase[slot-1]-center.y)**2+(position.getZ(i)-center.z)**2)
    }
    geo.boundingSphere.radius=Math.sqrt(squared)
  }
  assert.deepEqual(saved,geo.boundingSphere)
  geo.boundingSphere=saved
  assert.equal(window.count,index.count)
  const local=new Box3(),box=new Box3(),point=new Vector3(),reference=new Float32Array(window.bounds.length)
  for(let offset=0,i=0;offset<index.count;offset+=192,i+=6){
    box.makeEmpty()
    for(let j=offset;j<Math.min(index.count,offset+192);j++)box.expandByPoint(point.fromBufferAttribute(position,index.getX(j)))
    local.union(box)
    if(emergence)for(let j=offset;j<Math.min(index.count,offset+192);j++){
      const slot=emergence.getX(index.getX(j))%16
      if(slot)box.min.y=Math.min(box.min.y,emergenceBase[slot-1])
    }
    if(transform)box.applyMatrix4(transform)
    box.min.toArray(reference,i);box.max.toArray(reference,i+3)
  }
  assert.deepEqual(reference,window.bounds)
  assert.deepEqual(local,new Box3().setFromBufferAttribute(position))
}

test('all standalone and connected pass sections retain original sphere and draw-window bounds',()=>{
  const prior=passIndex,u={clock:{value:0},valleyRange:{value:335}}
  const scene=new Scene(),material=new Material()
  const connected=makeRidge(scene,u,material,material)
  const standalone=makeTouge(new Scene(),u)
  try{
    const group=scene.children[0].children[0]
    for(const gate of climbs){
      selectPass(gate.index)
      for(let piece=0;piece<20;piece++){
        const distance=piece*120+60
        const part=standalone.prepare(distance,0)
        original(part.children[0],part.userData.window)
        assert.equal(connected.resume(ridgePoint(gate,crest-distance),0),false)
        const folded=group.children.at(-1),deck=folded.children[2]
        original(folded.children[0],folded.userData.window)
        original(deck,deck.userData.window,deck.matrix)
        assert.deepEqual(deck.userData.sphere,deck.geometry.boundingSphere.clone().applyMatrix4(deck.matrix))
      }
    }
  }finally{connected.release();standalone.release();selectPass(prior)}
})
