import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildFarPass,farPassLimit} from '../src/touge-far.js'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'

test('six treble registers own independently hinged far vanes in one immutable city batch',()=>{
  const geometry=buildFarPass(16,mountainSampler(16))
  const {bassFold,position,farAnchor}=geometry.attributes
  assert(bassFold.normalized&&bassFold.array instanceof Int8Array)
  assert.equal(bassFold.count,position.count)
  assert(geometry.index.count/3<=farPassLimit)
  const bytes=Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,geometry.index.array.byteLength)
  assert(bytes<=42*1024)
  const keys=new Map(),fixed=new Set(),mobile=new Set()
  for(let v=0;v<bassFold.count;v++){
    const [x,y,z]=[bassFold.getX(v),bassFold.getY(v),bassFold.getZ(v)]
    const tag=farAnchor.getW(v),id=Math.floor(tag),district=farAnchor.getZ(v)
    assert(tag-id>=0&&tag-id<.25)
    if(!x&&!y&&!z){if(Math.floor(id/16)===3)fixed.add(district);continue}
    assert(Math.floor(id/16)===3,'hinge may not pull a glass bridge or its mounting off its column')
    const bin=id%16
    assert(bin>=10&&bin<16)
    keys.set(bin,(keys.get(bin)??0)+1);mobile.add(district)
  }
  assert.equal(keys.size,6);assert.equal(mobile.size,12);assert.deepEqual(fixed,mobile)
  for(const key of keys.values())assert(key>=4)
  geometry.dispose()
  for(const route of [8,9,10,11,12,13,15]){
    const other=buildFarPass(route,mountainSampler(route));assert.equal(other.getAttribute('bassFold'),undefined);other.dispose()
  }
})

test('the full horizontal travel of every skyline face stays outside the playable ribbon',()=>{
  const sampler=mountainSampler(16),road=tougeCourse(1,16),p=new Vector3()
  const lap=sampler.point(tougeLength,0,new Vector3()),g=buildFarPass(16,sampler)
  const {position,farAnchor,bassFold}=g.attributes,idx=g.index.array
  const projected=[]
  const offsets=new Float32Array(position.count)
  for(let i=0;i<position.count;i++){
    const height=Math.min(184,Math.max(0,position.getY(i)-farAnchor.getY(i)+23))
    // The global shear direction is unit length; each clamped fold coefficient
    // stays in [0,1]. Any point on a triangle moves at most the maximum of
    // the three displacements by convexity, including intermediate phases.
    offsets[i]=height*.041+24*Math.hypot(bassFold.getX(i),bassFold.getZ(i))
  }
  for(let t=0;t<idx.length;t+=3){
    const v=[idx[t],idx[t+1],idx[t+2]]
    projected.push([...v.flatMap(i=>[position.getX(i),position.getZ(i)]),Math.max(...v.map(i=>offsets[i]))])
  }
  const sq=(x,z,a,b,c,d)=>{
    const dx=c-a,dz=d-b,k=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    return (x-a-k*dx)**2+(z-b-k*dz)**2
  }
  let clearance=Infinity
  for(let s=0;s<tougeLength;s+=6){
    sampler.point(s,0,p)
    for(let n=-1;n<=1;n++){
      const x=p.x-n*lap.x,z=p.z-n*lap.z
      for(const [a,b,c,d,e,f,travel] of projected){
        const A=(c-a)*(z-b)-(d-b)*(x-a),B=(e-c)*(z-d)-(f-d)*(x-c),C=(a-e)*(z-f)-(b-f)*(x-e)
        const inside=Math.abs((c-a)*(f-b)-(d-b)*(e-a))>1e-8&&((A>=0&&B>=0&&C>=0)||(A<=0&&B<=0&&C<=0))
        const dist=inside?0:Math.sqrt(Math.min(sq(x,z,a,b,c,d),sq(x,z,c,d,e,f),sq(x,z,e,f,a,b)))
        clearance=Math.min(clearance,dist-travel)
      }
    }
  }
  // Reserve the entire six-metre sampling interval as extra margin.
  assert(clearance-6>road.halfWidth+40,`distant motion enters the course: ${clearance}`)
  g.dispose()
})
