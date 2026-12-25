import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Vector3,Matrix4,Group} from 'three'
import {decodeCity,citySites,cityAssetURL,makeBasslineCityLayer} from '../src/course-design/bassline-v5-city.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'
const raw=await readFile(new URL(cityAssetURL))
const data=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)
const tick=()=>new Promise(r=>setImmediate(r))
test('the three exported Blender complexes use different silhouette and LOD meshes, real vertex colours and fixed hinges',()=>{
  const bank=decodeCity(data)
  assert(data.byteLength<460*1024)
  for(const [id,pair] of bank.entries()){
    const [far,near]=pair
    assert(far.index.count*2<near.index.count)
    for(const g of pair){
      const {cityHinge:h,position:p,color:c}=g.attributes
      assert.equal(c.count,p.count);assert.equal(h.count,p.count);assert(c.normalized)
      assert(g.index.array.every(v=>v<p.count))
      let fixed=0,moving=0
      for(let i=0;i<p.count;i++){
        const d=Math.hypot(h.getX(i),h.getY(i),h.getZ(i))
        if(d>0){assert.equal(h.getW(i)&3,[2,0,1][id]);moving++}else fixed++
      }
      assert(moving>4&&fixed>moving)
      assert(g.boundingSphere.radius<110)
      g.dispose()
    }
  }
  assert.throws(()=>decodeCity(data.slice(0,-2)))
})
test('late asset arrival cannot attach to the next route; repeated updates share a single resident asset bank',async()=>{
  let done,loads=0
  const scene=new Group(),sampler=mountainSampler(16),lap=sampler.point(tougeLength,0,new Vector3()),identity=new Matrix4()
  const origin=sampler.point(citySites[0][0],citySites[0][1],new Vector3())
  const layer=makeBasslineCityLayer(scene,{},()=>{loads++;return new Promise(f=>{done=f})})
  const step=(d=0)=>layer.update(sampler,identity,origin.clone().add(new Vector3(d,0,0)),lap)
  step();step();assert.equal(loads,1);layer.release();done(data);await tick();assert.equal(scene.children.length,0)
  step();assert.equal(loads,2);done(data);await tick();step()
  assert.equal(scene.children.length,citySites.length)
  const [site]=scene.children,near=site.geometry
  step(176);assert.equal(site.geometry,near)
  step(197);const far=site.geometry;assert.notEqual(far,near)
  step(170);assert.equal(site.geometry,far);step(158);assert.equal(site.geometry,near)
  assert(scene.children.some(s=>!s.visible))
  const originals=scene.children.map(x=>x.matrix.elements.slice());layer.update(sampler,identity,origin.clone().add(lap),lap)
  const curr=scene.children[0].matrix.elements
  assert(Math.abs(curr[12]-originals[0][12]-lap.x)<1e-5)
  let disposed=0;near.addEventListener('dispose',()=>disposed++)
  layer.parkGPU();assert.equal(disposed,1);layer.lost();assert.equal(disposed,2)
  layer.release();assert.equal(disposed,3);assert.equal(scene.children.length,0)
})
test('all animated architectural envelopes clear the entire carriageway, including adjacent laps',()=>{
  const bank=decodeCity(data),sampler=mountainSampler(16),v=new Vector3(),lap=sampler.point(tougeLength,0,new Vector3())
  let smallest=Infinity
  for(const [s,x,id,_rot,scale] of citySites){
    const a=sampler.point(s,x,new Vector3())
    let radius=0
    for(const g of bank[id]){
      const {position:p,cityHinge:h}=g.attributes
      for(let k=0;k<p.count;k++){
        // The entire linear animation, not just the two static poses, is in
        // their convex hull and cannot exceed its endpoint radial envelope.
        const X=p.getX(k)*.05,Z=p.getZ(k)*.05
        radius=Math.max(radius,Math.hypot(X,Z),Math.hypot(X+h.getX(k)*.125,Z+h.getZ(k)*.125))
      }
    }
    for(let d=0;d<tougeLength;d+=3){
      sampler.point(d,0,v)
      for(let j=-1;j<2;j++)smallest=Math.min(smallest,Math.hypot(v.x+lap.x*j-a.x,v.z+lap.z*j-a.z)-radius*scale)
    }
  }
  assert(smallest-3>22,'architecture intersects road envelope: '+smallest)
  for(const pair of bank)for(const g of pair)g.dispose()
})
