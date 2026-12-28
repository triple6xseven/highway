// Cross-platform control of the Metal visibility/packing math. This runs the
// existing Three draw-window implementation against a separately implemented
// Metal-clip positive-corner selector over all the captured native poses.
// This is an algorithmic control, not a Swift/Metal compiler or draw result.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {drawWindow,groupBounds} from '../../../../../src/draw-window.js'

const read=async p=>readFile(new URL(p,import.meta.url))
const m=JSON.parse(await read('../CanyonScenery.json')), packed=await read('../CanyonScenery.bin')
const SHA=b=>createHash('sha256').update(b).digest('hex')
const slices=await Promise.all(['Slice','ZxcSlice'].map(async name=>JSON.parse(await read(`../../../core/Fixtures/${name}.json`))))
const width=192, group=8, pad=.036, limit=335.1**2
const rows=(d)=>Array.from({length:d.count},(_,i)=>Array.from({length:6},(_,j)=>packed.readFloatLE(d.offset+i*d.stride+j*4)))
function union(a,b){return a.map((v,i)=>i<3?Math.min(v,b[i]):Math.max(v,b[i]))}
const bodies=m.sections.map((s,i)=>{
  const bounds=rows(s.body.windows),count=s.body.indices.count,t=m.route.lapTranslation.map(v=>v*m.coverage.placements[i].cycle)
  const native={bounds,count,t,groups:Array.from({length:Math.ceil(bounds.length/group)},(_,i)=>bounds.slice(i*group,(i+1)*group).reduce(union)),envelope:bounds.reduce(union)}
  native.source={bounds:new Float32Array(bounds.flat()),count}; native.source.coarse=groupBounds(native.source)
  native.geometry={setDrawRange(start,count){this.range=count?[start,start+count]:null}}
  native.translation=new T.Vector3(...t)
  return native
})

// Ported Swift clip planes: Metal NDC z in [0,w]. Three oracle uses GL
// projection. Change its z row once, then extract the six homogeneous planes.
function planes(m){
  let x=[m[0],m[4],m[8],m[12]],y=[m[1],m[5],m[9],m[13]],z=[m[2],m[6],m[10],m[14]],w=[m[3],m[7],m[11],m[15]]
  const plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]); z=plus(z,w).map(v=>v*.5)
  return [plus(w,x),minus(w,x),plus(w,y),minus(w,y),z,minus(w,z)]
}
function visible(b,t,p,eye){
  const x0=b[0]+t[0]-pad,y0=b[1]+t[1]-pad,z0=b[2]+t[2]-pad,x1=b[3]+t[0]+pad,y1=b[4]+t[1]+pad,z1=b[5]+t[2]+pad
  const dx=Math.max(0,x0-eye.x,eye.x-x1),dy=Math.max(0,y0-eye.y,eye.y-y1),dz=Math.max(0,z0-eye.z,eye.z-z1)
  if(dx*dx+dy*dy+dz*dz>limit)return false
  for(const [x,y,z,w] of p)if(x*(x>=0?x1:x0)+y*(y>=0?y1:y0)+z*(z>=0?z1:z0)+w<0)return false
  return true
}
function choose(b,p,eye){
  const hit=a=>visible(a,b.t,p,eye)
  if(!hit(b.envelope))return null
  let first=0,last=b.bounds.length-1
  while(first<=last&&!hit(b.bounds[first])){
    const g=Math.floor(first/group)
    if(!hit(b.groups[g]))first=Math.min(b.bounds.length,(g+1)*group);else first++
  }
  if(first>last)return null
  while(last>first&&!hit(b.bounds[last])){
    const g=Math.floor(last/group),start=g*group
    if(start>first&&!hit(b.groups[g]))last=start-1;else last--
  }
  return [first*width,Math.min(b.count,(last+1)*width)]
}

// Independent route grade/camera computation, with source's actual exported
// sampled road. Three's world-to-view matrix is a control for Swift math.
function cameraAt(camera,frame,samples){
  let hi=samples.findIndex(row=>row.s>frame.s);if(hi<0)hi=samples.length-1
  const lo=Math.max(0,hi-1),a=samples[lo],b=samples[hi],prev=samples[Math.max(0,lo-1)],next=samples[Math.min(samples.length-1,hi+1)]
  const f=Math.max(0,Math.min(1,(frame.s-a.s)/(b.s-a.s)))
  const h=a.heading+Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading))*f
  const l=(b.y-prev.y)/(b.s-prev.s),r=(next.y-a.y)/(next.s-a.s),grade=l+(r-l)*f,bank=a.bank+(b.bank-a.bank)*f
  const forward=new T.Vector3(Math.sin(frame.yaw),grade*Math.cos(frame.yaw-h)+Math.tan(bank)*Math.sin(frame.yaw-h),-Math.cos(frame.yaw)).normalize()
  camera.position.set(frame.x,frame.y+2.85,frame.z).addScaledVector(forward,-7.8)
  camera.lookAt(new T.Vector3(frame.x,frame.y+.8,frame.z).addScaledVector(forward,6))
  camera.updateMatrixWorld()
}

test('Metal candidate uses pinned binary, manifest and identical micron-quantized route samples',async()=>{
  assert.equal(SHA(packed),'d6fb8e7172e780795bb43165fc738319b932ce77a5fea9ffb0d94077856d7587')
  assert.equal(SHA(await read('../CanyonScenery.json')),'68c075f2c79731f528944e39305dd5719b9ad100c8354d50ff1b42f0c2aa5985')
  for(const slice of slices){
    const bytes=Buffer.alloc(slice.route.samples.length*48)
    slice.route.samples.forEach((v,i)=>['s','x','y','z','heading','bank'].forEach((key,lane)=>bytes.writeBigInt64LE(BigInt(Math.round(v[key]*1e6)),i*48+lane*8)))
    assert.equal(SHA(bytes),'bce965f3b4ab23e1fc52c2cdd76bc290c09f78c820e3d5c285bea9d86e5af144')
  }
  assert.deepEqual(m.skyline.layers.map(r=>(1+r.sourceClipDepthGL)/2),[.999997,.9999960000000001,.999995])
})

test('Metal window algorithm contains source Three visibility at 8,106 recorded chase projections',()=>{
  const pv=new T.Matrix4(),frustum=new T.Frustum()
  for(const slice of slices){
    let peak=0,peakDraws=0,projections=0,extraWindows=0,submissions=0,previous=0,partial=0,trimmed=0,checks=0
    for(const aspect of [896/414,414/896,2.4]){
      const camera=new T.PerspectiveCamera(68,aspect,.1,720)
      for(const row of slice.frames){
        cameraAt(camera,row,slice.route.samples)
        pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(pv)
        const p=planes(pv.elements)
        let count=0,draws=0
        for(const b of bodies){
          drawWindow(b.geometry,b.source,b.translation,frustum,camera.position,335.1)
          const original=b.geometry.range,native=choose(b,p,camera.position)
          if(original){
            assert(native&&native[0]<=original[0]&&native[1]>=original[1],`lost original triangles at t=${row.t}, aspect=${aspect}`)
            if(native[0]<original[0]||native[1]>original[1])extraWindows++
          } else if(native)extraWindows++
          // Exhaustive candidate leaf scan catches an invalid coarse skip.
          let first=-1,last=-1
          for(let i=0;i<b.bounds.length;i++)if(visible(b.bounds[i],b.t,p,camera.position)){if(first===-1)first=i;last=i}
          assert.deepEqual(native,first===-1?null:[first*width,Math.min(b.count,(last+1)*width)])
          checks++
          if(native){
            assert.equal(native[0]%3,0);assert.equal((native[1]-native[0])%3,0)
            if(b.t[2]>1000)previous++
            if(native[1]===b.count&&b.count%width)partial++
            if(native[1]-native[0]<b.count)trimmed++
            count+=(native[1]-native[0])/3;draws++
          }
        }
        assert(count>0&&count<124597&&draws<=15)
        peak=Math.max(peak,count);peakDraws=Math.max(peakDraws,draws);submissions+=count*3;projections++
      }
    }
    assert(previous>0&&partial>0&&trimmed>0)
    console.log(JSON.stringify({vehicle:slice.vehicle.id,projections,sourceSectionChecks:checks,sourceMisses:0,conservativeWidenings:extraWindows,peakBodyTriangles:peak,peakBodyDraws:peakDraws,totalIndices:submissions,translatedLapDraws:previous,partialTailDraws:partial,trimmedDraws:trimmed}))
  }
})
