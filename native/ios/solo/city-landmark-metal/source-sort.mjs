// Original Three r187 geometry and cached instance boundingSphere sort.
// Parked controls are synthetic simultaneous visibility of the four EXACT
// qualified parked cache centers, not a claim about a new gameplay route.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const [owner,out]=process.argv.slice(2),deps=process.env.HIGHWAY_NODE_MODULES
const hash=b=>createHash('sha256').update(b).digest('hex')
const frame=join(owner,'native/ios/city-lab/frame'),dir=join(frame,'helios-product-skyrail-relic-x42')
const data=await readFile(join(dir,'AssetPack.v1.json'));assert.equal(hash(data),'8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')
const asset=JSON.parse(data),raw=gunzipSync(await readFile(join(dir,'SourceInstances.v1.json.gz')))
assert.equal(hash(raw),'403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45')
const dr=gunzipSync(await readFile(join(frame,'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz')))
assert.equal(hash(dr),'9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7')
for(const [n,h] of [['three.module.js','104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341'],['three.core.js','613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578']])assert.equal(hash(await readFile(join(deps,'three/build',n))),h)
const T=await import(pathToFileURL(join(deps,'three/build/three.module.js'))), {WebGLRenderLists}=await import(pathToFileURL(join(deps,'three/src/renderers/webgl/WebGLRenderLists.js')))
assert.equal(T.REVISION,'187')
const arr=s=>new Float32Array(Uint8Array.from(Buffer.from(s,'base64')).buffer)
const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(arr(asset.rail.attributes.position.bytes),3))
const mat=new T.MeshBasicMaterial(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),lists=new WebGLRenderLists(),list=lists.get(scene,0)
const seed=[[-39.126857430931004,.6325723379850388,24.522816550754577],[-48.835347022391204,.7075723260641098,24.471042450849776],[-39.12938262221995,.5575723499059677,24.524687150978586],[-48.82656444466082,.6325723379850388,24.477481333803155]]
const inputs=JSON.parse(raw).rows,views=JSON.parse(dr).rows;assert.equal(inputs.length,1202)
let trace=null,rail=null,parked=null
const result=[],m=new T.Matrix4(),v=new T.Vector4()
const counts=new Map()
for(const [i,r] of inputs.entries()){
 const src=views[i];assert.equal(r.trace,src.trace);assert.equal(r.tick,src.tick)
 if(trace!==r.trace){
   trace=r.trace;rail=new T.InstancedMesh(geo,mat,72);parked=seed.map(()=>new T.InstancedMesh(geo,mat,1))
 }
 rail.count=r.rail.count
 const matrices=arr(r.rail.matrix)
 for(let j=0;j<rail.count;j++)rail.setMatrixAt(j,m.fromArray(matrices,j*16))
 if(rail.count&&rail.boundingSphere===null)rail.computeBoundingSphere()
 const clip=new T.Matrix4().fromArray(src.camera.glClip)
 const depths=seed.map(c=>v.set(...c,1).applyMatrix4(clip).z)
 let key=null,index=null,center=null,radius=null,order=[]
 if(rail.count){
   const b=rail.boundingSphere;center=b.center.toArray();radius=b.radius
   key=v.set(...center,1).applyMatrix4(clip).z
   list.init();list.push(rail,geo,mat,0,key,null,camera)
   for(let j=0;j<4;j++)list.push(parked[j],geo,mat,0,depths[j],null,camera)
   list.finish();list.sort();order=list.opaque.map(r=>r.object===rail?-1:parked.indexOf(r.object));index=order.indexOf(-1)
   counts.set(index,(counts.get(index)??0)+1)
 }
 result.push({trace:r.trace,tick:r.tick,x:r.x,z:r.z,time:r.time,trafficClock:r.trafficClock,reach:r.reach,planes:r.planes,clip:src.camera.glClip,material:src.material,rail:r.rail,relic:r.relic,center,radius,key,index,depths,order,originalOrder:src.population.ordered.map(r=>r[0])})
}
assert.equal(result.filter(x=>x.key!==null).length,727)
await writeFile(resolve(out),JSON.stringify(result)+'\n',{flag:'wx'})
console.log('ASHLEY_LANDMARK_THREE_SORT_PASS',JSON.stringify({views:result.length,visible:727,insertions:Object.fromEntries(counts)}))
