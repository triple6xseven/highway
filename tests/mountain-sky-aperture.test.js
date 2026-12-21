import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {passSky,skies} from '../src/touge-sky.js'

// A reference using four independent azimuths. Keep exactly the same
// sphere triangles and all three skyline draw ranges, including the seam.
const ray=new Vector3()
function previousRanges(view,heading,route){
  ray.set(0,0,-1).applyQuaternion(view.quaternion)
  const head=Math.atan2(ray.x,-ray.z)
  let arc=0
  for(let i=0;i<4;i++){
    ray.set(i&1?1:-1,i&2?1:-1,.5).applyMatrix4(view.projectionMatrixInverse).applyQuaternion(view.quaternion)
    const a=Math.atan2(ray.x,-ray.z)-head
    arc=Math.max(arc,Math.abs(Math.atan2(Math.sin(a),Math.cos(a))))
  }
  arc=arc>1.49?Math.PI:arc+.075
  const phi=-head-heading-Math.PI/2,units=32/(2*Math.PI)
  const first=Math.floor((phi-arc)*units)-1,last=Math.floor((phi+arc)*units)+1
  const sphere=arc===Math.PI?[0,3264]:[((first%32+32)%32)*102,Math.min(32,last-first+1)*102]
  const at=Math.floor((head+(heading+route*.83)-arc)*288/(2*Math.PI))
  const ring=[((at%288+288)%288)*24,Math.min(288,Math.ceil(arc*288/Math.PI)+1)*24]
  return [sphere,ring,ring,ring]
}
test('mountain sky keeps every sphere and range index window in wide and asymmetric views',()=>{
  const root=new Group(),view=new PerspectiveCamera(),update=passSky(root,{rough:{value:null},clock:{value:0}})
  const origin={position:new Vector3()}
  const headings=[0,Math.PI,-Math.PI,0.83,Math.PI-1e-14,-Math.PI+1e-14]
  let seed=0x822380
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  for(let n=0;n<8192;n++){
    const route=n%skies.length
    const yaw=n%3===0?headings[n%headings.length]:(rand()*2-1)*Math.PI
    const heading=n%2===0?headings[n%headings.length]:(rand()*2-1)*Math.PI
    const pitch=n%17===0?Math.PI/2:(rand()-.5)*Math.PI
    view.rotation.set(pitch,yaw,(rand()-.5)*.8,'YXZ')
    view.aspect=[896/414,1195/552,414/896,1,16/9][n%5];view.fov=35+rand()*67
    if(n%7===0)view.setViewOffset(1195,552,200,40,899,460)
    else view.clearViewOffset()
    view.updateProjectionMatrix()
    update(origin,heading,20,view,route)
    const actual=root.children.map(m=>[m.geometry.drawRange.start,m.geometry.drawRange.count])
    const prior=previousRanges(view,heading,route)
    if(route<11)assert.deepEqual(actual,prior,'frame '+n)
    else assert.deepEqual(actual[0],prior[0],'new sky keeps the sphere aperture')
    assert.deepEqual(root.children.map(m=>m.visible),[true,route<11,route<11,route<11])
  }
})

test('integer skyline band edges retain the former one-ulp rounding choice',()=>{
  const root=new Group(),view=new PerspectiveCamera(),update=passSky(root,{rough:{value:null},clock:{value:0}})
  const origin={position:new Vector3()}
  for(const aspect of [896/414,414/896]){
    view.aspect=aspect
    for(let k=9;k<=140;k+=3){
      const arc=k*Math.PI/288
      view.fov=2*Math.atan(Math.tan(arc-.075)/aspect)*180/Math.PI
      view.updateProjectionMatrix()
      for(let j=0;j<288;j+=7){
        view.rotation.set(0,j*2*Math.PI/288-arc,0,'YXZ')
        update(origin,0,20,view,0)
        assert.deepEqual(root.children.map(m=>[m.geometry.drawRange.start,m.geometry.drawRange.count]),previousRanges(view,0,0))
      }
    }
  }
})
