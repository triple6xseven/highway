import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'
import rearMesh from '../src/zxc-e46-rear.json' with {type:'json'}

const shell=car=>car.children[0].children[0]
const draws=car=>{let count=0; car.traverse(o=>{if(o.isMesh)count++}); return count}
const bytes=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)

test('ZXC rear shell stays in the shared body draw and respects the body-kit budget',()=>{
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:true},true)
  const peer=makeCar(0x9b69b0,'hero',31,{},true),control=makeCar(0xffffff,'hero',28,{},true)
  try {
    const body=shell(car),stock=body.geometry,optics=body.children[0]
    assert.equal(stock,shell(peer).geometry,'the rear shares the stock cache between cars')
    assert.equal(draws(car),draws(control),'no extra shell or glass draws for the new asset')
    assert(stock.index.count/3<=15800&&bytes(stock)<=650000,'high-detail stock body budget')
    const fullKit=0xff
    for(let wing=0;wing<=4;wing++){
      const kit=fitPart(fullKit,4,wing)
      car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',kit)
      const g=body.geometry
      assert.equal(body.children[0],optics)
      assert.equal(draws(car),draws(control))
      assert(g.index.count/3<=16900&&bytes(g)<=700000,'high-detail maximum-fit body budget')
      for(const field of Object.values(g.attributes))
        assert(field.array.every(Number.isFinite),'generated channels contain no NaN or Infinity')
      assert(g.index.array.every(i=>i<g.attributes.position.count),'every triangle index reaches an existing vertex')
    }
    car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',0)
    assert.equal(body.geometry,stock)
  }finally{car.userData.release();peer.userData.release();control.userData.release()}
})

test('the loaded ZXC still has only side exhausts and independent axle steering under all arch kits',()=>{
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:true},true),ray=new Raycaster()
  try{
    assert.equal(car.userData.exhaustSide,1)
    assert.deepEqual(car.userData.exhaust,[[1.01,.237,.53],[1.01,.237,.688]])
    for(let part=0;part<=3;part++){
      car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',fitPart(fitPart(0,1,part),2,part))
      car.userData.drive(.6,1,.8,0,0,3)
      car.updateMatrixWorld(true)
      const mesh=shell(car),attrs=mesh.geometry.attributes
      const surface=(xyz,d)=>{
        ray.set(new Vector3(...xyz),new Vector3(...d))
        const h=ray.intersectObject(mesh,false)[0]
        assert(h,'visible body surface has a front-facing triangle')
        return [h.point,attrs.finish.getW(h.face.a)]
      }
      for(const [x,y,z] of car.userData.exhaust){
        const [rim,metal]=surface([2,y+.049,z],[-1,0,0])
        const [bore,black]=surface([2,y,z],[-1,0,0])
        assert(Math.abs(rim.x-x)<.008&&metal>0&&metal<1&&black===0&&rim.x-bore.x>.018)
      }
      const axle=car.userData.wheels.map(w=>[w.position.y,w.position.z])
      assert.deepEqual(axle,[[.339,-1.38],[.339,-1.38],[.339,1.38],[.339,1.38]])
      assert(car.userData.wheels.slice(0,2).every(w=>w.rotation.y<-.45))
      assert(car.userData.wheels.slice(2).every(w=>w.rotation.y===0))
    }
  }finally{car.userData.release()}
})

test('the packed Blender half-shell has finite normals and preserves winding after millimetre quantization',()=>{
  const data=Buffer.from(rearMesh,'base64')
  assert.equal(data.byteLength%2,0)
  const words=Array.from({length:data.byteLength/2},(_,i)=>data.readInt16LE(i*2))
  const lengths=words.slice(0,5)
  assert(lengths.every(n=>n>0))
  assert.equal(5+lengths.reduce((n,len)=>n+len,0),words.length)
  let begin=5
  const [pos,normals,runs,records,indices]=lengths.map(len=>{
    const offset=begin
    begin+=len
    return words.slice(offset,begin)
  })
  assert(pos.length%3===0&&normals.length%3===0&&runs.length%2===0&&records.length%2===0&&indices.length%3===0)
  // The packed material ID is a slot in the car's shared factory palette.
  let written=0
  for(let i=0;i<runs.length;i+=2){
    assert(runs[i]>=0&&runs[i]<13&&runs[i+1]>0,'factory material, legal vertex count')
    written+=runs[i+1]
  }
  assert.equal(written,records.length/2)
  const fields=(i,arr)=>{
    assert(i>=0&&i<arr.length/3)
    return new Vector3().fromArray(arr,i*3)
  }
  for(let i=0;i<indices.length;i+=3){
    const members=indices.slice(i,i+3)
    assert(members.every(n=>n>=0&&n<written))
    const [a,b,c]=members.map(k=>fields(records[k*2],pos))
    const winding=b.sub(a).cross(c.sub(a))
    assert(winding.lengthSq()>0,'a millimetre-quantized face did not collapse')
    winding.normalize()
    for(const k of members){
      const normal=fields(records[k*2+1],normals)
      assert(Math.abs(normal.length()-32767)<2)
      // Smooth corner normals may lean across adjacent hard-surface
      // facets, but must stay well inside the outward hemisphere.
      assert(winding.dot(normal.normalize())>.80,'exported normal aligns with the actual triangle winding')
    }
  }

  // Verify that the exact authored faces, not a second approximation,
  // actually reach the game mesh on both sides across the centre weld.
  const key=(a,b,c)=>[a+'|'+b+'|'+c,b+'|'+c+'|'+a,c+'|'+a+'|'+b].sort()[0]
  const car=makeCar(0xc5c8cb,'hero',31,{},true)
  try {
    const geom=shell(car).geometry,verts=geom.getAttribute('position'),triangles=geom.index.array,seen=new Map()
    const sample=i=>[verts.getX(i),verts.getY(i),verts.getZ(i)].map(x=>Math.round(x*1000)).join(',')
    for(let i=0;i<triangles.length;i+=3){
      const k=key(sample(triangles[i]),sample(triangles[i+1]),sample(triangles[i+2]))
      seen.set(k,(seen.get(k)||0)+1)
    }
    for(const sign of [-1,1]){
      const authored=i=>{
        const offset=records[i*2]*3
        return [sign*pos[offset],pos[offset+1],pos[offset+2]].join(',')
      }
      for(let i=0;i<indices.length;i+=3){
        const reverse=sign<0
        const k=key(authored(indices[i]),authored(indices[i+(reverse?2:1)]),authored(indices[i+(reverse?1:2)]))
        assert(seen.get(k)>0,'authored triangle and its outward winding are present in the stock shell')
        seen.set(k,seen.get(k)-1)
      }
    }
  }finally{car.userData.release()}
})
