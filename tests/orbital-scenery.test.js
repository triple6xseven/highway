import assert from 'node:assert/strict'
import test from 'node:test'
import {orbitalStyle,orbitalScenes} from '../src/course-design/orbital-forms.js'
import {lookoutStyles,paintLookouts} from '../src/touge-lookouts.js'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'

const route=mountainSampler(14),halfWidth=tougeCourse(1,14).halfWidth
const width=halfWidth/5.2,span=120,length=2400
const point={}
const weights=[[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]
function world(row){
  const {s,x,y,z}=row,centre=route.point(s,0,{}),a=route.heading(s)
  const c=Math.cos(a),b=Math.sin(a)
  return [s+z,centre.x+x*c+z*b,centre.y+y+route.grade(s)*z,centre.z+x*b-z*c]
}
function insideLane(a,b,c,coeff){
  const [u,v,w]=coeff
  const p=a.map((n,i)=>u*n+v*b[i]+w*c[i])
  let s=p[0]
  // Discrete mesh endpoints are rigid in a station frame. Recover the exact
  // nearby centreline (and its bank) to check between vertices as well.
  for(let i=0;i<6;i++){
    route.point(s,0,point)
    const h=route.heading(s)
    s+=(p[1]-point.x)*Math.sin(h)-(p[3]-point.z)*Math.cos(h)
  }
  route.point(s,0,point)
  const h=route.heading(s),x=(p[1]-point.x)*Math.cos(h)+(p[3]-point.z)*Math.sin(h)
  const y=p[2]-route.point(s,x,point).y
  return Math.abs(x)<halfWidth-.05&&y>.065&&y<6.7
}
function section(first){
  const vertices=[],faces=[],lights=[]
  let station
  const finite=vals=>assert(vals.every(Number.isFinite),'Every baked art coordinate and tint must be finite')
  paintLookouts(orbitalStyle,first,first+span,width,{
    anchor(s){station=s},tougeGrade:route.grade,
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
  assert.deepEqual(['Helios elevator','Solar Bank','Habitat Spiral','Crossover Rail','Return Spine'].map(landmark=>orbitalScenes.some(({name})=>name===landmark)),Array(5).fill(true))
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
    const points=vertices.map(world)
    for(const [a,b,c] of faces){
      assert(!weights.some(w=>insideLane(points[a],points[b],points[c],w)),
        `Orbital art encroaches on a banked lane near ${s}m`)
    }
  }
  assert(maxFaces<=1350&&total<=22_000,`Bounded orbital scenery expected; got ${maxFaces}/${total} triangles`)
  assert(maxLights<=6,'The horizon must not depend on dense particle lights')
})
