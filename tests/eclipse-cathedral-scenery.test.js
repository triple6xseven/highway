import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Scene} from 'three'
import {mountainSampler,tougeCourse} from '../src/touge-track.js'
import {eclipseMarks,eclipseStyle,paintEclipseSteps,eclipseLayoutProfile,eclipseTerrainRows,eclipseTerrainHeight,eclipseSeparated} from '../src/course-design/eclipse-cathedral-scenery.js'
import {makeTouge} from '../src/touge-scenery.js'

const route=mountainSampler(15),course=tougeCourse(1,15),width=course.halfWidth/5.2,span=120
const pos=new Vector3()
function tile(first){
  const vertices=[],faces=[],lights=[]
  let s=first,cos,sin,grade,center
  const steps=paintEclipseSteps(first,first+span,width,{
    anchor(at){s=at;const a=route.heading(s);cos=Math.cos(a);sin=Math.sin(a);center=route.point(s,0,new Vector3());grade=route.grade(s);return grade},
    v(x,y,z,c,shade){
      assert([x,y,z,c,shade].every(Number.isFinite))
      return vertices.push([center.x+width*x*cos+z*sin,center.y+y+grade*z,center.z+width*x*sin-z*cos,s+z])-1
    },
    tri(a,b,c){assert([a,b,c].every(x=>Number.isSafeInteger(x)&&x>=0&&x<vertices.length));faces.push([a,b,c])},
    glow(x,y,z,c,size){assert([x,y,z,c,size].every(Number.isFinite)&&size>0);lights.push([s,x,y,z])}
  },null)
  for(const _ of steps){}
  return {vertices,faces,lights}
}

// Project a sampled triangle into the canonical road frame, not merely the
// landmark's anchor tangent: road curvature can move the approach sideways.
function roadIntrudes(a,b,c,w){
  const world=a.map((v,i)=>v*w[0]+b[i]*w[1]+c[i]*w[2])
  let s=world[3]
  for(let i=0;i<5;i++){
    const p=route.point(s,0,pos),heading=route.heading(s)
    const advance=(world[0]-p.x)*Math.sin(heading)-(world[2]-p.z)*Math.cos(heading)
    if(Math.abs(advance)<.001)break
    s+=advance
  }
  const p=route.point(s,0,pos)
  const Y=world[1]-p.y
  if(Y<.025||Y>4.5)return false
  const theta=route.heading(s)
  const X=(world[0]-p.x)*Math.cos(theta)+(world[2]-p.z)*Math.sin(theta)
  return course.corridors(s).some(([lo,hi])=>X>lo+.02&&X<hi-.02)
}

test('the authored Eclipse route has distinct rooted landmark art and no legacy narrow shoulders',()=>{
  assert.equal(eclipseStyle.standaloneShoulders,true)
  assert(course.halfWidth>=74.5)
  assert(eclipseMarks.some(mark=>mark[2]==='cathedral'))
  assert(eclipseMarks.some(mark=>mark[2]==='pyramid'))
  assert(eclipseMarks.some(mark=>mark[2]==='floating'))
  let total=0,max=0,lights=0
  const weights=[[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]
  for(let s=0;s<2400;s+=span){
    const t=tile(s)
    total+=t.faces.length;max=Math.max(max,t.faces.length);lights=Math.max(lights,t.lights.length)
    for(const [a,b,c] of t.faces){
      assert(!weights.some(w=>roadIntrudes(t.vertices[a],t.vertices[b],t.vertices[c],w)),
        'Eclipse near art must clear every drivable corridor: '+s+'m '+JSON.stringify([t.vertices[a],t.vertices[b],t.vertices[c]]))
    }
  }
  assert(max<=15_000&&total<=160_000,`Bounded batches: ${max} / ${total} triangles`)
  assert(lights<=40,`Eclipse landmarks should not depend on particles: ${lights}`)
  console.log(`Eclipse: ${total} faces, ${max} maximum per 120m tile, ${lights} light markers max`)
})
test('valley terrain strictly occupies the two physical gaps and outer hills; seamless at lap wrap',()=>{
  let high=-Infinity,low=Infinity
  for(let s=0;s<2400;s+=10){
    const [a,b,c]=eclipseLayoutProfile(s),rows=eclipseTerrainRows(s)
    for(const [k,l,r] of [[1,a.max,b.min],[2,b.max,c.min]]){
      const gap=r-l
      assert(rows[k].every(([x,y])=>x>=l-1e-8&&x<=r+1e-8&&Number.isFinite(y)))
      if(gap>40){
        const y=eclipseTerrainHeight(s,(l+r)*.5)
        high=Math.max(high,y);low=Math.min(low,y)
        assert(eclipseSeparated(s))
      }
    }
    assert(rows[0].at(-1)[0]<=a.min-90&&rows[3].at(-1)[0]>=c.max+90)
    for(const road of [a,b,c])assert.equal(eclipseTerrainHeight(s,road.center),-.25)
  }
  assert(high>15&&low<2,`Inter-branch terrain must undulate, got ${low}…${high}`)
  const start=eclipseTerrainRows(0),end=eclipseTerrainRows(2400)
  for(let i=0;i<start.length;i++)for(let j=0;j<start[i].length;j++){
    assert(Math.abs(start[i][j][0]-end[i][j][0])<1e-7)
    assert(Math.abs(start[i][j][1]-end[i][j][1])<1e-7)
    assert.equal(start[i][j][2],end[i][j][2])
  }
})

test('Eclipse art has the same geometry when prepared directly or through sliced work',()=>{
  function make(){return makeTouge(new Scene(),{clock:{value:0},valleyRange:{value:335}},null,15)}
  const one=make(),two=make()
  try{
    const a=one.prepare(788,0,15)
    let b
    for(let i=0;i<1000&&!b;i++)b=two.prepareStep(788,0,1,15)
    assert(b,'bounded paint must complete')
    assert.equal(a.children.length,2,'opaque body and existing halo cloud; no per-prop materials')
    for(let i=0;i<2;i++){
      const g=a.children[i].geometry,h=b.children[i].geometry
      assert.deepEqual(g.index?.array,h.index?.array)
      for(const field of Object.keys(g.attributes))assert.deepEqual(g.attributes[field].array,h.attributes[field].array)
    }
  }finally{one.release();two.release()}
})
