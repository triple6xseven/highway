import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene, Group, Color} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {selectPass,routePoint,tougeHalfWidth} from '../src/touge-track.js'

test('streamed road edges stay on the authored two-metre stations across section and route changes',()=>{
  const uniforms={rough:{value:null},clock:{value:0},valleyRange:{value:300}}
  const edge=tougeHalfWidth/5.2*5.27
  function check(chunk,start){
    const a=chunk.children[0].geometry.attributes.position
    for(let i=0;i<=60;i++){
      for(let j=0;j<2;j++){
        const point=routePoint(start+i*2,j?edge:-edge,{})
        const at=i*2+j
        assert.equal(a.getX(at),Math.fround(point.x))
        assert.equal(a.getY(at),Math.fround(point.y-.19))
        assert.equal(a.getZ(at),Math.fround(point.z))
      }
    }
  }
  try{
    for(const extension of [null,{section:()=>new Group()}]){
      const stream=makeTouge(new Scene(),uniforms,extension)
      for(const route of [2,0,7]){
        selectPass(route)
        const first=stream.prepare(60,0)
        check(first,0)
        const middle=stream.prepare(1260,0)
        check(middle,1200)
        // The temporary station grid was reused; the first live section
        // must still own its vertices.
        check(first,0)
        assert.equal(uniforms.passStream.resident,2)
      }
      stream.release()
      assert.equal(uniforms.passStream.resident,0)
    }
  }finally{selectPass(0)}
})

test('cancelling mid-section leaves the synchronous fallback byte-identical',()=>{
  const u=()=>({rough:{value:null},clock:{value:0},valleyRange:{value:280}})
  const active=makeTouge(new Scene(),u()),fresh=makeTouge(new Scene(),u())
  try{
    selectPass(5)
    for(let i=0;i<14;i++)assert.equal(active.prepareStep(60,0,3),false)
    active.discard()
    const restarted=active.prepare(60,0),direct=fresh.prepare(60,0)
    for(let i=0;i<direct.children.length;i++){
      const a=restarted.children[i].geometry,b=direct.children[i].geometry
      assert.deepEqual(a.index?.array,b.index?.array)
      for(const key of Object.keys(b.attributes))assert.deepEqual(a.attributes[key].array,b.attributes[key].array)
      assert.deepEqual(a.boundingSphere,b.boundingSphere)
    }
    assert.deepEqual(restarted.userData.window,direct.userData.window)
  }finally{active.release();fresh.release();selectPass(0)}
})

test('cold Cloud Orchard summit keeps its 87,000 terrain faces within a 2.1 MB buffer budget',()=>{
  const u={clock:{value:0},valleyRange:{value:335}}
  const stream=makeTouge(new Scene(),u,{section:()=>new Group()})
  let bytes=0,faces=0
  try{
    selectPass(5)
    for(let i=0;i<4;i++){
      const {geometry}=stream.prepare(i*120+60,0).children[0]
      faces+=geometry.index.count/3
      bytes+=geometry.index.array.byteLength
      for(const field of Object.values(geometry.attributes))bytes+=field.array.byteLength
    }
    assert.equal(faces,87000,'keep the authored detail; sharing a ring must not remove triangles')
    assert(bytes<=2100000,`summit terrain unexpectedly requires ${bytes} bytes`)
  }finally{stream.release();selectPass(0)}
})

test('adjacent shoulder strips share their exact painted ridge without losing incident faces',()=>{
  const u={clock:{value:0},valleyRange:{value:263}}
  const stream=makeTouge(new Scene(),u)
  const tint=new Color(0x413654).toArray().map(Math.fround)
  try{
    for(const pass of [2,6,7]){
      selectPass(pass)
      const {geometry}=stream.prepare(300,0).children[0]
      // 306 is inside a normal eight-metre strip, not at a longitudinal seam.
      const p=routePoint(306,-13*(tougeHalfWidth/5.2),{})
      const x=Math.fround(p.x),y=Math.fround(p.y-3),z=Math.fround(p.z)
      const position=geometry.attributes.position,color=geometry.attributes.color
      const joined=[]
      for(let i=0;i<position.count;i++)if(position.getX(i)===x&&position.getY(i)===y&&position.getZ(i)===z&&
        color.getX(i)===tint[0]&&color.getY(i)===tint[1]&&color.getZ(i)===tint[2])joined.push(i)
      assert.equal(joined.length,1)
      assert.equal(geometry.index.array.filter(i=>i===joined[0]).length,6)
    }
  }finally{stream.release();selectPass(0)}
})
