// node tests/bench-city-traffic-window.mjs /path/to/baseline [--soak]
// Real Three instance buffers, no GPU/browser. Timings are traffic CPU only.
// --soak compares 32 minutes of simulation time; it does not measure thermals.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene,PerspectiveCamera,Frustum,Matrix4} from 'three'
import {wrap,size,elevation} from '../src/city/atlas.js'
import {avenues} from '../src/city/signals.js'
import {visitTraffic} from '../src/city/traffic.js'
import {makeCityTraffic} from '../src/city/traffic-view.js'

if(!process.argv[2])throw Error('Pass the baseline checkout with its dependencies installed')
const oldURL=pathToFileURL(resolve(process.argv[2],'src/city/traffic-view.js'))
const old=await import(oldURL),oldTraffic=await import(new URL('traffic.js',oldURL))
if(old.makeCityTraffic===makeCityTraffic)throw Error('The baseline must be a separate checkout')
const u={reach:{value:340}},camera=new PerspectiveCamera(66,896/414,.12,700),matrix=new Matrix4()
const A=new Scene(),B=new Scene(),baseline=old.makeCityTraffic(A,u),candidate=makeCityTraffic(B,u)
const soak=process.argv.includes('--soak'),frames=soak?115200:3200,trace=[]
let rows=0,painted=0
for(let f=0;f<frames;f++){
  const leg=Math.floor(f/(soak?5200:400)),k=f%(soak?5200:400)
  const x=(leg===7&&!soak?900:avenues[leg%4][0])+(soak?12:17)*Math.sin(k*(soak?.004:.009))
  const z=soak?wrap(-1064+(leg%2?1:-1)*k*.734):wrap((leg%2?1040:-1040)+(leg%2?1:-1)*k*.8)
  const yaw=soak?(leg%2?0:Math.PI)+(Math.floor(k/243)%4===3?Math.PI:0)+.34*Math.sin(f*.0082):f/92
  const y=elevation(x,z)+3
  camera.position.set(x,y,z);camera.lookAt(x+Math.sin(yaw),y-.07,z+Math.cos(yaw));camera.updateMatrixWorld(true)
  const frustum=new Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const range=[267,170,267,189,267,170,267,267][leg%8],reach=soak?[340,380,249,153][Math.floor(f/811)%4]:range/.84
  const eco=soak?Math.floor(f/587)%3===1:range===170
  const game={player:{x,z},time:soak?f/60-(leg%3)*81:83.25*leg+k/60}
  u.reach.value=reach
  baseline(game,frustum,eco,false);candidate(game,frustum,eco,false)
  for(const [j,m] of A.children.entries()){
    const n=B.children[j]
    assert.equal(n.count,m.count);assert.equal(n.visible,m.visible)
    const bytes=mesh=>new Uint8Array(mesh.instanceMatrix.array.buffer,0,mesh.count*64)
    assert.equal(Buffer.compare(bytes(m),bytes(n)),0)
    rows+=m.count
  }
  if(A.children[0].visible||A.children[1].visible)painted++
  if(!soak)trace.push({game,frustum,reach,eco})
}
console.log({frames,painted,identicalMatrixRows:rows})
if(!soak){
  const run=draw=>{
    const start=process.cpuUsage()
    for(const {game,frustum,reach,eco} of trace){u.reach.value=reach;draw(game,frustum,eco,false)}
    const {user,system}=process.cpuUsage(start)
    return (user+system)/1000
  }
  const times=[[],[]],ratios=[]
  for(let i=0;i<21;i++){
    let a,b
    if(i%2){a=run(baseline);b=run(candidate)}else{b=run(candidate);a=run(baseline)}
    if(i>=4){times[0].push(a);times[1].push(b);ratios.push(b/a)}
  }
  const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
  // Every exact lanePosition reads station once; laneSpeed never does. Count
  // on the actual timetable AFTER timing, so getters cannot affect the result.
  function calls(visit,draw){
    let n=0
    visit({x:0,z:0},0,size,car=>{
      const station=car.station
      Object.defineProperty(car,'station',{configurable:true,get(){n++;return station}})
    })
    n=0
    run(draw)
    return n
  }
  console.log({baselineCpuMs:median(times[0]),candidateCpuMs:median(times[1]),medianRatio:median(ratios),
    fasterPairs:ratios.filter(r=>r<1).length,pairs:ratios.length,
    baselinePositions:calls(oldTraffic.visitTraffic,baseline),candidatePositions:calls(visitTraffic,candidate)})
}
