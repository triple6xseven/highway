import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import * as T from './original/node_modules/three/build/three.module.js'
import {makeCar} from './original/src/cars.js'
let hero=makeCar(0xc2cbd8,'hero',31,{},true),spring=hero.children[0],mesh=spring.children[0],rims=hero.userData.wheels,tyre=hero.children[2]
assert(T.REVISION==='187'&&hero.userData.kit===0&&hero.userData.tallWing===false&&tyre.isInstancedMesh)
hero.updateMatrixWorld(true)
// Independently authenticate the actual rendered donor stock assets and
// compare every baked source triangle corner (not only the support hull).
const sha=b=>createHash('sha256').update(b).digest('hex')
const baseBytes=fs.readFileSync('ZxcMobile.json'),sideBytes=fs.readFileSync('ZxcMobile.materials.json')
assert.equal(sha(baseBytes),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
assert.equal(sha(sideBytes),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
const base=JSON.parse(baseBytes),side=JSON.parse(sideBytes),parts=side.opaque.parts
assert.deepEqual(parts.map(({firstVertex,vertexCount,firstIndex,indexCount})=>[firstVertex,vertexCount,firstIndex,indexCount]),[[0,19024,0,45948],[19024,1115,45948,2712],[20139,1115,48660,2712],[21254,1115,51372,2712],[22369,1115,54084,2712]])
let neutralCorners=0,neutralMax=0
function neutral(src,baked){let e=src.distanceTo(new T.Vector3(...baked.slice(0,3)));neutralMax=Math.max(neutralMax,e);assert(e<2e-6);neutralCorners++}
function corners(geo,mat,part,reverse=false){
 let cursor=part.firstIndex,attr=geo.attributes.position,finish=geo.attributes.finish
 for(let k=0;k<geo.index.count;k+=3){
  const ids=[0,1,2].map(n=>geo.index.getX(k+n))
  if(ids.every(i=>finish.getW(i)===4))continue
  const pts=ids.map(i=>new T.Vector3().fromBufferAttribute(attr,i))
  if(pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).lengthSq()===0)continue
  for(const n of reverse?[0,2,1]:[0,1,2])neutral(pts[n].applyMatrix4(mat),base.vertices[base.indices[cursor++]])
 }
 assert.equal(cursor,part.firstIndex+part.indexCount)
}
corners(mesh.geometry,mesh.matrixWorld,parts[0])
for(let i=0;i<4;i++)corners(tyre.geometry,rims[i].matrix,parts[i+1],i%2===0)
const glass=mesh.children.find(o=>o.geometry?.attributes.glazing);assert(glass)
const optic=glass.geometry;let opt=0
for(const kind of [1,2])for(let n=0;n<optic.index.count;n+=3){
 const tri=[0,1,2].map(j=>optic.index.getX(n+j));if(optic.attributes.glazing.getX(tri[0])!==kind)continue
 for(const i of tri)neutral(new T.Vector3().fromBufferAttribute(optic.attributes.position,i).applyMatrix4(glass.matrixWorld),side.optical.attributes[side.optical.indices[opt++]])
}
assert.equal(opt,side.optical.indices.length)
console.log('CITY_POOL_STOCK_DONOR_GEOMETRY_PASS triangleCorners='+neutralCorners+' maxError='+neutralMax)
const body=Array.from(mesh.geometry.getAttribute('position').array),w=tyre.geometry.getAttribute('position').array,scale=rims.map(o=>[o.scale.x,o.position.x,o.position.y,o.position.z])
const radii=new Map()
for(let i=0;i<w.length;i+=3){const x=w[i],r2=w[i+1]*w[i+1]+w[i+2]*w[i+2];if(r2>(radii.get(x)??-1))radii.set(x,r2)}
const h=[]
for(const x of Array.from(radii.keys()).sort((a,b)=>a-b)){
const r=Math.sqrt(radii.get(x))
while(h.length>=4){const n=h.length,ax=h[n-4],ay=h[n-3],bx=h[n-2],by=h[n-1];if((bx-ax)*(r-by)<(by-ay)*(x-bx))break;h.length-=2}
h.push(x,r)}
const digest=x=>createHash('sha256').update(Buffer.from(x.buffer,x.byteOffset,x.byteLength)).digest('hex')
fs.writeFileSync('support-original.json',JSON.stringify({body,outline:h,scale,bodySHA:digest(mesh.geometry.getAttribute('position').array),wheelSHA:digest(w),bodyCount:body.length/3,wheelCount:w.length/3,meshY:mesh.position.y}))
console.log('stock',body.length/3,'wheel',w.length/3,'outline',h.length/2,scale,'sha',digest(mesh.geometry.getAttribute('position').array),digest(w))
