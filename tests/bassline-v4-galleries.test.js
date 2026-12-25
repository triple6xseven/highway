import test from 'node:test'
import assert from 'node:assert/strict'
import {paintBasslineSteps} from '../src/course-design/bassline-highway-scenery.js'
import {tougeCourse} from '../src/touge-track.js'

// Intercept the real tile authoring entry point, in its actual road frame.
// Select each architectural emission separately from the other props at a
// station. Normalized X is converted back to metres before the checks.
function tile(first=0){
  const half=tougeCourse(1,16).halfWidth,width=half/5.2,vertices=[],groups=[]
  let group,signal=0
  const api={
    anchor(s){group={s,vs:[],tris:[]};groups.push(group);return 0},
    v(x,y,z){const id=vertices.length,a={x:x*width,y,z,signal};vertices.push(a);group.vs.push(a);return id},
    tri(a,b,c){group.tris.push([a,b,c])},band(){},glow(){},
    tag(i,n){vertices[i].signal=n},signal(b,w,fn){const old=signal;signal=b+16*w;fn();signal=old}
  }
  for(const _ of paintBasslineSteps(first,first+120,width,api)){}
  return {groups,half}
}
test('real near listening bays place three distinct spectral instruments off the driving deck',()=>{
  const poses=[[23,0],[82,1],[176,2]],energies=[]
  for(const [s,kind] of poses){
    const {groups,half}=tile(Math.floor(s/120)*120)
    const bank=groups.find(a=>a.s===s&&a.tris.length>100)
    assert(bank,`Missing instrument at ${s} m`)
    const tx=bank.vs.map(p=>Math.abs(p.x)),ys=bank.vs.map(p=>p.y)
    assert(Math.min(...tx)>half+5.4)
    assert(Math.max(...tx)<half+13.5,'remains inside the independent garden of moving sculptures')
    assert(Math.min(...ys)<0&&Math.max(...ys)>5.5,'grounded, tall readable silhouette')
    const codes=bank.vs.filter(p=>p.signal>=192).map(p=>p.signal%16)
    assert(codes.length>=16,'physical conductive surfaces missing')
    if(kind===0)assert(codes.every(b=>b<4),'waveguide diaphragm uses low frequencies')
    if(kind===1)assert.deepEqual([...new Set(codes)].sort((a,b)=>a-b),[4,5,6,7,8,9])
    if(kind===2)assert(codes.every(b=>b>=9),'patch desk driven by upper bands')
    energies.push(bank.tris.length)
  }
  assert.equal(new Set(energies).size,3,'separate silhouettes not identical cloned banks')
})
