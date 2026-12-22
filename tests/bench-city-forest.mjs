// Fixed flight paths through the wooded City; compare the drawn rows and their
// GPU update ranges, including struck, regrowing and rewound trees. No GL timer.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {BufferGeometry,Frustum,Matrix4,PerspectiveCamera,Plane,Scene} from 'three'
import {size,elevation} from '../src/city/atlas.js'
import {forest} from '../src/city/street-plan.js'
import {regrow} from '../src/city/street.js'
import {makePalms} from '../src/city/nightlife.js'
if(!process.argv[2])throw Error('Supply a separate baseline checkout')
const {makePalms:before}=await import(pathToFileURL(resolve(process.argv[2],'src/city/nightlife.js')))
assert.notEqual(before,makePalms)
function build(make){
  const scene=new Scene(),u={reach:{value:0}},iterator=make(scene,u,new BufferGeometry(),()=>{})
  let step
  do{step=iterator.next()}while(!step.done)
  return {scene,u,draw:step.value}
}
const fixtures=[build(before),build(makePalms)],cases=[]
const camera=new PerspectiveCamera(65,896/414,.12,950),m=new Matrix4()
const towns=[[-550,-272],[-422,50],[-438,400],[-720,-804],[-1010,1008],[-95,233],[457,336],[470,-405]]
for(let f=0;f<3200;f++){
  const leg=Math.floor(f/400),k=f%400,[x0,z0]=towns[leg],angle=k*.01531+leg
  const x=x0+143*Math.cos(angle*.58)+(leg%3-1)*size,z=z0+133*Math.sin(angle)+(leg%2)*size
  const y=elevation(x,z)+3+Math.sin(k/15)*2
  camera.position.set(x,y,z);camera.lookAt(x+Math.sin(angle)*30,y+k%31-16,z+Math.cos(angle)*30)
  camera.updateMatrixWorld()
  const frustum=new Frustum().setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const time=f/60-(f>1800?30:0),active=new Map()
  for(let n=0;n<11;n++){
    const trees=n%2?forest.palm:forest.pine
    const tree=trees[(Math.floor(k/8)*17+31*n)%trees.length]
    active.set(tree.id,{at:time-[.83,1.81,-.2,regrow+.16,regrow+3][n%5],vx:7+n,vz:-11})
  }
  cases.push({g:{player:{x,z},time,streets:{active}},frustum,reach:[233,330,460,545][Math.floor(k/38)%4],eco:k%78<34,reduced:f%13===0})
}
function frame({u,draw},c){u.reach.value=c.reach;draw(c.g,c.frustum,c.eco,c.reduced)}
let rows=0,painted=0
for(const c of cases){
  fixtures.forEach(it=>frame(it,c))
  for(let j=0;j<2;j++){
    const [a,b]=fixtures.map(v=>v.scene.children[j]);rows+=a.count
    assert.equal(a.visible,b.visible);assert.equal(a.count,b.count)
    assert.deepEqual(a.instanceMatrix.array.subarray(0,a.count*16),b.instanceMatrix.array.subarray(0,b.count*16))
    assert.deepEqual(a.instanceMatrix.updateRanges,b.instanceMatrix.updateRanges)
    assert.equal(a.instanceMatrix.version,b.instanceMatrix.version)
    a.instanceMatrix.clearUpdateRanges();b.instanceMatrix.clearUpdateRanges()
  }
  if(fixtures[0].scene.children.some(m=>m.visible))painted++
}
assert(rows>3e4)
function run(which){
  const start=process.threadCpuUsage()
  for(const c of cases){frame(fixtures[which],c);for(const n of fixtures[which].scene.children)n.instanceMatrix.clearUpdateRanges()}
  const {user,system}=process.threadCpuUsage(start);return (user+system)/1000
}
const runs=[[],[]]
for(let i=0;i<17;i++)for(const ix of (i%2?[1,0]:[0,1])){
  const ms=run(ix);if(i>2)runs[ix].push(ms)
}
// Count exact per-tree plane evaluations, not all CPU operations. One
// group-plane visit evaluates at most two support corners; report that upper
// bound separately. Run instrumentation only AFTER the timing comparison.
let visits=0,exact=0
for(const {frustum} of cases)for(const plane of frustum.planes){
  const k=plane.constant
  Object.defineProperty(plane,'constant',{get(){visits++;return k}})
}
const signed=Plane.prototype.distanceToPoint
Plane.prototype.distanceToPoint=function(p){exact++;return signed.call(this,p)}
const work=fixtures.map(f=>{
  visits=exact=0;for(const c of cases)frame(f,c)
  return {treePlaneVisits:exact,groupPlaneVisitUpperBound:(visits-exact)*2}
})
Plane.prototype.distanceToPoint=signed
const median=a=>a.toSorted((a,b)=>a-b)[a.length>>1]
console.log(JSON.stringify({frames:cases.length,visibleFrames:painted,identicalRows:rows,orderedUploadRanges:true,work,CPUms:runs.map(median),wins:runs[1].filter((v,i)=>v<runs[0][i]).length,repetitions:runs[0].length}))
