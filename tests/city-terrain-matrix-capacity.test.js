import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Scene} from 'three'
import {half} from '../src/city/atlas.js'
import {surfaceTiles,terrainRegionSteps} from '../src/city/surface-tiles.js'

test('City terrain translation buffers fit their tile classes without dropping wrapped tiles',()=>{
  const cells=terrainRegionSteps(false).next().value
  const scene=new Scene(),inner=new MeshBasicMaterial(),outer=new MeshBasicMaterial()
  const u={reach:{value:300},resolution:{value:{y:669}}}
  const draw=surfaceTiles(scene,outer,u,inner)
  const flat=cells.filter(tile=>tile.flat).length
  const simplified=cells.filter(tile=>!tile.flat&&!tile.curved).length
  const capacities=[flat,cells.length-flat,simplified,simplified]
  assert.deepEqual(scene.children.map(mesh=>mesh.geometry.attributes.tileOrigin.count),[...capacities,...capacities])
  const offsetBytes=scene.children.reduce((sum,mesh)=>sum+mesh.geometry.attributes.tileOrigin.array.byteLength,0)
  assert.equal(offsetBytes,capacities.reduce((a,b)=>a+b,0)*2*2*Float32Array.BYTES_PER_ELEMENT)
  for(const mesh of scene.children){
    assert.equal(mesh.geometry.attributes.tileOrigin.itemSize,2)
    assert.equal(mesh.geometry.isInstancedBufferGeometry,true)
  }

  // Include the complete torus at a seam, then swing from an eye that
  // makes every tile opaque to one that makes every tile dissolve.
  const p={x:half-1,z:1-half}
  u.reach.value=4*half
  for(const [y,start] of [[0,0],[4*half,4]]){
    draw(p,{intersectsBox:()=>true},{...p,y})
    const coordinates=new Set()
    assert.equal(scene.children[start].geometry.instanceCount,flat)
    for(const [i,mesh] of scene.children.entries()){
      assert.equal(mesh.material,i<4?inner:outer)
      assert.ok(mesh.geometry.instanceCount<=mesh.geometry.attributes.tileOrigin.count)
      if(start!==(i<4?0:4))assert.equal(mesh.geometry.instanceCount,0)
      const {array}=mesh.geometry.attributes.tileOrigin
      for(let j=0;j<mesh.geometry.instanceCount;j++){
        const offset=j*2
        assert.ok(Number.isFinite(array[offset])&&Number.isFinite(array[offset+1]))
        coordinates.add(array[offset]+','+array[offset+1])
      }
    }
    assert.equal(scene.children.reduce((sum,mesh)=>sum+mesh.geometry.instanceCount,0),cells.length)
    assert.equal(coordinates.size,cells.length)
  }
})
