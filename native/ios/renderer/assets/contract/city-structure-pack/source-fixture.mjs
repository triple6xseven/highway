// Exact, separately pinned *actual* City web source, not this native branch's
// older physics snapshot. No source patches, invented topology or GLB importer.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

export const SOURCE='9c9b6057e748332cb172de3b7a96a4158debb9c6'
export const SRC_TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
export const GAME_TREE='815ef06854eda7bf56ba400b804e19a02ec5a24c'
export const TILE_ID=170
export const ASSET_ID='city.structure.helios-pool-west'
export const PLACEMENT_ID='city.placement.helios-pool-west'
export const COLLISION='city.helios-pools.pool-west'
export const ARTIFACT_ID='city.helios-pool-west.native'
export const SHADER='city.facade.tile-tint-mode'
export const PRIMARY='src/city/district-art.js'
export const sha=data=>createHash('sha256').update(data).digest('hex')
export const sourceInputs=[PRIMARY,'src/city/helios-pools.js','src/city/blocks.js','src/city/blocks-view.js',
  'src/city/prop-geometry.js','src/city/atlas.js','src/city/grid.js','src/city/skyrail.js','src/city/monuments.js',
  'src/city/nightlife.js','src/city/ink.js','src/city/climbs.js','src/city/parking.js','package-lock.json']

export async function lockedSource(rootPath){
  assert(rootPath,'Supply a separate exact source checkout; do not use the older native source tree')
  const root=resolve(rootPath)
  const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:24*1024*1024})
  assert.equal(git('rev-parse','HEAD').toString().trim(),SOURCE)
  assert.equal(git('rev-parse','HEAD:src').toString().trim(),SRC_TREE)
  assert.equal(git('rev-parse','HEAD^{tree}').toString().trim(),GAME_TREE)
  assert.equal(git('status','--porcelain','--untracked-files=all','--','src','package-lock.json').toString(),'','Pinned source has local changes')
  const inputs=[]
  for(const path of sourceInputs){
    const bytes=await readFile(join(root,path));assert(bytes.equals(git('show',`${SOURCE}:${path}`)),`Changed source ${path}`)
    inputs.push({path,sha256:sha(bytes),bytes:bytes.length})
  }
  const load=path=>import(pathToFileURL(join(root,path)).href)
  assert.equal((await load('node_modules/three/build/three.module.js')).REVISION,'187')
  const [{chunks,chunkIndex},{heliosPools},{districtArt},{TileWriter,sidewalk},{stations},{streetscape},{gateTile},{parkingTile},{block,size}]=await Promise.all([
    load('src/city/blocks.js'),load('src/city/helios-pools.js'),load(PRIMARY),load('src/city/blocks-view.js'),
    load('src/city/skyrail.js'),load('src/city/monuments.js'),load('src/city/climbs.js'),load('src/city/parking.js'),load('src/city/atlas.js')])
  const tile=chunks[TILE_ID],pool=heliosPools[0]
  assert.equal(chunks.length,324);assert.equal(block,120);assert.equal(size,2160)
  assert.equal(chunkIndex(pool.x,pool.z),TILE_ID);assert.equal(tile.heliosPool,pool)
  assert.deepEqual([tile.x,tile.z,pool.x,pool.y,pool.z,pool.r],[-60,60,-52,0,76,12])
  assert.equal(gateTile(tile.x,tile.z),undefined,'Unexpected gate in actual prefix');assert(!parkingTile(tile))
  assert(!(tile.x===-420&&tile.z===660),'Unexpected canyon prefix')
  const postSerials=tile.solids.filter(v=>v.heliosPost).map(v=>v.serial)
  assert.deepEqual(postSerials,[1242,1243,1244,1245,1246])
  return {root,inputs,tile,pool,postSerials,block,size,TileWriter,sidewalk,stations,streetscape,districtArt}
}
