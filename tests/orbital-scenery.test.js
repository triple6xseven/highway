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

test('Helios array brackets connect both wing roots to the raked stanchion',()=>{
  const length3=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
  const distanceToAxis=(p,[a,b])=>{
    const d=b.map((v,i)=>v-a[i]),dd=d.reduce((sum,v)=>sum+v*v,0)
    const t=Math.max(0,Math.min(1,d.reduce((sum,v,i)=>sum+v*(p[i]-a[i]),0)/dd))
    return length3(p,a.map((v,i)=>v+t*d[i]))
  }
  for(const [s,k] of [[276,-1],[1460,1],[1931,1],[2040,-1]]){
    const {vertices,faces,lights}=section(Math.floor(s/span)*span)
    // The painter's separate indexed parts let us inspect the actual square
    // rods as two connected rings. Convert their y coordinates back to the
    // level frame in which the artist creates the support and stringers.
    const parents=vertices.map((_,i)=>i),root=i=>i===parents[i]?i:(parents[i]=root(parents[i]))
    for(const [a,b,c] of faces){
      parents[root(b)]=root(a)
      parents[root(c)]=root(a)
    }
    const parts=new Map(),grade=route.grade(s)
    vertices.forEach((v,i)=>{
      if(v.s!==s)return
      const key=root(i)
      if(!parts.has(key))parts.set(key,[])
      parts.get(key).push(v)
    })
    const level=({x,y,z})=>[x,y+grade*z,z]
    const centre=row=>row.reduce((p,v)=>level(v).map((n,i)=>p[i]+n*.25),[0,0,0])
    const rods=[...parts.values()].filter(row=>row.length===8).map(row=>[centre(row.slice(0,4)),centre(row.slice(4)),
      length3(level(row[0]),level(row[1]))])
    const stanchion=rods.find(([a,b])=>a[1]<-1.5&&b[1]-a[1]>9&&k*a[0]>halfWidth+5)
    assert(stanchion,`a wing stanchion rises from the deck footing at ${s}m`)
    const deck=rods.find(([a,b])=>Math.abs(k*a[0]-halfWidth-1.01)<.03&&length3(b,stanchion[0])<.025)
    assert(deck,`the stanchion is bolted to a deck footing at ${s}m`)
    const wings=rods.filter(([a,b,w])=>k*(b[0]-a[0])>13&&k*a[0]>halfWidth+5&&b[1]>a[1]+4&&w>.2)
    assert.equal(wings.length,2,`both complete wings remain at ${s}m`)
    for(const [hub] of wings){
      assert(rods.some(([a,b])=>distanceToAxis(a,stanchion)<.025&&length3(b,hub)<.025),
        `a continuous bracket meets the stanchion and wing hub at ${s}m`)
    }
    assert(lights.some(l=>l.s===s&&length3(stanchion[1],[l.x*width,l.y+grade*l.z,l.z])<.025),
      `the beacon caps the stanchion rather than floating off its end at ${s}m`)
  }
})

test('the parked Earthfall tram and return cargo arm have distinct open silhouettes in the original tile batches',()=>{
  for(const [s,k] of [[812,-1],[1808,1]]){
    const first=Math.floor(s/span)*span,{vertices,faces,lights}=section(first)
    // Only the two anchored props reach past this lateral distance at their
    // stations. The existing continuous chord and guide rail run underneath.
    const prop=faces.filter(f=>f.every(i=>vertices[i].s===s)&&f.some(i=>k*vertices[i].x>halfWidth+3))
    assert(prop.length>60&&prop.length<=190,'bounded solid art only, with no dense repeated subparts')
    const pts=[...new Set(prop.flat())].map(i=>vertices[i])
    assert(!lights.some(l=>l.s===s),'painted mint glints do not need more halo sprites')
    assert(pts.every(v=>k*v.x>halfWidth))
    const bounds=key=>Math.max(...pts.map(key))-Math.min(...pts.map(key))
    const height=v=>v.y+route.grade(s)*v.z
    if(s===812){
      assert(bounds(v=>v.z)>34&&Math.max(...pts.map(height))<4,'a long, low parked observatory tram')
      assert(pts.some(v=>v.c===0x40567c)&&pts.some(v=>v.c===0x83dbc7),'glazing and mint waistline')
    }else{
      assert(bounds(v=>v.x)>20&&Math.max(...pts.map(height))<12,'a low, outboard loading jib clear of the driver')
      assert(pts.some(v=>v.c===0xe99597),'warm cargo-jib nose')
    }
  }
})
