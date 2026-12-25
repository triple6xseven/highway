import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {buildFarPass,farPassLimit,makeFarPass} from '../src/touge-far.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'

test('Cathedral keeps detailed far architecture in one bounded indexed batch',()=>{
  const sampler=mountainSampler(15),g=buildFarPass(15,sampler)
  const {index,attributes:{position,color,farAnchor}}=g
  assert(index.count/3<=farPassLimit&&index.count/3>708)
  assert.equal(position.count,color.count);assert.equal(position.count,farAnchor.count)
  assert(Object.values(g.attributes).every(a=>a.array.every(Number.isFinite)))
  // Authored far silhouettes are outside the road and do not require the
  // classic near exclusion. Prove a conservative clearance at each 5 m
  // station, including the two adjacent translated laps and every triangle.
  const lap=sampler.point(tougeLength,0,new Vector3()),p=new Vector3()
  const i=index.array
  let min=Infinity
  function segment(x,z,a,b,c,d){
    const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    return Math.hypot(a+t*dx-x,b+t*dz-z)
  }
  for(let s=0;s<tougeLength;s+=5){
    sampler.point(s,0,p)
    for(let n=-1;n<=1;n++){
      const x=p.x-n*lap.x,z=p.z-n*lap.z
      const cross=(a,b,c,d)=>(c-a)*(z-b)-(d-b)*(x-a)
      for(let j=0;j<i.length;j+=3){
        const a=position.getX(i[j]),b=position.getZ(i[j]),c=position.getX(i[j+1]),d=position.getZ(i[j+1]),e=position.getX(i[j+2]),f=position.getZ(i[j+2])
        const u=cross(a,b,c,d),v=cross(c,d,e,f),w=cross(e,f,a,b)
        // Degenerate projections are vertical wall segments.
        const area=(c-a)*(f-b)-(d-b)*(e-a)
        const inside=Math.abs(area)>1e-8&&((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))
        min=Math.min(min,inside?0:Math.min(segment(x,z,a,b,c,d),segment(x,z,c,d,e,f),segment(x,z,e,f,a,b)))
      }
    }
  }
  assert(min>80,`Far silhouettes approach drivable route: ${min} m`)
  g.dispose()
})

test('Cathedral soft haze owns one transparent pass, leaving other shader and retirement contracts alone',()=>{
  const parent=new Group(),view=makeFarPass(parent),eye=new Vector3(),transform=new Matrix4()
  const step=i=>view.update(i,mountainSampler(i),transform,eye,mountainSampler(i).point(tougeLength,0,new Vector3()))
  const fragment=material=>{
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <color_fragment>'}
    material.onBeforeCompile(shader)
    return shader.fragmentShader
  }
  step(11)
  const old=parent.children[0].material,classic=fragment(old)
  assert.equal(old.transparent,false);assert.match(classic,/gl_FragCoord/)
  let retired=0;old.addEventListener('dispose',()=>retired++)
  step(15)
  assert.equal(retired,1);assert.equal(parent.children.length,1)
  const mesh=parent.children[0],mat=mesh.material
  assert.equal(mat.transparent,true);assert.equal(mat.forceSinglePass,true)
  assert.equal(mat.depthTest,true);assert(mesh.renderOrder<0)
  assert.doesNotMatch(fragment(mat),/gl_FragCoord|rings/)
  assert.match(fragment(mat),/diffuseColor\.a\*=1\.-smoothstep\(392\.,farReach,d\)/)
  mat.addEventListener('dispose',()=>retired++)
  step(15);assert.equal(parent.children[0],mesh);assert.equal(retired,1)
  step(13);assert.equal(retired,2);assert.equal(parent.children[0].material,old)
  assert.equal(fragment(parent.children[0].material),classic)
  view.release();assert.equal(retired,3)
})
