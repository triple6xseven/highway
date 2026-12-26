import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {performance as realPerformance} from 'node:perf_hooks'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'

// Synthetic streets and turn/stall sequences, not a copied user log.
// Compare the previous prediction policy against the current one on the
// identical City geography, including new roads, meshes and draw windows.
// Only the two policy sections from PC XVII are replaced; dependencies,
// mesh generation, visible culling, uploads and buffer ownership are current.
const source=new URL('../src/city/blocks-view.js',import.meta.url)
let prior=await readFile(source,'utf8')
function replaceSection(first,last,body){
  const start=prior.indexOf(first),end=prior.indexOf(last,start+first.length)
  assert(start>=0&&end>start,'City prediction policy boundaries changed')
  prior=prior.slice(0,start)+body+prior.slice(end)
}
replaceSection('  function predict(', '  function draw(p,eco,frustum,eye,busy,dt,reset,g,reduced){',`  function predict(frustum,eye,p,speed,dt,reset,lead){
    const dir=frustum.planes[5].normal
    const cross=prevX*dir.z-prevZ*dir.x
    if(reset||!dt||Math.abs(cross)>.35||prevX*dir.x+prevZ*dir.z<.5)turn=0
    else turn=T.MathUtils.damp(turn,cross/dt,16,dt)
    prevX=dir.x
    prevZ=dir.z
    if(!lead)return
    const spin=Math.abs(turn)>.115?turn:0
    const ahead=Math.min(1.25,145/speed,.55/(Math.abs(spin)+.001))
    const cs=Math.cos(spin*ahead),sn=Math.sin(spin*ahead)
    nextEye.set(eye.x+p.mx*ahead,eye.y,eye.z+p.mz*ahead)
    for(let i=0;i<6;i++){
      const plane=frustum.planes[i],n=plane.normal,out=future.planes[i]
      out.normal.set(cs*n.x-sn*n.z,n.y,sn*n.x+cs*n.z)
      out.constant=plane.distanceToPoint(eye)-out.normal.dot(nextEye)
    }
  }
`)
replaceSection('    const lead=predict(', '      const c=chunks[i],mesh=list[i]',`    const lead=!busy&&speed>12&&now>=nextWarm
    predict(frustum,eye,p,speed,dt,reset,lead)
    let candidate=null,best=Infinity,cold=false
    for(const i of nearby(p,u.reach.value+margin+(speed>12?145:0))){
`)
// The temporary module is an in-memory policy reference: all imports resolve
// to this checkout, not a second checkout with different City assets.
prior=prior.replace(/(\bfrom\s+)(['"])([^'"]+)\2/g,(_,prefix,quote,specifier)=>
  prefix+quote+(specifier.startsWith('.')?new URL(specifier,source).href:import.meta.resolve(specifier))+quote)
const previous=await import('data:text/javascript;base64,'+Buffer.from(prior).toString('base64'))
let now=0
const priorPerformance=Object.getOwnPropertyDescriptor(globalThis,'performance')
Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}})
function fixture(module){
  const scene=new Scene(),u={passes:{value:null},reach:{value:378},horizonRange:{value:680}},none=()=>{},canvas=new EventTarget()
  const buffers=new Map();let bound=null
  const gl={canvas,COPY_WRITE_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,FLOAT:3,UNSIGNED_BYTE:4,UNSIGNED_SHORT:5,UNSIGNED_INT:6,
    getParameter:()=>null,bindVertexArray:none,deleteVertexArray:none,createVertexArray:()=>({}),
    createBuffer(){const b={};buffers.set(b,0);return b},deleteBuffer(b){assert(buffers.delete(b))},
    bindBuffer(t,b){if(t===1)bound=b},bufferData(t,data){assert(buffers.has(bound));buffers.set(bound,data.byteLength)},
    bufferSubData(t,offset,data){assert(buffers.get(bound)>=offset+data.byteLength)}}
  const doc=globalThis.document
  globalThis.document={createElement(){const gradient=()=>({addColorStop:none});const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get(o,k){return o[k]??none}});return {width:0,height:0,getContext:()=>ctx}}}
  let draw
  try{const gen=module.makeBlocks(scene,u,none,module.facadeMaterial(u),module.facadeMaterial(u,true),gl);let step;do step=gen.next();while(!step.done);draw=step.value}
  finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc}
  return {draw,scene,u,tiles:scene.children.filter(m=>m.userData.window),buffers}
}
const cases=[
  {id:'east-junction',duration:12,pose:t=>{const x=-130+44*t,z=8*Math.sin(t*.65);return [x,z,44,5.2*Math.cos(t*.65),Math.PI/2+.24*Math.sin(t*.9)]}},
  {id:'slow-west-turn',duration:11,pose:t=>{
    if(t<4)return [-865+33*t,4*Math.sin(t),33,4*Math.cos(t),Math.PI/2]
    if(t<5)return [-733+12*(t-4),3,12,0,Math.PI/2+.8*(t-4)]
    if(t<6.4)return [-721,3,0,0,2.37+1.6*(t-5)]
    const p=t-6.4;return [-721-9*p,3-5*p,-9,-5,4.61+.62*Math.min(1,p)]
  }},
  {id:'low-speed-corner',duration:10,pose:t=>{const theta=1.1*(t-3);if(t<3)return [-480+8*t,10,8,0,Math.PI/2]
    if(t<4.5)return [-456+8*Math.sin(theta)/1.1,10-8*(1-Math.cos(theta))/1.1,8*Math.cos(theta),-8*Math.sin(theta),Math.PI/2-theta]
    return [-449,3-8*(t-4.5),0,-8,0]}},
  {id:'fast-turn',duration:8,pose:t=>{if(t<3)return [-200+38*t,-120,38,0,Math.PI/2];const q=t-3,a=Math.min(Math.PI/2,q*.95);return [-86+40*Math.sin(a),-120-40*(1-Math.cos(a))-Math.max(0,q-1.65)*38,38*Math.cos(a),-38*Math.sin(a),Math.PI/2-a]}}
]
function run(f,c,hz,aspect=1194/552){
  const camera=new PerspectiveCamera(66,aspect,.1,480),matrix=new Matrix4(),frustum=new Frustum()
  const result={id:c.id,hz,cold:0,warm:0,hits:0,peakCold:0,peakColdKiB:0,totalKiB:0,peakResident:0,states:[],boxTests:0,drawMs:0}
  const s=f.u.cityStream,before={cold:s.cold,prepared:s.prepared,hits:s.hits,uploadedBytes:s.uploadedBytes}
  now+=2000
  const original=Frustum.prototype.intersectsBox
  Frustum.prototype.intersectsBox=function(box){result.boxTests++;return original.call(this,box)}
  try{for(let i=0;i<Math.round(c.duration*hz);i++){
    const [x,z,mx,mz,a]=c.pose(i/hz),fx=Math.sin(a),fz=-Math.cos(a)
    camera.position.set(x-6*fx,3.8,z-6*fz);camera.lookAt(x+38*fx,1.5,z+38*fz);camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const cold=s.cold,prepared=s.prepared,uploaded=s.uploadedBytes
    const stamp=realPerformance.now()
    f.draw({x,z,mx,mz},false,frustum,camera.position,false,1/hz,i===0)
    result.drawMs+=realPerformance.now()-stamp
    const dc=s.cold-cold,db=s.uploadedBytes-uploaded
    if(i>0&&dc){result.peakCold=Math.max(result.peakCold,dc);result.peakColdKiB=Math.max(result.peakColdKiB,db/1024)}
    assert(!(dc&&s.prepared>prepared),'never stack speculative and visible uploads')
    result.peakResident=Math.max(result.peakResident,f.u.cityResident.value)
    result.states.push(f.tiles.flatMap((m,j)=>m.visible?[[j,m.geometry.drawRange.start,m.geometry.drawRange.count,m.renderOrder,m.position.x||0,m.position.z||0]]:[]))
    now+=1000/hz
  }}finally{Frustum.prototype.intersectsBox=original}
  result.cold=s.cold-before.cold;result.warm=s.prepared-before.prepared;result.hits=s.hits-before.hits;result.totalKiB=(s.uploadedBytes-before.uploadedBytes)/1024
  result.signature=createHash('sha256').update(JSON.stringify(result.states)).digest('hex')
  result.drawMs=+result.drawMs.toFixed(3)
  f.draw.release();return result
}
try{
  const fresh=fixture({makeBlocks,facadeMaterial}),old=fixture(previous),rows=[]
  assert.equal(fresh.u.cityStream.staticBytes,old.u.cityStream.staticBytes,'same City geometry')
  for(const c of cases)for(const hz of [20,30,60]){
    const a=run(old,c,hz),b=run(fresh,c,hz)
    assert.deepEqual(b.states,a.states,c.id+' '+hz+' unchanged visible meshes and index windows')
    const {cold,peakColdKiB:peak,totalKiB:bytes,peakResident:resident,boxTests:boxes}=a
    if(c.id==='slow-west-turn'||c.id==='low-speed-corner'){
      assert(b.cold<=cold-8,'slow-turn prediction must retire cold uploads')
      assert(b.peakColdKiB<peak,'lower peak visible upload')
      assert(b.totalKiB<=bytes+64,'one small speculative tile at most')
      assert(b.peakResident<=resident+1)
    }else{
      assert.equal(b.cold,cold);assert(b.totalKiB<=bytes+.01)
      assert(b.boxTests<boxes*.94,'restrict high-speed radial candidate scan')
      assert.equal(b.peakResident,resident)
    }
    const summary=x=>x&&Object.fromEntries(Object.entries(x).filter(([k])=>k!=='states'))
    rows.push({before:summary(a),after:summary(b)})
  }
  console.log(JSON.stringify(rows))
}finally{Object.defineProperty(globalThis,'performance',priorPerformance)}
