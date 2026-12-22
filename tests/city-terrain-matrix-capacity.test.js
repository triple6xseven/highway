import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Scene} from 'three'
import {half} from '../src/city/atlas.js'
import {surfaceTiles,terrainRegionSteps} from '../src/city/surface-tiles.js'

test('City terrain matrix buffers fit their tile classes without dropping wrapped tiles',()=>{
  const cells=terrainRegionSteps(false).next().value
  const scene=new Scene(),inner=new MeshBasicMaterial(),outer=new MeshBasicMaterial()
  const u={reach:{value:300},resolution:{value:{y:669}}}
  const draw=surfaceTiles(scene,outer,u,inner)
  const flat=cells.filter(tile=>tile.flat).length
  const simplified=cells.filter(tile=>!tile.flat&&!tile.curved).length
  const capacities=[flat,cells.length-flat,simplified,simplified]
  assert.deepEqual(scene.children.map(mesh=>mesh.instanceMatrix.count),[...capacities,...capacities])
  const matrixBytes=scene.children.reduce((sum,mesh)=>sum+mesh.instanceMatrix.array.byteLength,0)
  assert.ok(matrixBytes<cells.length*scene.children.length*16*Float32Array.BYTES_PER_ELEMENT)

  // Include the complete torus at a seam, then swing from an eye that
  // makes every tile opaque to one that makes every tile dissolve.
  const p={x:half-1,z:1-half}
  u.reach.value=4*half
  for(const [y,start] of [[0,0],[4*half,4]]){
    draw(p,{intersectsBox:()=>true},{...p,y})
    const coordinates=new Set()
    assert.equal(scene.children[start].count,flat)
    for(const [i,mesh] of scene.children.entries()){
      assert.equal(mesh.material,i<4?inner:outer)
      assert.ok(mesh.count<=mesh.instanceMatrix.count)
      if(start!==(i<4?0:4))assert.equal(mesh.count,0)
      const {array}=mesh.instanceMatrix
      for(let j=0;j<mesh.count;j++){
        const offset=j*16
        assert.equal(array[offset+5],1)
        assert.equal(array[offset+15],1)
        assert.ok(Number.isFinite(array[offset+12])&&Number.isFinite(array[offset+14]))
        coordinates.add(array[offset+12]+','+array[offset+14])
      }
    }
    assert.equal(scene.children.reduce((sum,mesh)=>sum+mesh.count,0),cells.length)
    assert.equal(coordinates.size,cells.length)
  }
})
