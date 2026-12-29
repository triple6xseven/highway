import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import * as T from 'three'
import {surface} from '../../../../src/surface.js'
import {arcadeHeight,belowDeck} from '../../../../src/arcade-track.js'
import {prismLane,prismStation} from '../../../../src/arcade.js'
import {routeAtmosphere,worldName} from '../../../../src/districts.js'
import {trafficRoadPose} from '../../../../src/traffic-road-pose.js'
import {ruleset} from '../../../../src/physics/version.js'
const root=fileURLToPath(new URL('../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(git('status','--porcelain','--','src','scripts/road.rs','public/road.wasm','package.json','package-lock.json'),'','source drift')
const out=process.argv[2];assert(out&&!existsSync(out));mkdirSync(out)
const module=new WebAssembly.Module(readFileSync(join(root,'public/road.wasm')))
const scene=new T.Scene(),road=surface(scene,new WebAssembly.Instance(module).exports,{}),mesh=scene.children[0]
const roadCases=[],ribbonChunks=[],indices=mesh.geometry.index.array
const cases=[[-100,0],[0,1],[74.99,91],[75,2],[118.5,83],[237,31],[315,23],[469.999,0xdeadbeef],[1260,963],[2100,721],[2520,71],[123456.75,0xffffffff],[4e6,133],[1e9,83]]
for(const [station,seed] of cases)for(const wide of [false,true])for(const reverse of [false,true]){
  road.update(station,seed,false,wide,reverse)
  const data=mesh.geometry.attributes.position.data.array
  const samples=[]
  for(const [d,x] of [[-60,-18],[-32,-13.3],[-.125,-1.9],[0,1.9],[2.5,5.7],[112.75,16],[428.125,8.62],[448,31],[500,-9.5]])for(const roadside of [false,true]){
    const xx=roadside&&wide?x+Math.sign(x)*7.6:x
    samples.push({d,x,roadside,point:road.at(d,xx,new T.Vector3()).toArray()})
  }
  ribbonChunks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength).subarray().slice())
  // Explicit copy: original rolling buffer is reused.
  ribbonChunks[ribbonChunks.length-1]=Buffer.from(ribbonChunks.at(-1))
  assert.equal(road.at.yaw(17.5),0)
  roadCases.push({station,seed,wide,reverse,samples})
}
writeFileSync(join(out,'ribbons.bin'),Buffer.concat(ribbonChunks))
writeFileSync(join(out,'indices.bin'),Buffer.from(indices.buffer,indices.byteOffset,indices.byteLength))
const districts=[false,true,'crown']
const stages=[]
for(const s of [-2521,-2100,-1,0,402,469.5,470,538,1192,1260,1328,2032,2100,2168,2519.999,2520,2521,1e9])for(const [start,stage] of districts.entries()){
  const x=routeAtmosphere(s,stage,{})
  stages.push({s,start,district:districts.indexOf(x.stage),label:worldName(x.stage),sea:x.sea,magic:x.magic})
}
const sample=[]
for(const seed of [0,1,721,963,0xffffffff])for(let i=0;i<1024;i++){
  const s=prismStation(i)
  sample.push({seed,i,s,x:prismLane(seed,i)})
}
const heights=Array.from({length:1025},(_,i)=>[-100,arcadeHeight(-100)][0]+i*13.437).map(s=>[s,arcadeHeight(s)])
const poses=[]
for(let i=0;i<96;i++){
  const x=Math.sin(i)*17,y=Math.cos(i*.231)*3,z=-i*1.17,fx=Math.sin(i*.452),fz=-Math.cos(i*.452),gx=Math.sin(i*.762)*.3,gz=Math.cos(i*.42)*.34
  poses.push({input:[x,y,z,fx,fz,gx,gz],matrix:trafficRoadPose(new T.Matrix4(),x,y,z,fx,fz,gx,gz).toArray()})
}

// Evaluate the *actual* source module with only import URI relocation and a
// new export for its otherwise private moveTraffic function. No body edits,
// numeric rewriting or substitute traffic algorithm. Data URI local build.
const actual=readFileSync(join(root,'src/arcade.js'),'utf8').replace(/from\s+(['"])(\.\/[^'"]+)\1/g,(m,q,p)=>'from '+JSON.stringify(pathToFileURL(resolve(root,'src',p)).href))
const source=await import('data:text/javascript;base64,'+Buffer.from(actual+'\nexport {moveTraffic as sourceMoveTraffic};').toString('base64'))
const dt=1/120
const trafficRuns=[]
let actualTrafficAirborne=0,actualRecycles=0
for(const seed of [0,963,0xffffffff])for(const modern of [false,true]){
  const g=new source.Arcade(seed,31)
  if(modern)g.surface={version:ruleset}
  let station=0
  const snapshots=[]
  function snap(tick){
    assert.equal(g.traffic.length,40)
    actualTrafficAirborne+=g.traffic.filter(c=>c.airY>0).length
    actualRecycles+=g.traffic.filter(c=>c.generation>1).length
    snapshots.push({tick,rampID:g.rampId,nextRamp:g.nextRamp,traffic:g.traffic.map(c=>({...c})),ramps:g.ramps.map(r=>({...r}))})
  }
  snap(0)
  for(let i=0;i<12000;i++){
    const t=i*dt
    const v=i%2400<240?0:Math.min(83,Math.max(3,43+40*Math.sin(t*.078)+14*Math.cos(t*.55)))
    station+=v*dt
    const p={s:station,x:13.6*Math.sin(t*.57),v,vx:7.752*Math.cos(t*.57),yaw:.38*Math.cos(t*.49),airY:Math.max(0,2.1*Math.sin(t*1.41)-.6)}
    Object.assign(g.player,p)
    g.updateRamps()
    source.sourceMoveTraffic(g,dt)
    if(i%31===0||i===11999)snap(i+1)
  }
  trafficRuns.push({seed,modern,snapshots})
}
assert(actualTrafficAirborne>100&&actualRecycles>1000)
const awardRun=[]
const score=new source.Arcade(963,31)
score.player.tank=.15;score.player.empty=true
function scoreSnap(kind,inputs){
  awardRun.push({kind,inputs,score:score.score,lastAward:score.lastAward,combo:score.combo,bestCombo:score.bestCombo,comboTime:score.comboTime,multiplier:score.multiplier,prisms:score.prisms,triples:score.triples,collectedInSet:score.collectedInSet,lastMove:score.lastMove,tank:score.player.tank,empty:score.player.empty})
}
for(let i=0;i<180;i++){
  // Original collection method, including missing first prism, triple, and
  // invulnerability. The caller owns station/Nitro; no player solver involved.
  const s=prismStation(i),start=s-.5,x=prismLane(963,i)+(i%11===7?4:0),invulnerable=i%17===5?1:0
  Object.assign(score.player,{s,x,invulnerable});score.collect(start)
  scoreSnap('collect',[start,s,x,invulnerable])
  // Actual original award method invoked with source score event formulas.
  const flight=(i%11)*.19,events=[['Jump',125+Math.min(100,75*flight)],['Air pass',260],['Near miss',180],['Clean pass',45]]
  const [move,base]=events[i%4];score.award(move,base);scoreSnap('award',[i%4,flight,s])
  // The actual step's isolated three lines for the scoring clock, no physics.
  const ticks=i%4===0?740:30
  for(let j=0;j<ticks;j++){
    score.comboTime=Math.max(0,score.comboTime-dt)
    if(!score.comboTime){score.combo=0;score.multiplier=1}
  }
  scoreSnap('clock',[ticks])
}
const result={roadCases,stages,sample,heights,poses,trafficRuns,awardRun,stats:{actualTrafficAirborne,actualRecycles}}
writeFileSync(join(out,'oracle.json'),JSON.stringify(result))
console.log('SOLO_HIGHWAY_ORIGINAL_PASS',JSON.stringify({ribbons:roadCases.length,sourceFloatWords:ribbonChunks.reduce((n,b)=>n+b.length/4,0),indices:indices.length,poses:poses.length,trafficRuns:trafficRuns.length,trafficTicks:trafficRuns.length*12000,snapshots:trafficRuns.reduce((n,x)=>n+x.snapshots.length,0),scoreEvents:awardRun.length,prisms:sample.length,actualTrafficAirborne,actualRecycles}))
