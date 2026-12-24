import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'

// Probe the first surface an exterior camera actually sees, not the mere
// existence of glass-tagged vertices (the old car already had tinted strips).
// Work in chassis coordinates, as if the garage turntable or an on-road
// camera has orbited a loaded suspension; no screenshot or shader stub.
const rect=(xs,ys,point)=>xs.flatMap(x=>ys.map(y=>point(x,y)))
function probe(body,from,axis,window){
  const start=body.localToWorld(new Vector3(...from)),direction=new Vector3(...axis).transformDirection(body.matrixWorld)
  const hit=new Raycaster(start,direction).intersectObject(body,true)[0]
  const note=`${window} at ${from}`
  assert(hit,note+': no exterior surface')
  const kind=hit.object.geometry.getAttribute('glazing')
  assert(kind&&[hit.face.a,hit.face.b,hit.face.c].every(i=>kind.getX(i)===1),note+': first hit is not window glass')
  const p=body.worldToLocal(hit.point.clone())
  assert(hit.object.material.transparent&&!hit.object.material.depthWrite,note+': opaque glass hides the real cabin')
  return p
}
for(const garage of [true,false])test('the ZXC '+(garage?'showroom':'driving shell')+' has contiguous front, rear and four side windows',()=>{
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:garage},true)
  try{
    const body=car.children[0].children[0]
    if(!garage){car.rotation.y=.72;car.userData.drive(.24,.8,0,.07,-.09,.61)}
    car.updateMatrixWorld(true)
    for(const zSign of [-1,1]){
      const name=zSign===-1?'windscreen':'rear window'
      // Start aft probes just beyond the rear screen, ahead of the low
      // touring foil: a solid wing correctly occludes the 1.27 m sightline.
      for(const pt of rect([-.52,-.19,.06,.47],[1.10,1.18,1.27],(x,y)=>[x,y,zSign===1?1.64:-3])){
        const p=probe(body,pt,[0,0,-zSign],name)
        assert(p.z*zSign>(zSign===-1?.34:.76),name+' intersected far side of the cabin')
      }
    }
    for(const side of [-1,1])for(const [name,zs] of [['door',[-.43,-.17,.08,.28]],['quarter',[.54,.72]]]){
      for(const pt of rect(zs,[1.035,1.11,1.18],(z,y)=>[side*2,y,z])){
        const p=probe(body,pt,[-side,0,0],(side<0?'left ':'right ')+name+' window')
        assert(p.x*side>.65,'a ray through an open door hit the far window instead')
      }
    }
    // Exterior panes must not fill the painted roof, B-pillar or bonnet.
    const opaque=(from,aim)=>{const start=body.localToWorld(new Vector3(...from)),dir=new Vector3(...aim).transformDirection(body.matrixWorld);return new Raycaster(start,dir).intersectObject(body,true)[0]?.object}
    assert.equal(opaque([.21,3,.12],[0,-1,0]),body)
    assert.equal(opaque([.22,3,-1.23],[0,-1,0]),body)
    for(const side of [-1,1])assert.equal(opaque([2*side,1.12,.42],[-side,0,0]),body)
  }finally{car.userData.release()}
})
