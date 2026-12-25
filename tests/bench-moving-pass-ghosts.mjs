import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'

// Usage: node tests/bench-moving-pass-ghosts.mjs /path/to/old/checkout
// Local authored HWG lines only. Time complete moving pace updates, not
// decoding a pack, loading a route, rendering meshes, GPU or browser frames.
assert(process.argv[2],'Supply the baseline checkout')
const base=pathToFileURL(resolve(process.argv[2])+'/')
const here=new URL('../',import.meta.url)
const cases=[]
for(const city of [false,true]){
  const buf=Uint8Array.from(readFileSync(new URL('public/'+(city?'paces.hwg':'solo-paces.hwg'),here))).buffer
  for(const [label,lag] of [['time-line',1],['slower',1.22]]){
    const scenes=[]
    for(const root of [base,here]){
      const {PassGhosts,unpackLines}=await import(new URL('src/pass-ghosts.js',root))
      const {cityPose}=await import(new URL('src/leader-recorder.js',root))
      const tracks=[]
      for(let index=0;index<8;index++){
        const lines=unpackLines(buf,index,1,city),pack=new PassGhosts()
        pack.practice(lines,true,true)
        const times=[],out={}
        for(let ms=8017;ms<Math.min(lines.time.duration,lines.drift.duration)-1700;ms+=1000/60){
          const pose=city?cityPose(lines.time,ms/lag,out):lines.time.sample(ms/lag,out)
          times.push([ms,pose.a,city?pose.x:pose.b,city?pose.z:0])
        }
        tracks.push({pack,times,g:{city,player:{}},r:{index,active:true,direction:1,lap:0}})
      }
      scenes.push(tracks)
    }
    // New render-only axle/heading data can differ from the baseline.
    // The existing poses, title identity, and range culling must still match.
    const motion=new Set(['rack','heading','slip','reverse','mx','mz','longitudinal','lateral','yawRate','airV','distance','cuts','observedDrift'])
    const show=(a)=>a?Object.fromEntries(Object.entries(a).filter(([k])=>!motion.has(k))
      .map(([k,v])=>[k,k==='tape'?v.id:k==='other'?show(v):v])):null
    const update=(track,i)=>{
      const {times,g,r,pack}=track,s=times[i];r.elapsed=s[0];r.previous=s[1];g.player.x=s[2];g.player.z=s[3]
      return pack.pace(g,r)
    }
    let checks=0,poses=0
    for(let k=0;k<8;k++)for(let i=0;i<scenes[0][k].times.length;i++){
      const a=show(update(scenes[0][k],i)),b=show(update(scenes[1][k],i))
      assert.deepEqual(a,b);checks++;poses+=!!a+!!a?.other
    }
    cases.push({city,label,scenes,checks,poses,update})
  }
}
for(const {city,label,scenes,checks,poses,update} of cases){
  const times=[[],[]]
  for(let n=0;n<27;n++)for(const j of n%2?[1,0]:[0,1]){
    let count=0
    const start=performance.now()
    for(const track of scenes[j])for(let i=0;i<track.times.length;i++){
      const a=update(track,i);count+=!!a+!!a?.other
    }
    const elapsed=performance.now()-start
    assert.equal(count,poses)
    if(n>=4)times[j].push(elapsed)
  }
  const p50=a=>+a.sort((x,y)=>x-y)[Math.floor(a.length/2)].toFixed(3)
  console.log(JSON.stringify({city,pace:label,updates:checks,visibleSamples:poses,hiddenSamples:2*checks-poses,
    pairedBatches:times[0].length,medianBatchMs:times.map(p50)}))
}

// After those ghosts are out of range, an already prepared pair need not
// leave its model transforms in Three's matrix-world traversal.
const {Scene,PerspectiveCamera}=await import('three')
const hud={append(n){n.parentNode=this}}
globalThis.document={
  createElement:()=>({getContext:()=>({fillText(){}}),dataset:{},style:{},setAttribute(){},append(){},remove(){}}),
  getElementById:()=>hud
}
const stages=[]
for(const root of [base,here]){
  const {leaderCar}=await import(new URL('src/leader-car.js',root))
  const scene=new Scene(),camera=new PerspectiveCamera(60,2,.1,500)
  camera.position.set(0,2,8)
  const ghosts=leaderCar({},camera)
  const car={x:0,z:-9,a:9,b:0,gap:9,separation:9,variant:1,metric:'time',altitude:0,
    azimuth:0,airPitch:0,roll:0,steer:0,brake:0,rack:{frontSpin:1,rearSpin:1},tape:{reference:true,leader:{name:'Practice'}}}
  ghosts.draw(scene,{...car,other:{...car,metric:'drift',z:-14,a:14,gap:14}}, {x:0,z:0},null,900,450)
  ghosts.park()
  let attached=0;scene.traverse(()=>attached++)
  stages.push({scene,ghosts,parkedDescendants:attached-1})
}
const batches=[[],[]]
for(let n=0;n<27;n++)for(const j of n%2?[1,0]:[0,1]){
  const {scene,ghosts}=stages[j],tic=performance.now()
  for(let i=0;i<10000;i++){ghosts.park();scene.updateMatrixWorld()}
  const dt=performance.now()-tic
  if(n>=4)batches[j].push(dt)
}
console.log(JSON.stringify({parkedUpdates:10000,parkedDescendants:stages.map(s=>s.parkedDescendants),
  medianBatchMs:batches.map(a=>+a.sort((x,y)=>x-y)[11].toFixed(3))}))
stages.forEach(s=>s.ghosts.dispose())
