import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildBasslineMeters,basslineDisplays,makeBasslineMeters} from '../src/course-design/bassline-highway-scenery.js'
import {buildFarPass,farPassLimit} from '../src/touge-far.js'
import {mountainSampler,tougeCourse,tougeLength} from '../src/touge-track.js'

const route=16,sampler=mountainSampler(route),course=tougeCourse(1,route),half=course.halfWidth
const bytes=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
const eye=new T.Vector3(),lap=sampler.point(tougeLength,0,new T.Vector3()),transform=new T.Matrix4()

test('frequency panels fit outside and above the whole 24.8m driving deck',()=>{
  let bars=0
  for(const panel of basslineDisplays(half)){
    assert(panel.s>=0&&panel.s<tougeLength&&panel.bins+panel.first<=16)
    if(panel.kind==='gate')assert(panel.y>=8&&panel.bins===16)
    else assert(Math.abs(panel.x)-panel.w*.5>=half+3)
    bars+=panel.bins
  }
  const geo=buildBasslineMeters(sampler,half)
  // Two depth-tested quads per physical column, including the reverse view.
  assert.equal(geo.index.count,bars*2*6)
  assert(geo.index.count/3<=2700)
  assert(bytes(geo)<=256*1024)
  assert(Object.values(geo.attributes).every(a=>a.array.every(Number.isFinite)))
  const {meter,stationAnchor}=geo.attributes,counts=new Uint16Array(16)
  for(let i=0;i<meter.count;i+=4){
    const bin=meter.getX(i)
    for(let n=0;n<4;n++){
      assert.equal(meter.getX(i+n),bin)
      assert.equal(meter.getY(i+n),n<2?0:1)
      for(const getter of ['getX','getY','getZ'])assert.equal(stationAnchor[getter](i+n),stationAnchor[getter](i))
    }
    counts[bin]++
  }
  assert.equal(new Set(counts).size,1)
  geo.dispose()
})

test('one actual spectrum architecture mesh borrows real bins and retires on route exit',()=>{
  const parent=new T.Group(),u={valleyRange:{value:330},musicBands:{value:new Float32Array(16)},musicPulse:{value:0}}
  const layer=makeBasslineMeters(parent,u)
  const step=()=>layer.update(sampler,half,transform,eye,lap)
  step()
  assert.equal(parent.children.length,1)
  const mesh=parent.children[0],{geometry,material}=mesh
  const indices=geometry.index.array,attributes=Object.values(geometry.attributes),versions=attributes.map(a=>a.version)
  assert.equal(material.uniforms.musicBands,u.musicBands)
  assert.equal(material.uniforms.musicPulse,u.musicPulse)
  assert(material.depthTest&&material.depthWrite&&!material.transparent)
  for(let t=0;t<120;t++){
    u.musicBands.value[t%16]=t%2;u.musicPulse.value=t%2
    eye.x+=2;step()
  }
  assert.deepEqual(parent.children,[mesh]);assert.equal(geometry.index.array,indices)
  assert.deepEqual(attributes.map(a=>a.version),versions)
  let retired=0,materials=0
  geometry.addEventListener('dispose',()=>retired++)
  material.addEventListener('dispose',()=>materials++)
  layer.parkGPU();assert.equal(retired,1);assert.equal(mesh.geometry,geometry)
  layer.lost();assert.equal(retired,2);assert.equal(materials,1)
  layer.release();assert.equal(retired,3);assert.equal(materials,2);assert.equal(parent.children.length,0)
  layer.release();assert.equal(retired,3)
  step();assert.notEqual(parent.children[0],mesh);layer.release()
})

test('long-range Bassline skyline occupies a single bounded indexed batch',()=>{
  const geo=buildFarPass(16,sampler)
  assert(geo.index.count/3<=farPassLimit&&geo.index.count/3>500)
  assert(bytes(geo)<=48*1024)
  assert(Object.values(geo.attributes).every(a=>a.array.every(Number.isFinite)))
  geo.dispose()
})

test('distant skyline never intersects the road envelope in three adjacent laps',()=>{
  const geometry=buildFarPass(16,sampler),pos=geometry.attributes.position,i=geometry.index.array,p=new T.Vector3()
  let min=Infinity
  function segment(x,z,a,b,c,d){
    const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    return Math.hypot(a+t*dx-x,b+t*dz-z)
  }
  for(let s=0;s<tougeLength;s+=5){
    sampler.point(s,0,p)
    for(let n=-1;n<=1;n++){
      const x=p.x-lap.x*n,z=p.z-lap.z*n
      const cross=(a,b,c,d)=>(c-a)*(z-b)-(d-b)*(x-a)
      for(let j=0;j<i.length;j+=3){
        const a=pos.getX(i[j]),b=pos.getZ(i[j]),c=pos.getX(i[j+1]),d=pos.getZ(i[j+1]),e=pos.getX(i[j+2]),f=pos.getZ(i[j+2])
        const u=cross(a,b,c,d),v=cross(c,d,e,f),w=cross(e,f,a,b)
        const area=(c-a)*(f-b)-(d-b)*(e-a),inside=Math.abs(area)>1e-8&&((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))
        min=Math.min(min,inside?0:Math.min(segment(x,z,a,b,c,d),segment(x,z,c,d,e,f),segment(x,z,e,f,a,b)))
      }
    }
  }
  assert(min>80,`Distant skyline intersects the road: ${min} m`)
  geometry.dispose()
})
