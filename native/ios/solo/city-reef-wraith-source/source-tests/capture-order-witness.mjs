import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,dir,actual]=process.argv.slice(2)
const load=p=>import(pathToFileURL(path.resolve(root,p)))
const [T,air]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/air.js')])
assert.equal(T.REVISION,'187')
const frames=JSON.parse(fs.readFileSync(actual))
function setup(){
 const scene=new T.Scene(),u={}
 for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),resolution:new T.Vector2(986,455),aspect:986/455}))u[key]={value}
 const camera=new T.PerspectiveCamera(),sky=air.makeAtmosphere(scene,u)
 const group=scene.children.find(o=>o.isGroup&&o.children.some(m=>m.isInstancedMesh&&m.material.uniforms.farLimit))
 const near=group.children.find(m=>m.isInstancedMesh&&m.renderOrder===-4&&m.material.uniforms.farLimit)
 const far=group.children.find(m=>m.isInstancedMesh&&m.renderOrder===-5&&m.material.uniforms.farLimit)
 const dust=group.children.find(m=>m.isPoints&&m.renderOrder===-2&&m.material.uniforms.farLimit)
 assert(near&&far&&dust&&group.children.indexOf(near)<group.children.indexOf(far)&&group.children.indexOf(far)<group.children.indexOf(dust))
 return {u,camera,sky,group,near,far,dust}
}
const look=[
 ['north-spine',[5463,5488,5574,5691,10000,12582]],
 ['west-bridge',[12626,12654,12701,12745,12869,14767]]
]
const output=[]
for(const [route,ticks]of look){
 const b=fs.readFileSync(path.join(dir,route+'.wraith.bin'));let o=0;const offsets=[]
 while(o<b.length){offsets.push(o);o+=64+(b.readUInt32LE(o+48)+b.readUInt32LE(o+52))*64}
 const w=setup(),cache=new Map
 for(const tick of ticks){
  const f=frames.find(r=>r.route===route&&r.tick===tick);assert(f)
  const p=offsets[tick],time=b.readDoubleLE(p),tide=b.readDoubleLE(p+8)
  w.u.clock.value=time;w.u.tideTime.value=tide;w.camera.position.fromArray(f.eye)
  w.sky({x:f.x,z:f.z,airY:0,nitro:0},w.camera,true);w.group.updateMatrixWorld(true)
  assert(w.group.visible)
  const clip=new T.Matrix4().fromArray(f.clip.flat())
  const rows=[]
  for(const [name,m]of [['far',w.far],['near',w.near],['dust',w.dust]]){
   if(!m.visible)continue
   if(m.geometry.boundingSphere===null)m.geometry.computeBoundingSphere()
   let sphere,newly=false
   // Exact existing Three r187 renderer projectObject caching policy; no
   // renderer invocation in this fixture, explicit original method calls.
   if(m.boundingSphere!==undefined){
    if(m.boundingSphere===null){m.computeBoundingSphere();newly=true;cache.set(name,m.boundingSphere)}
    sphere=m.boundingSphere;assert.equal(sphere,cache.get(name))
   }else{sphere=m.geometry.boundingSphere}
   const world=sphere.center.clone().applyMatrix4(m.matrixWorld)
   const z=new T.Vector4(world.x,world.y,world.z,1).applyMatrix4(clip).z
   rows.push({name,sourceChildOrder:w.group.children.indexOf(m),renderOrder:m.renderOrder,active:m.count??m.geometry.drawRange.count,newly,geometryCenter:m.geometry.boundingSphere.center.toArray(),geometryRadius:m.geometry.boundingSphere.radius,localCenter:sphere.center.toArray(),radius:sphere.radius,clipZ:z})
  }
  output.push({route,tick,origin:w.group.position.toArray(),rows})
 }
}
const data=Buffer.from(JSON.stringify(output,null,2)+'\n')
fs.writeFileSync(path.join(dir,'source-order-witness.json'),data)
console.log('ORIGINAL_THREE_SOURCE_FIRST_VISIBLE_SPHERE_CACHE',output.length,createHash('sha256').update(data).digest('hex'))
