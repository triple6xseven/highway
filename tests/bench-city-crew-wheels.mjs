// node tests/bench-city-crew-wheels.mjs /path/to/old-checkout
// Isolated visual CPU; no network, GPU, physics or device FPS measurement.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Quaternion} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'

const previous=process.argv[2]
assert(previous,'Pass the previous checkout for the A/B')
const original=(await import(pathToFileURL(resolve(previous,'src/cars.js')))).makeCar
const args=Array.from({length:3600*3},(_,n)=>{
  const t=(n/3|0)/60,seat=n%3,q=t+.47*seat,parked=q%8<1.6
  return parked?[0,0,1,0,0,0]:[
    Math.sin(q*2.7)*.49,q%5<.4?.4:q*49%6.28,q%3.3<.8?1:0,
    .08*Math.sin(q*4),.065*Math.cos(q*2),q%7<.6?0:q*51%6.28
  ]
})
const teams=[original,makeCar].map(create=>[1,31,32].map(id=>create(0xffffff,'hero',id,{},true)))
const wheels=teams.map(t=>t.map(c=>c.children.find(o=>o.isInstancedMesh).instanceMatrix))
const same=(a,b)=>assert.deepEqual(a,b)
function verify(){
  const quat=Quaternion.prototype.setFromEuler,counts=[0,0]
  let k=0
  try{
    Quaternion.prototype.setFromEuler=function(...a){counts[k]++;return quat.apply(this,a)}
    for(let n=0;n<args.length;n++){
      const i=n%3,ca=teams[0][i],cb=teams[1][i],a=wheels[0][i],b=wheels[1][i]
      for(k=0;k<2;k++){
        const car=teams[k][i],attr=wheels[k][i]
        if(n===1800+i)car.userData.customize(0x543210,true,0x444444,'CREW',fitPart(0,2,2))
        attr.clearUpdateRanges()
        car.userData.drive(...args[n])
      }
      same(ca.children[0].quaternion.toArray(),cb.children[0].quaternion.toArray())
      same(ca.children[0].rotation.toArray(),cb.children[0].rotation.toArray())
      same(a.array,b.array);same(a.updateRanges,b.updateRanges);same(a.version,b.version)
      // Tumble support also consumes these unrounded (Float64) wheel poses.
      for(let j=0;j<4;j++)same(ca.userData.wheels[j].matrix.elements,cb.userData.wheels[j].matrix.elements)
    }
  }finally{Quaternion.prototype.setFromEuler=quat}
  return counts
}
function run(team,attributes){
  const t=performance.now()
  for(let n=0;n<args.length;n++){
    const i=n%3
    attributes[i].clearUpdateRanges()
    team[i].userData.drive(...args[n])
  }
  return performance.now()-t
}
try{
  const quaternions=verify(),durations=[[],[]]
  let wins=0
  for(let j=0;j<29;j++){
    const times=[]
    for(const k of j%2?[1,0]:[0,1])times[k]=run(teams[k],wheels[k])
    if(j>=6){for(const k of [0,1])durations[k].push(times[k]);if(times[1]<times[0])wins++}
  }
  console.log({drawnPoses:args.length,simulatedSeconds:60,sameMatrices:args.length*4,quaternions,pairs:23,wins,
    ms:durations.map(samples=>+samples.sort((a,b)=>a-b)[samples.length>>1].toFixed(2))})
}finally{for(const t of teams)for(const car of t)car.userData.release()}
