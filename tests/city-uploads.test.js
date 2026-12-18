import test from 'node:test'
import assert from 'node:assert/strict'
import {makeRidge} from '../src/city/ridge-view.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {climbs} from '../src/city/climbs.js'
import {passIndex} from '../src/touge-track.js'
import {tileBuffers} from '../src/city/tile-buffers.js'
import {BufferAttribute,BufferGeometry,Scene,InstancedBufferAttribute,MeshBasicMaterial} from 'three'
import {ChangedRows} from '../src/city/instance-rows.js'
import {surfaceTiles} from '../src/city/surface-tiles.js'

test('A pending instance range survives another update before Three consumes it',()=>{
  const field=new InstancedBufferAttribute(new Float32Array(20),1)
  const rows=new ChangedRows(field)
  rows.scalar(13,.3)
  rows.flush()
  rows.scalar(13,.3)
  rows.flush()
  assert.equal(field.version,1)
  rows.scalar(2,.92)
  rows.scalar(9,.91)
  rows.flush()
  assert.deepEqual(field.updateRanges,[{start:2,count:12}])
  field.clearUpdateRanges()
  rows.scalar(5,.4)
  rows.flush()
  assert.deepEqual(field.updateRanges,[{start:5,count:1}])
})

test('Stationary streets have no repeated matrix uploads and a seam crossing refreshes their positions',()=>{
  const scene=new Scene()
  const inner=new MeshBasicMaterial()
  const ground=surfaceTiles(scene,new MeshBasicMaterial(),{reach:{value:378},resolution:{value:{y:669}}},inner)
  const draw=x=>{
    ground({x,z:85},{intersectsBox:()=>true},{x,y:2,z:85})
    assert.ok(scene.children.some(m=>m.visible&&m.material===inner))
    assert.ok(scene.children.some(m=>m.visible&&m.material!==inner))
    return scene.children.map(mesh=>mesh.instanceMatrix.version)
  }
  const first=draw(1079)
  assert.ok(first.some(Boolean))
  assert.deepEqual(draw(1079),first)
  const second=draw(-1079)
  assert.notDeepEqual(second,first)
  for(const m of scene.children)for(let i=0;i<m.count;i++){
    const a=m.instanceMatrix.array
    assert.ok(Math.abs(a[16*i+12]+1079)<421)
    if(m.material===inner)assert.ok(Math.hypot(Math.abs(a[16*i+12]+1079)+30,Math.abs(a[16*i+14]-85)+30)<378*.79)
    assert.equal(a[16*i+5],1)
    assert.equal(a[16*i+15],1)
  }
  assert.deepEqual(draw(-1079),second)
})

test('A reused street slot preserves the new draw range and can restore from CPU data',()=>{
  let next=0,deleted=0
  const gl={createBuffer:()=>++next,deleteBuffer:()=>deleted++,bindBuffer(){},bufferData(){},bufferSubData(){}}
  const stream={reused:0,refills:0,spareBytes:0,liveBytes:0}
  const slots=tileBuffers(gl,stream)
  function tile(n){
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(n*12),3))
    geometry.setAttribute('tint',new BufferAttribute(new Uint8Array(n*16),4))
    geometry.setIndex(new BufferAttribute(new Uint16Array(n*6),1))
    geometry.setDrawRange(6,n*6-6)
    return {geometry,userData:{seen:1,warm:true}}
  }
  const a=tile(450),b=tile(416),source=b.geometry
  slots.enter(a)
  slots.leave(a)
  slots.enter(b)
  assert.equal(next,2)
  assert.equal(stream.refills,1)
  assert.equal(b.geometry.index,source.index)
  assert.deepEqual(b.geometry.drawRange,source.drawRange)
  assert.equal(b.geometry.attributes.position.count,416*4)
  const rest=Array.from({length:10},()=>tile(850))
  rest.forEach(slots.enter)
  rest.forEach(slots.leave)
  assert.ok(stream.spareBytes<=192*1024&&deleted>0)
  slots.restore([a,b,...rest])
  assert.equal(b.geometry,source)
  assert.equal(b.userData.seen,0)
  assert.equal(stream.liveBytes+stream.spareBytes,0)
  gl.createBuffer=()=>null
  b.userData.seen=1
  slots.enter(b)
  slots.leave(b)
  slots.restore([b])
  assert.equal(b.geometry,source)
  assert.ok(b.geometry.index)
  assert.equal(b.userData.seen,0)
})

test('Resuming a mountain stages one section at a time without selecting another course',()=>{
  const city=new Scene(),home=new Scene(),mat=new MeshBasicMaterial()
  const u={clock:{value:0},valleyRange:{value:300}}
  const scene=makeRidge(city,u,mat,mat)
  const before=passIndex,park=ridgePoint(climbs[4],1852)
  assert.ok(scene.resume(null,300))
  assert.equal(scene.resume(park,300),false)
  assert.equal(u.passStream.resident,1)
  assert.equal(passIndex,before)
  assert.ok(scene.menu(home))
  const preview=home.children[0]
  assert.ok(preview.children.every(o=>o.geometry.drawRange.count===0))
  const road=preview.children[0].geometry
  scene.finish()
  assert.ok(road.drawRange.count>0)
  assert.equal(home.children.length,0)
  assert.ok(!scene.menu(home))
  scene.resume(park,300)
  scene.release()
  assert.ok(!scene.menu(home))
  assert.equal(u.passStream.resident,0)
  assert.equal(passIndex,before)
})
