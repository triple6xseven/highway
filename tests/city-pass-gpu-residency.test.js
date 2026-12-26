import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Fog,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {makeRidge} from '../src/city/ridge-view.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {size} from '../src/city/atlas.js'

function fixture(route,mobile){
  const scene=new Scene(),material=new MeshBasicMaterial(),inner=new MeshBasicMaterial()
  const camera=new PerspectiveCamera(58.65,1194/552,.23,915)
  const u={rough:{value:null},clock:{value:40.238},valleyRange:{value:335},storm:{value:new Vector4()},
    reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:.9},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  scene.fog=new Fog(0);scene.matrixWorldAutoUpdate=false
  const draw=makeRidge(scene,u,material,inner,mobile)
  const valley=scene.children[0].children[0],g=climbs[route]
  for(let k=0;k<20;k++)assert.equal(draw.resume(ridgePoint(g,crest-k*120-60),0),false)
  const known=new WeakMap(),resident=new Set(),ends=new Set()
  let bytes=0,peak=0,releases=0,gateUploads=0,uploads=0
  function pose(station,reverse=false,seam=0){
    const p=ridgePoint(g,crest-station,.6)
    p.x+=seam*size
    if(!reverse)p.azimuth+=Math.PI
    p.mx=0;p.mz=0
    const sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
    camera.position.set(p.x-6.1*sn,p.altitude+2.32,p.z+6.1*cs)
    camera.lookAt(p.x+12*sn,p.altitude+.9,p.z-12*cs);camera.updateMatrixWorld()
    assert(draw({player:p,time:27,returnAt:-1},camera,{valley:335},false))
    const result=[]
    for(const chunk of valley.children)if(chunk.visible)for(const mesh of chunk.children)if(mesh.visible){
      const geo=mesh.geometry
      let info=known.get(geo)
      if(!info){
        let size=0
        const hash=createHash('sha256')
        for(const a of [...Object.values(geo.attributes),geo.index])if(a){
          const data=a.array;size+=data.byteLength
          hash.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
        }
        info={size,signature:hash.digest('hex')};known.set(geo,info)
        geo.addEventListener('dispose',()=>{if(resident.delete(geo)){bytes-=size;releases++}})
      }
      if(!resident.has(geo)){
        resident.add(geo);bytes+=info.size;uploads++
        if(ends.has(geo))gateUploads++
      }
      result.push([chunk.position.toArray(),mesh.type,mesh.material===inner,geo.drawRange.start,geo.drawRange.count,
        geo.attributes.position.count,info.signature])
    }
    peak=Math.max(peak,bytes)
    return result
  }
  return {pose,markEnds(){for(const g of resident)ends.add(g)},get bytes(){return bytes},get peak(){return peak},get releases(){return releases},
    get uploads(){return uploads},get gateUploads(){return gateUploads},get built(){return u.passStream.built},
    close(){draw.release();material.dispose();inner.dispose()}}
}

test('connected mobile pass retires far GPU copies without changing the route, gate, or seams',()=>{
  const evidence=[]
  for(const route of climbs.map(g=>g.index))for(const reverse of [false,true]){
    const mobile=fixture(route,true),desktop=fixture(route,false)
    const compare=(s,back=reverse,seam=0)=>assert.deepEqual(mobile.pose(s,back,seam),desktop.pose(s,back,seam))
    try{
      const first=reverse?2390:10,last=reverse?10:2390
      compare(first);mobile.markEnds()
      for(let n=0;n<=2380;n+=14){compare(reverse?first-n:first+n);if(n%140===0)compare(reverse?first-n:first+n,!reverse)}
      compare(last);mobile.markEnds()
      const a=mobile.bytes,b=desktop.bytes,retired=mobile.releases,peak=[desktop.peak,mobile.peak]
      assert.equal(desktop.releases,0)
      assert.equal(mobile.built,20);assert.equal(desktop.built,20)
      assert.ok(retired>0,'must actually release previously submitted buffers')
      assert.ok(a<b,'end resident geometry must be lower than desktop')
      // Gate revisits, turn around and re-enter a previously culled wrap.
      compare(first);compare(last);assert.equal(mobile.gateUploads,0)
      for(const s of [1120,1420,1360,820,1710,310,1120])compare(s,!reverse,1)
      assert.equal(mobile.built,20)
      evidence.push({route,reverse,retired,endBytes:[b,a],peakBytes:peak})
    }finally{mobile.close();desktop.close()}
  }
  console.log(JSON.stringify(evidence))
})
