import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,InstancedBufferAttribute,MeshBasicMaterial} from 'three'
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
