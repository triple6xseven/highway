import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {Fog,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {makeRidge as after} from '../src/city/ridge-view.js'

// CPU/render-state A/B, not frame rate. A real City mouth approach exercises
// the prewarm guard and the real culler, with no browser/GPU or remote data.
assert(process.argv[2],'Supply a baseline checkout')
const {makeRidge:before}=await import(pathToFileURL(resolve(process.argv[2],'src/city/ridge-view.js')))
const plan={valley:400}
function fixture(make){
  const scene=new Scene(),material=new MeshBasicMaterial()
  const camera=new PerspectiveCamera(55,1195/552,.23,915)
  const u={rough:{value:null},clock:{value:0},valleyRange:{value:plan.valley},storm:{value:new Vector4()},
    reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:0},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  scene.fog=new Fog(0)
  return {scene,material,camera,u,draw:make(scene,u,material,material)}
}
function drawState(scene,checksums){
  const layers=[]
  for(const node of scene.children[0].children[0].children){
    if(!node.visible)continue
    for(const [id,mesh] of node.children.entries()){
      if(!mesh.visible)continue
      const g=mesh.geometry
      let key=checksums.get(g)
      if(!key){
        const hash=createHash('sha256')
        for(const a of [g.index,...Object.values(g.attributes)])if(a)
          hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength))
        key=hash.digest('hex')
        checksums.set(g,key)
      }
      layers.push([id,key,g.drawRange.start,g.drawRange.count,mesh.renderOrder])
    }
  }
  return layers.sort((a,b)=>a[1].localeCompare(b[1]))
}
function run(make,{gate,speed,hz,portal},check=false){
  const f=fixture(make),{camera,u,scene,draw}=f,preview=scene.children.at(-1),checksums=new WeakMap()
  const p={ridge:0,climb:0,x:gate.x+(portal?3:0)*gate.dir,z:gate.z,mx:0,mz:speed*gate.dir,azimuth:gate.dir>0?Math.PI:0}
  const g={player:p,time:0,returnAt:-1},time=[],states=[],builds=[]
  let simultaneous=0,uploaded=0,optionalBuilds=0,firstVisibleMissing=0
  function pose(x,y,z,fx,fz){
    camera.position.set(x-6*fx,y+2.32,z-6*fz)
    camera.lookAt(x+7*fx,y+.91,z+7*fz)
    camera.updateMatrixWorld()
  }
  function frame(){
    g.time+=1/hz
    const n=u.passStream.built,t=performance.now(),show=draw(g,camera,plan,false,null)
    const took=performance.now()-t
    if(show){
      if(!states.length)firstVisibleMissing=u.passStream.built-n
      states.push(check?drawState(scene,checksums):[])
      builds.push(took)
    }else{
      time.push(took)
      optionalBuilds+=u.passStream.built-n
      if(preview.visible){uploaded++;if(u.passStream.built>n)simultaneous++}
    }
    draw.finish()
  }
  try{
    for(let d=Math.min(75,speed*1.6);d>0;d-=speed/hz){
      p.z=gate.z-d*gate.dir
      pose(p.x,0,p.z,0,gate.dir)
      frame()
    }
    if(!portal){
      for(let d=0;d<120;d+=speed/hz){
        const q=ridgePoint(gate,d);Object.assign(p,q,{mx:q.fx*speed,mz:q.fz*speed})
        pose(q.x,q.y,q.z,q.fx,q.fz);frame()
      }
    }else{
      for(let d=crest+9;d>crest-61;d-=speed/hz){
        const q=ridgePoint(gate,d,-2.45);Object.assign(p,q,{mx:-q.fx*speed,mz:-q.fz*speed})
        pose(q.x,q.y,q.z,-q.fx,-q.fz);frame()
      }
    }
    assert.ok(states.length>0&&(!check||states.every(layers=>layers.length>0)))
    return {states,simultaneous,uploaded,firstVisibleMissing,optionalBuilds,peakOptional:Math.max(...time),peakVisible:Math.max(...builds)}
  }finally{draw.release();f.material.dispose()}
}
const cases=[]
for(const gate of [climbs[0],climbs[2],climbs[7]])for(const [speed,hz] of [[17,60],[34,30],[48,20]])
for(const portal of [false,true])cases.push({gate,speed,hz,portal})
let frames=0
const uploads=[0,0],overlaps=[0,0],visibleMisses=[0,0]
for(const plan of cases){
  const a=run(before,plan,true),b=run(after,plan,true)
  assert.deepEqual(b.states,a.states)
  frames+=a.states.length
  if(b.firstVisibleMissing>a.firstVisibleMissing)console.log("extra first draw",plan.gate.name,plan.speed,plan.hz,plan.portal,b.firstVisibleMissing,a.optionalBuilds,b.optionalBuilds)
  for(const [i,p] of [a,b].entries()){
    uploads[i]+=p.uploaded;overlaps[i]+=p.simultaneous;visibleMisses[i]+=p.firstVisibleMissing
  }
}
assert.equal(overlaps[1],0)
const timings=[[],[]],visible=[[],[]],fn=[before,after]
for(let i=-2;i<12;i++){
  for(const j of i%2?[1,0]:[0,1]){
    for(const p of cases){
      const res=run(fn[j],p)
      if(i>=0){timings[j].push(res.peakOptional);visible[j].push(res.peakVisible)}
    }
  }
}
const q=(list,p)=>+list.slice().sort((a,b)=>a-b)[Math.ceil(list.length*p)-1].toFixed(3)
console.log(JSON.stringify({scenarios:cases.length,visibleFramesIdentical:frames,
  optionalUploads:uploads,optionalBakeAndUploadSameFrame:overlaps,firstVisibleSectionMisses:visibleMisses,
  pairs:timings[0].length,optionalPeakP50Ms:timings.map(a=>q(a,.5)),optionalPeakP95Ms:timings.map(a=>q(a,.95)),
  visiblePeakP50Ms:visible.map(a=>q(a,.5)),visiblePeakP95Ms:visible.map(a=>q(a,.95))}))
