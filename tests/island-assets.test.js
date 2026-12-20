import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {BufferGeometry,Float32BufferAttribute,Group,Mesh} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../src/island-assets.js'

test('the shipped islands GLB resolves both real, shared geometries',async()=>{
  const raw=await readFile(new URL('../public/islands.glb',import.meta.url))
  const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'')
  const {palm,manta}=islandGeometry(gltf)
  assert.equal(palm,gltf.scene.getObjectByName('Palm').geometry)
  assert.equal(manta,gltf.scene.getObjectByName('Manta').geometry)
  gltf.scene.getObjectByName('Palm').name='Unexpected'
  assert.throws(()=>islandGeometry(gltf),/Invalid islands\.glb: Palm must be a vertex-colored mesh/)
})

test('a present node and valid position attribute are not enough without compatible vertex colors',()=>{
  const scene=new Group(),geometry=new BufferGeometry()
  const palm=new Mesh(geometry),manta=new Group()
  palm.name='Palm';manta.name='Manta';scene.add(palm,manta)
  geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array(9),3))
  assert.throws(()=>islandGeometry({scene}),/islands\.glb: Palm/)
  geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(6),3))
  assert.throws(()=>islandGeometry({scene}),/islands\.glb: Palm/)
  geometry.setAttribute('color',new Float32BufferAttribute(new Float32Array(12),4))
  assert.throws(()=>islandGeometry({scene}),/islands\.glb: Manta/)
})
