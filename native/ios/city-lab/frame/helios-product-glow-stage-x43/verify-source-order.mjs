// Independent original Three r187 transparent sort; the sealed X41 list
// is an expected result, not order input to the native transaction.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,realpath} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
const sha=b=>createHash('sha256').update(b).digest('hex')
const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??'node_modules')
const three=join(deps,'three')
for(const [f,d] of Object.entries({
 'build/three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341',
 'build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578',
 'src/renderers/WebGLRenderer.js':'d0cee0351c6dab0d57e6de2ca2560378c69605ce3a85e6fb0f3912639e3c4c11',
 'src/renderers/webgl/WebGLRenderLists.js':'3139dfcd01675333266c02d853a768913318f353e694de39545aa50747d2011a'
}))assert.equal(sha(await readFile(join(three,f))),d)
const T=await import(pathToFileURL(join(three,'build/three.module.js')))
const {WebGLRenderList}=await import(pathToFileURL(join(three,'src/renderers/webgl/WebGLRenderLists.js')))
assert.equal(T.REVISION,'187')
const read=async(f,d,gzip=false)=>{const a=await readFile(new URL(f,import.meta.url)),b=gzip?gunzipSync(a):a;assert.equal(sha(b),d);return b}
await read('../advanced-player-look-x33/CityX33TransparentOrder.swift','114c4898718c1b9560c816121fa1ef0fa2c698015b2cbf9b522cc751432a6a75')
const pack=await read('../helios-product-glow-x42/BuildingGlow.native.bin','e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764')
const x41=JSON.parse(await read('../helios-product-visual-admission-x41/SourceDynamic.v1.json.gz','9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7',true))
const x42=JSON.parse(await read('../helios-product-glow-x42/SourceGlowViews.v1.json.gz','59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93',true))
const n=3943,points=Array.from({length:n},(_,id)=>[0,4,8].map(j=>pack.readFloatLE(24+20*id+j)))
function sphere(ids){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ids.flatMap(i=>points[i]),3));g.computeBoundingSphere();return g.boundingSphere}
const full=sphere(points.map((_,i)=>i))
assert.deepEqual(full.center.toArray(),[2.1668701171875,73.0714168548584,-3.95416259765625])
assert.equal(full.radius,1497.0011768939432)
const names=['street.glow','building.glow','player.optics'],street=new T.Vector4(-0.01300048828125,30.118191719055176,0.00048828125,1),optic=new T.Vector4(0,0.9126139283180237,0.019661664962768555,1),b=new T.Vector4(...full.center.toArray(),1)
const list=WebGLRenderList(),mat=new T.ShaderMaterial({transparent:true}),objects=names.map(name=>{const o=new T.Object3D();o.name=name;return o})
function order(v,clip,ndc=false){list.init();v.forEach((v,i)=>{const z=v.clone().applyMatrix4(clip);list.push(objects[i],null,mat,0,ndc?z.z/z.w:z.z,null,{reversedDepth:false})});list.sort();return list.transparent.map(r=>r.object.name)}
let selectedMutant=0,ndcMutant=0,appendMutant=0,contiguousMutant=0,minGap=Infinity;const counts={}
for(const [i,row] of x41.rows.entries()){
 const v=x42.views[i],w=row.population.ordered.map(r=>r[0]).filter(n=>names.includes(n))
 assert.equal(row.trace,v.trace);assert.equal(row.tick,v.tick)
 const clip=new T.Matrix4().fromArray(row.camera.glClip),model=new T.Matrix4().fromArray(row.pose.matrices[1]),o=optic.clone().applyMatrix4(model)
 const a=order([street,b,o],clip);assert.deepEqual(a,w)
 const z=[street,b,o].map(q=>q.clone().applyMatrix4(clip).z).sort((a,b)=>b-a)
 minGap=Math.min(minGap,...z.slice(1).map((q,i)=>Math.abs(z[i]-q)/Math.max(1,Math.abs(z[i]),Math.abs(q))))
 const key=a.join('→');counts[key]=(counts[key]??0)+1
 const same=(x,y)=>x.join()===y.join()
 if(!same(order([street,new T.Vector4(...sphere(v.ids).center.toArray(),1),o],clip),w))selectedMutant++
 if(!same(order([street,b,o],clip,true),w))ndcMutant++
 if(!same([...w.filter(q=>q!=='building.glow'),'building.glow'],w))appendMutant++
 if(!same(w.indexOf('street.glow')<w.indexOf('player.optics')?names:[names[2],names[0],names[1]],w))contiguousMutant++
}
assert.deepEqual(counts,{'player.optics→street.glow→building.glow':647,'street.glow→player.optics→building.glow':11,'street.glow→building.glow→player.optics':544})
assert(minGap>.0042&&selectedMutant===706&&ndcMutant===648&&appendMutant===544&&contiguousMutant===11)
console.log('X43_THREE_ORIGINAL_SORT',JSON.stringify({views:x41.rows.length,center:full.center.toArray(),radius:full.radius,counts,minGap,selectedMutant,ndcMutant,appendMutant,contiguousMutant}))
