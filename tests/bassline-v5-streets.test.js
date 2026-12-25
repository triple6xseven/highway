import test from 'node:test'
import assert from 'node:assert/strict'
import {stampListeningCourt} from '../src/course-design/bassline-v5-streets.js'
import {paintBasslineSteps} from '../src/course-design/bassline-highway-scenery.js'

// Use the same functions as the course builder, not a second hand-written
// copy of any coordinates. The normal route-wide world-space corridor
// audit remains the last word through a bend or changing grade.
const counts={}
test('three Blender listening courts have distinct geometry, real clearances and musical registers',()=>{
  const half=12.4
  for(const [kind,bass,treble] of [['tide',0,3],['cloister',4,9],['slip',9,15]]){
    const verts=[],codes=[],idx=[]
    stampListeningCourt(kind,1,half,(x,y,z,c)=>{verts.push([x,y,z,c]);return verts.length-1},
      (a,b,c)=>idx.push([a,b,c]),(i,code)=>codes[i]=code)
    assert.equal(codes.length,verts.length)
    assert(verts.every(([x,y,z,c])=>Number.isFinite(y)&&Number.isFinite(z)&&x>=half+5.8&&x<half+21
      &&y>-2&&y<15&&Number.isInteger(c)))
    assert(Math.max(...verts.map(p=>p[1]))>7.5);assert(Math.min(...verts.map(p=>p[2]))< -9)
    const active=codes.filter(x=>x>>4>=14).map(x=>x%16)
    assert(active.length>=50);assert(active.every(b=>b>=bass&&b<=treble))
    assert(new Set(active).size>=4);assert(new Set(verts.map(p=>p[3])).size>=7)
    for(const f of idx){
      assert(f.every(i=>i>=0&&i<verts.length));assert.equal(new Set(f).size,3)
      const [a,b,c]=f.map(i=>verts[i]);const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((q,i)=>q-a[i])
      assert(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-6,'no quantized degenerate faces')
    }
    const mirrored=[]
    stampListeningCourt(kind,-1,half,(x,y,z,c)=>{mirrored.push([-x,y,z,c]);return mirrored.length-1},()=>{})
    assert.deepEqual(mirrored,verts)
    counts[kind]=idx.length
    assert(idx.length<3400&&verts.length<2500,'bounded streamed geometry')
  }
  assert.equal(new Set(Object.values(counts)).size,3)
})
test('actual route alternates eight large chambers and open gaps, without duplicating them at tile boundaries',()=>{
  // Identify a court by its original warm oyster enamel, used by no compact
  // gallery; each separately anchored group must occur once.
  const stations=[],api={anchor(s){this.s=s;return 0},tri(){},band(){},glow(){},tag(){}}
  let station;api.anchor=s=>{station=s;return 0}
  api.v=(x,y,z,c)=>{if(c===0xffdbbc)stations.push(station);return 0}
  for(let s=0;s<2400;s+=120)for(const _ of paintBasslineSteps(s,s+120,12.4/5.2,api)){}
  assert.deepEqual([...new Set(stations)],[82,176,235,334,551,1086,1773,2158])
})
