// node tests/bench-skid-window.mjs BASELINE_CHECKOUT (with its dependencies installed).
// Compare inputs to every nontransparent tyre triangle and every drawn particle.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene} from 'three'
import {makeSkid} from '../src/skid.js'
import {tougeCourse} from '../src/touge-track.js'

const {makeSkid:baseline}=await import(pathToFileURL(resolve(process.argv[2],'src/skid.js')))
function setup(make,city,route){
  const scene=new Scene(),stats={projections:0,triangles:0,uploadBytes:0,visible:0}
  const out={},wrap=x=>x-2160*Math.floor(x/2160+.5),space={wrap,angle:a=>Math.atan2(Math.sin(a),Math.cos(a))}
  let station
  function at(d,x,v){
    stats.projections++
    if(!route)return v.set(x,0,-d)
    route.point(station+d,x,out)
    return v.set(out.x,out.y,out.z)
  }
  const draw=make(scene,at,city?space:null)
  const p={}
  return {scene,stats,step(i,kind){
    const t=i%160,dt=i%383===341?.105:1/60
    station=(i%953)*.695+.0023*Math.sin(i*.27)
    Object.assign(p,{s:station,x:city?1076+Math.sin(i*.021)*9:.8*Math.sin(i*.063),z:wrap(1060-station),yaw:.37*Math.sin(i*.128),
      slip:kind==='sustained'?.55:t>=55&&t<68||t>=91&&t<131?.47+.11*Math.cos(i*.277):0,
      altitude:.04*Math.sin(i*.06),grade:.11*Math.cos(i*.15),bank:.07*Math.sin(i*.13),airY:0,v:42,
      impact:i%127===78?.85:0,adrenaline:i%93<47})
    draw(p,dt,i%135<85?.62:0,i%411!==197,i%220<75,i%273>250,p,route?.banked?route:null)
    const [mesh]=scene.children
    if(mesh.visible){
      stats.visible++
      stats.triangles+=mesh.geometry.drawRange.count/3
      stats.uploadBytes+=(mesh.geometry.drawRange.count/12+1)*4*3*4*2
    }
    for(const obj of scene.children)if(obj.visible)
      for(const field of Object.values(obj.geometry.attributes))field.clearUpdateRanges()
  }}
}
function visibleRows(mesh){
  const g=mesh.geometry,rows=g.drawRange.count/12
  const trace=g.attributes.trace
  const spans=[]
  for(let j=0;j<rows;j++)
    if(trace.getZ(4*j)>0||trace.getZ(4*(j+1))>0)spans.push(j)
  return spans
}
function bytes(field,first,count){
  const a=field.array
  return Buffer.from(a.buffer,a.byteOffset+first*field.itemSize*4,count*field.itemSize*4)
}
function compare(left,right){
  for(let i=0;i<3;i++){
    const a=left.children[i],b=right.children[i]
    assert.equal(b.visible,a.visible)
    if(!a.visible)continue
    if(!i){
      const old=visibleRows(a),next=visibleRows(b)
      assert.equal(next.length,old.length)
      for(const name of ['position','trace']){
        const l=a.geometry.attributes[name],r=b.geometry.attributes[name]
        for(let j=0;j<old.length;j++)
          assert(bytes(l,4*old[j],8).equals(bytes(r,4*next[j],8)),name)
      }
    }else{
      const n=a.geometry.instanceCount
      assert.equal(b.geometry.instanceCount,n)
      for(const name of ['origin','params'])assert(bytes(a.geometry.attributes[name],0,n).equals(bytes(b.geometry.attributes[name],0,n)),name)
    }
  }
}
const frames=1250
for(const [kind,city,route] of [['intermittent',false,null],['intermittent',true,null],['intermittent',false,tougeCourse(1,14)],['sustained',false,null]]){
  const sides=[baseline,makeSkid].map(make=>setup(make,city,route))
  for(let i=0;i<frames;i++) {for(const side of sides)side.step(i,kind);compare(...sides.map(s=>s.scene))}
  const work=sides.map(s=>({...s.stats})),ms=[[],[]]
  for(let rep=0;rep<13;rep++)for(const j of rep%2?[1,0]:[0,1]){
    const start=performance.now()
    for(let i=0;i<frames;i++)sides[j].step(i,kind)
    if(rep>=2)ms[j].push(performance.now()-start)
  }
  const med=a=>+a.toSorted((a,b)=>a-b)[a.length>>1].toFixed(2)
  console.log(JSON.stringify({kind,route:route?'orbital':city?'city':'road',frames,work,p50ms:ms.map(med),timedPairs:11}))
}
