import assert from 'node:assert/strict'
import test from 'node:test'
import {orbitalStyle,orbitalScenes} from '../src/course-design/orbital-forms.js'
import {lookoutStyles,paintLookouts} from '../src/touge-lookouts.js'

const width=8.6/5.2,span=120,length=2400
function section(first){
  const vertices=[],faces=[],lights=[]
  let station
  const finite=vals=>assert(vals.every(Number.isFinite),'Every baked art coordinate and tint must be finite')
  paintLookouts(orbitalStyle,first,first+span,width,{
    anchor(s){station=s},tougeGrade:()=>0,
    v(x,y,z,c,b){
      finite([station,x,y,z,c,b]);return vertices.push({s:station,x:x*width,y,z,c})-1
    },
    tri(...face){
      assert.equal(face.length,3);assert(face.every(i=>i>=0&&i<vertices.length));faces.push(face)
    },
    glow(x,y,z,c,size){finite([station,x,y,z,c,size]);assert(size>0);lights.push({s:station,x,y,z})}
  })
  return {vertices,faces,lights}
}
const seam=(row,s)=>row.vertices.filter(v=>v.s===s&&v.z===0).map(v=>[v.x,v.y,v.c].join(':')).sort()

test('Orbital is a continuously engineered deck, without a legacy hillside',()=>{
  assert.equal(lookoutStyles[14],orbitalStyle)
  assert.equal(orbitalStyle.standaloneShoulders,true)
  assert(orbitalScenes.some(({name})=>name==='Far-side Relay'))
  for(let s=0;s<length-span;s+=span){
    const a=section(s),b=section(s+span),one=seam(a,s+span),two=seam(b,s+span)
    assert(one.length>=14)
    assert.deepEqual(one,two,'Every metallic chord and open rail shares the next section seam')
  }
})

test('Orbital art fits the existing batches and clears the whole driving envelope',()=>{
  let maxFaces=0,maxLights=0,total=0
  for(let s=0;s<length;s+=span){
    const {faces,vertices,lights}=section(s)
    maxFaces=Math.max(maxFaces,faces.length)
    maxLights=Math.max(maxLights,lights.length)
    total+=faces.length
    assert(vertices.every(({x,y})=>Math.abs(x)>=8.6-.002||y<=0||y>=6.8),`Orbital art encroaches on a live lane near ${s}m`)
  }
  assert(maxFaces<=1350&&total<=22_000,`Bounded orbital scenery expected; got ${maxFaces}/${total} triangles`)
  assert(maxLights<=6,'The horizon must not depend on dense particle lights')
})
