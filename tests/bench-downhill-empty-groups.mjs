import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Fog,Material,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {tougeCourse} from '../src/touge-track.js'
import {size} from '../src/city/atlas.js'

// Compare a control checkout with this one. Measure projected scene-graph
// work, not GPU draws or phone FPS. No online rooms or player data.
assert(process.argv[2],'node tests/bench-downhill-empty-groups.mjs /path/to/control')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
const makers=await Promise.all(roots.map(async root=>({
  touge:(await import(new URL('src/touge-scenery.js',root))).makeTouge,
  ridge:(await import(new URL('src/city/ridge-view.js',root))).makeRidge
})))
function fixture(make,city,gate){
  const scene=new Scene(),material=new Material(),u={clock:{value:0},valleyRange:{value:270},
    storm:{value:new Vector4()},reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:.9},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  scene.fog=new Fog(0);scene.matrixWorldAutoUpdate=!city
  const render=city?make.ridge(scene,u,material,material):make.touge(scene,u,null,gate.index)
  const valley=city?scene.children[0].children[0]:scene.children[0]
  for(let k=0;k<20;k++){
    const s=k*120+60
    if(city)assert.equal(render.resume(ridgePoint(gate,crest-s,0),0),false)
    else assert(render.prepare(s,0,gate.index))
  }
  let updates=0
  const restore=[]
  for(const chunk of valley.children)for(const child of chunk.children){
    const original=child.updateMatrixWorld
    restore.push(()=>{delete child.updateMatrixWorld})
    child.updateMatrixWorld=function(force){updates++;return original.call(this,force)}
  }
  return {scene,valley,render,read:()=>updates,unwatch(){restore.forEach(f=>f())},release(){render.release();material.dispose()}}
}
function update(scene,city){
  if(city){for(const node of scene.children)if(node.visible&&node.matrixWorldAutoUpdate)node.updateMatrixWorld()}
  else scene.updateMatrixWorld()
}
for(const city of [false,true]){
  let poses=0,meshes=0,skips=0
  const work=[0,0],visits=[0,0],cpu=[0,0],time=process.env.MEASURE_PASS_CULL==='1'
  for(const gate of climbs){
    const sets=makers.map(m=>fixture(m,city,gate))
    const camera=new PerspectiveCamera(58.65,896/414,.23,city?915:520),course=tougeCourse(1,gate.index)
    const inputs=[]
    try{
      for(let f=0;f<200;f++){
        const s=(f*12+(city?20:-20)),rear=f%25<12
        let game
        if(city){
          const p=ridgePoint(gate,crest-Math.min(2375,s),.6)
          p.x+=f>140?size:0;p.azimuth+=Math.PI;p.mx=p.mz=0
          const sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
          camera.position.set(p.x-6.1*sn,p.altitude+2.32,p.z+6.1*cs)
          camera.lookAt(p.x+12*sn,p.altitude+.9,p.z-12*cs);game={player:p,time:27,returnAt:-1}
        }else{
          camera.position.set(0,2.7-7.91*Math.tan(course.grade(s))*.89,7.91)
          camera.rotation.set(Math.atan(course.grade(s))*.81,-(course.heading(s+14)-course.heading(s))*.57,0,'YXZ')
          camera.setViewOffset(896,414,0,.101*414,896,414)
        }
        if(rear)camera.rotateY(Math.PI)
        camera.updateMatrixWorld()
        if(time)inputs.push([camera.clone(),game,s])
        for(const [j,x] of sets.entries()){
          if(city)assert(x.render(game,camera,{valley:270},false))
          else x.render(camera,course,s)
          const prev=x.read()
          update(x.scene,city)
          work[j]+=x.read()-prev
          for(const chunk of x.valley.children)if(chunk.visible)visits[j]+=chunk.children.length
        }
        for(const [k,a] of sets[0].valley.children.entries()){
          const b=sets[1].valley.children[k]
          if(a.visible&&!b.visible){assert(a.children.every(o=>!o.visible));skips++}
          for(const [l,original] of a.children.entries()){
            const candidate=b.children[l]
            assert.equal(a.visible&&original.visible,b.visible&&candidate.visible)
            if(!a.visible||!original.visible)continue
            assert.deepEqual(original.geometry.drawRange,candidate.geometry.drawRange)
            assert.deepEqual(original.matrixWorld.elements,candidate.matrixWorld.elements)
            meshes++
          }
        }
        poses++
      }
      if(time){
        sets.forEach(x=>x.unwatch())
        const measure=x=>{
          const start=process.threadCpuUsage()
          for(let rep=0;rep<2;rep++)for(const [cam,game,s] of inputs){
            if(city)x.render(game,cam,{valley:270},false)
            else x.render(cam,course,s)
            update(x.scene,city)
          }
          const t=process.threadCpuUsage(start);return (t.user+t.system)/1000
        }
        for(let warm=0;warm<2;warm++)sets.forEach(measure)
        const samples=[[],[]]
        for(let i=0;i<8;i++)for(const j of i%2?[1,0]:[0,1])samples[j].push(measure(sets[j]))
        for(const j of [0,1])cpu[j]+=samples[j].sort((a,b)=>a-b)[4]
      }
    }finally{sets.forEach(x=>x.release())}
  }
  if(city){assert.equal(skips,0);assert.equal(work[0],work[1]);assert.equal(visits[0],visits[1])}
  else assert(skips>0&&work[1]<work[0]&&visits[1]<visits[0])
  console.log(JSON.stringify({mode:city?'city':'standalone',poses,meshes,skips,matrixUpdates:work,projectChildVisits:visits,cpuMs:time?cpu.map(ms=>+ms.toFixed(2)):undefined}))
}
