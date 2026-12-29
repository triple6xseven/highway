import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import * as T from 'three'
import {wideFisheyeFov,wideBarrelCoefficient} from '../../../../../src/lens-optics.js'
import {tougeCourse} from '../../../../../src/touge-track.js'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
const read=(path,sha)=>{let b=readFileSync(root+path);assert.equal(createHash('sha256').update(b).digest('hex'),sha);return b}
const route=JSON.parse(read('native/ios/core/Fixtures/ZxcSlice.json','2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467')).route
const m=JSON.parse(read('native/ios/renderer/scenery/full/CanyonFullScenery.json','bb9dc9caf2d1c0a3d2162087b43455f09cd311ce2a090f0949e74440127a5995'))
read('native/ios/renderer/scenery/full/CanyonFullScenery.bin','855827d88c2023507861e1e057604262b964932662d3e819b04f54cbe2e12177')
assert.equal(route.samples.length,1201);assert.equal(route.halfWidth,6.4)
const lap=new T.Vector3(...['x','y','z'].map(k=>Math.fround(route.samples.at(-1)[k])))
assert.equal(-lap.z,1605.7059326171875)
assert.equal(Math.max(...route.samples.map(x=>Math.fround(x.z))),0)
assert.equal(Math.min(...route.samples.map(x=>Math.fround(x.z))),lap.z)
assert.ok(m.placement.maximumBodyAABBReachFromCenter+335.1+1<m.placement.halfLapMetres)
const boxes=[]
for(let start=0;start<1200;start+=60){
 const box=new T.Box3()
 for(const s of route.samples.slice(start,start+61)){
  for(const side of [-1,1]){
   const p=new T.Vector3(s.x+side*6.4*Math.cos(s.heading),s.y,s.z+side*6.4*Math.sin(s.heading))
   box.expandByPoint(p);box.expandByPoint(p.clone().add(new T.Vector3(0,.018,0)))
  }
 }
 box.expandByScalar(.036)
 boxes.push(box)
}
const all=[]
for(let cycle=-5;cycle<=5;cycle++)for(const [section,b] of boxes.entries()){
 all.push({cycle,section,box:b.clone().translate(lap.clone().multiplyScalar(cycle))})
}
const plans=[]
for(const [w,h] of [[414,896],[896,414],[960,400]])for(const strength of [1,25,70,100]){
 const aspect=w/h,capture=wideFisheyeFov(68,strength/100),k=wideBarrelCoefficient(68,capture,strength/100)
 const t=Math.tan(capture*Math.PI/360),radius=720*Math.sqrt(1+(1+aspect*aspect)*t*t)+1
 const gap=n=>n*(-lap.z)-20-6.4-.036-1
 const n=[1,2,3].find(n=>gap(n)>radius)
 assert.ok(n)
 const start=-n*2400,end=(n+1)*2400,rows=(end-start)/2+1,sections=(end-start)/120
 let dash=0;for(let s=start;s<end;s+=2)if((s%14+14)%14<6)dash++
 const vertices=rows*6+dash*4,indices=(rows-1)*18+dash*6
 plans.push({w,h,strength,capture,k,n,radius,gap:gap(n),rows,sections,dash,vertices,indices,bytes:vertices*48+indices*4,views:0,oldOmitted:0,oldBoxes:0,maxVisibleCycle:0})
}
const course=tougeCourse(1,0)
const camera=new T.PerspectiveCamera(68,1,.1,720),frustum=new T.Frustum(),matrix=new T.Matrix4(),up=new T.Vector3(0,1,0)
const positives=[]
let views=0,comparisons=0
// Whole 2.4km route sampled every 24m and at both seams, 4 yaw headings,
// 3 lateral positions, three aspect ratios, four Wide strengths.
for(let i=0;i<route.samples.length;i+=12){
 const s=route.samples[i],grade=course.grade(s.s)
 for(const lateral of [-6.4,0,6.4])for(const offset of [-Math.PI/2,0,Math.PI/2,Math.PI]){
  const yaw=s.heading+offset
  const forward=new T.Vector3(Math.sin(yaw),grade*Math.cos(offset),-Math.cos(yaw)).normalize()
  const position=new T.Vector3(s.x+lateral*Math.cos(s.heading),s.y,s.z+lateral*Math.sin(s.heading))
  const eye=position.clone().addScaledVector(forward,-7.8).addScaledVector(up,2.85)
  assert.ok(eye.distanceTo(new T.Vector3(s.x,s.y,s.z))<=20)
  camera.position.copy(eye);camera.lookAt(position.clone().addScaledVector(forward,6).addScaledVector(up,.8));camera.updateMatrixWorld(true)
  for(const p of plans){
   camera.fov=p.capture;camera.aspect=p.w/p.h;camera.updateProjectionMatrix()
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   p.views++;views++
   let absent=0
   for(const box of all){
    comparisons++
    if(!frustum.intersectsBox(box.box))continue
    p.maxVisibleCycle=Math.max(p.maxVisibleCycle,Math.abs(box.cycle))
    assert.ok(Math.abs(box.cycle)<=p.n,`omitted planned ribbon ${JSON.stringify({p,station:s.s,lateral,offset,cycle:box.cycle,section:box.section})}`)
    if(Math.abs(box.cycle)>1){absent++;if(positives.length<24)positives.push({w:p.w,h:p.h,strength:p.strength,station:s.s,lateral,offset,cycle:box.cycle,section:box.section})}
   }
   if(absent){p.oldOmitted++;p.oldBoxes+=absent}
  }
 }
}
assert.equal(views,14544)
const omitted=plans.reduce((a,p)=>a+p.oldOmitted,0),omittedBoxes=plans.reduce((a,p)=>a+p.oldBoxes,0)
assert.ok(omitted>0&&omittedBoxes>0&&positives.length>0)
writeFileSync(process.argv[2],JSON.stringify({plans,positives,views,comparisons,omitted,omittedBoxes}))
console.log(`ASHLEY_WIDE_CANYON_SOURCE_PASS views=${views} comparisons=${comparisons} oldOmittedViews=${omitted} oldOmittedBoxes=${omittedBoxes} newOmitted=0 proofPlans=${plans.length}`)
console.log(JSON.stringify(plans.map(({w,h,strength,n,oldOmitted,maxVisibleCycle,bytes})=>({w,h,strength,n,oldOmitted,maxVisibleCycle,bytes}))))
