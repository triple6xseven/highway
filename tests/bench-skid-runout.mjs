// node tests/bench-skid-runout.mjs /path/to/previous-checkout
// Isolates actual skid update CPU. A repeatable 12 s alternation between a
// slide, straight driving and a scrape is not a recorded ride or phone FPS.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import * as T from 'three'
import {makeSkid} from '../src/skid.js'
import {tougeCourse,mountainRibbon} from '../src/touge-track.js'
import {wrap,angle} from '../src/city/atlas.js'

const previous=process.argv[2]
assert(previous,'Supply a baseline checkout')
const {makeSkid:before}=await import(pathToFileURL(resolve(previous,'src/skid.js')))
const course=tougeCourse(1,4),dt=1/60
function setup(factory,city){
  const scene=new T.Scene(),road=mountainRibbon(new Float32Array(10),2,1,true)
  let projections=0
  const p={s:830,x:1,yaw:.33,v:36,slip:0,impact:0,airY:0,bank:.04,grade:-.09},pos={}
  const update=factory(scene,(d,x,out)=>{projections++;return road.at(d,x,out)},city?{wrap,angle}:null)
  return {scene,step(i){
    const t=i%180
    p.v=36+7*Math.sin(i/110);p.s+=p.v*dt;p.x=Math.sin(i/31)
    p.yaw=.3*Math.sin(i/31);p.slip=t<58?.32+.14*Math.sin(i/17):0
    p.impact=t===128?.84:0;p.scrape=t===35?.52:0
    if(city){
      course.point(course.station(p.s),p.x,pos)
      p.x=wrap(pos.x);p.z=wrap(pos.z);p.altitude=pos.y
      p.yaw+=course.heading(p.s)
    }else road.update(p.s,course)
    const start=performance.now()
    update(p,dt,i%133<67?.7:0,true,i%241>=180,i%277>=255)
    return performance.now()-start
  },projections:()=>projections}
}
function submitted(scene){
  return scene.children.map(({visible,geometry:g})=>{
    if(!visible)return null
    if(g.isInstancedBufferGeometry)return [g.instanceCount,...['origin','params'].map(k=>g.attributes[k].array.subarray(0,g.instanceCount*4))]
    const count=Math.max(...g.index.array.subarray(0,g.drawRange.count))+1
    return [g.drawRange.count,...['position','trace'].map(k=>g.attributes[k].array.subarray(0,count*3))]
  })
}
for(const city of [false,true]){
  const a=setup(before,city),b=setup(makeSkid,city)
  const frames=720,active=[0,0,0]
  for(let i=0;i<frames;i++){
    a.step(i);b.step(i)
    assert.deepEqual(submitted(a.scene),submitted(b.scene),'submitted buffers at frame '+i)
    b.scene.children.forEach((v,j)=>{if(v.visible)active[j]++})
  }
  for(const n of active)assert(n>0&&n<frames)
  const cpu=[[],[]]
  for(let sample=0;sample<19;sample++){
    for(const n of sample%2?[1,0]:[0,1]){
      const run=setup(n?makeSkid:before,city)
      let total=0
      for(let i=0;i<frames;i++)total+=run.step(i)
      if(sample>=4)cpu[n].push(total)
    }
  }
  const med=values=>+values.sort((a,b)=>a-b)[Math.floor(values.length/2)].toFixed(3)
  console.log(JSON.stringify({mode:city?'city-pass':'standalone',route:'Violet Fang',frames,activeFrames:active,
    roadProjections:[a.projections(),b.projections()],pairedBatches:cpu[0].length,medianSkidUpdateMs:cpu.map(med)}))
}
