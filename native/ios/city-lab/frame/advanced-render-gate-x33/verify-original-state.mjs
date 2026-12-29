// Independent source-raster state and actual Three sort contract. Exact
// source tree and exact locked Three files; synthetic sort probes, not a
// claim that this script rendered the real original City meshes or GPU.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,realpath} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(process.argv.length,3,'usage: exact locked Three package root')
const three=await realpath(resolve(process.argv[2]))
assert.equal(JSON.parse(await readFile(join(three,'package.json'),'utf8')).version,'0.187.0')
const lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three']
assert.equal(lock.version,'0.187.0')
assert.equal(lock.integrity,'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==')
const sealed={
 'build/three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341',
 'build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578',
 'src/renderers/webgl/WebGLState.js':'3f03085454dc7f6cb4a9d5120b2c8f4e895153f0b37c0e1d5e443030b65d64df',
 'src/renderers/webgl/WebGLRenderLists.js':'3139dfcd01675333266c02d853a768913318f353e694de39545aa50747d2011a',
 'src/renderers/WebGLRenderer.js':'d0cee0351c6dab0d57e6de2ca2560378c69605ce3a85e6fb0f3912639e3c4c11',
 'src/materials/Material.js':'4c1058c0bfbf1d43add69638b8249cb5b54812c027a9b84267a57da879b3ce14'
}
const sha=b=>createHash('sha256').update(b).digest('hex')
for(const [path,digest] of Object.entries(sealed))assert.equal(sha(await readFile(join(three,path))),digest,path)
const T=await import(pathToFileURL(join(three,'build/three.module.js')).href)
const {WebGLRenderList}=await import(pathToFileURL(join(three,'src/renderers/webgl/WebGLRenderLists.js')).href)
assert.equal(T.REVISION,'187')
const read=name=>git('show',pin+':'+name)
const car=read('src/cars.js'),glass=read('src/zxc-glass.js'),street=read('src/city/street-view.js'),
 traffic=read('src/city/traffic-view.js'),terrain=read('src/city/surface-tiles.js'),paving=read('src/city/paving.js'),
 sky=read('src/city/air.js'),glow=read('src/city/nightlife.js'),city=read('src/city/view.js')
assert(car.includes('mesh.renderOrder=-2')&&car.includes('tyres.renderOrder=-1')&&car.includes('side: THREE.DoubleSide'))
assert(glass.includes('transparent:true,depthWrite:false,vertexColors:true,fog:true')&&
       glass.includes('blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor'))
assert(street.includes('fragmentShader:fragment,side:T.DoubleSide')&&traffic.includes('side:T.DoubleSide'))
assert(terrain.includes('mesh.renderOrder=i<4?1:2')&&paving.includes('new T.ShaderMaterial({uniforms:u,defines,vertexShader:vertex,fragmentShader:fragment})'))
assert(sky.includes('side:T.BackSide,depthWrite:false')&&sky.includes('gl_Position.z=gl_Position.w')&&sky.includes('sky.renderOrder=90'))
assert(glow.includes('transparent:true,blending:T.AdditiveBlending,depthWrite:false'))
assert(city.indexOf('const props=yield* makeStreetProps(')>=0&&city.indexOf('const traffic=makeCityTraffic(')>city.indexOf('const props=yield* makeStreetProps('))
const renderer=await readFile(join(three,'src/renderers/WebGLRenderer.js'),'utf8')
assert(renderer.includes('_vector4.copy( object.boundingSphere.center )')&&renderer.includes('_vector4.copy( geometry.boundingSphere.center )'))
assert(renderer.includes('.applyMatrix4( object.matrixWorld )')&&renderer.includes('.applyMatrix4( _projScreenMatrix )'))
const state=await readFile(join(three,'src/renderers/webgl/WebGLState.js'),'utf8')
assert(state.includes('gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE )'))
assert(state.includes('blendSrcAlpha = blendSrcAlpha || blendSrc;')&&state.includes('blendDstAlpha = blendDstAlpha || blendDst;'))
// The original material constructors do not override these depth defaults.
const opaque=new T.ShaderMaterial()
assert.equal(opaque.depthFunc,T.LessEqualDepth);assert(opaque.depthTest&&opaque.depthWrite)
const streetMat=new T.ShaderMaterial({side:T.DoubleSide}),trafficMat=new T.ShaderMaterial({side:T.DoubleSide})
const playerMat=new T.ShaderMaterial({side:T.DoubleSide})
const terrainMat=new T.ShaderMaterial()
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false})
const glowMat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false})
const opticsMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
assert.equal(opticsMat.side,T.FrontSide);assert.equal(opticsMat.premultipliedAlpha,false)
assert.equal(glowMat.premultipliedAlpha,false)
for(const m of [streetMat,trafficMat,playerMat,terrainMat,skyMat,glowMat,opticsMat])assert(m.depthTest&&m.depthFunc===T.LessEqualDepth)
const camera=new T.PerspectiveCamera(53,896/414,.23,915)
camera.position.set(0,2.32,133.14);camera.lookAt(0,.91,122);camera.updateMatrixWorld(true)
const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
const sample=new T.BoxGeometry(2,2,2)
const objects=[]
function add(name,order,material,kind='mesh'){
   const o=kind==='points'?new T.Points(sample,material):kind==='instanced'?new T.InstancedMesh(sample,material,1):new T.Mesh(sample,material)
   o.name=name;o.renderOrder=order;objects.push(o);return o
}
const s=add('streetOpaque',0,streetMat,'instanced'),t=add('movingTraffic',0,trafficMat,'instanced')
const p=add('playerBody',-2,playerMat),w=add('playerWheels',-1,playerMat,'instanced')
const inner=add('terrainInner',1,terrainMat),outer=add('terrainOuter',2,terrainMat),k=add('sky',90,skyMat)
const g=add('streetGlow',0,glowMat,'points'),o=add('playerOptics',0,opticsMat)
const list=WebGLRenderList()
function order(items){
   list.init()
   for(const [object,z] of items)list.push(object,object.geometry,object.material,0,z,null,camera)
   list.sort()
   return {opaque:list.opaque.map(x=>x.object.name),transparent:list.transparent.map(x=>x.object.name)}
}
const expected=['playerBody','playerWheels','streetOpaque','movingTraffic','terrainInner','terrainOuter','sky']
const scrambled=[[k,20],[t,10],[outer,-20],[w,0],[s,90],[inner,100],[p,40]]
assert.deepEqual(order(scrambled).opaque,expected)
assert.deepEqual(order([[o,8],[g,100],...scrambled]).transparent,['streetGlow','playerOptics'])
assert.deepEqual(order([[g,8],[o,100],...scrambled]).transparent,['playerOptics','streetGlow'])
assert.deepEqual(order([[o,5],[g,5],...scrambled]).transparent,g.id<o.id?['streetGlow','playerOptics']:['playerOptics','streetGlow'])
// Actual Three sorting of projected *homogeneous clip z*, not distance or
// a screen-space approximation. Independent probe poses test both branches
// of the exact comparator and id ties. These are test geometry, not a new
// source mesh or claims about source visible object membership.
let seed=0x75b10221
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
function project(object){
   object.updateMatrixWorld(true)
   if(object.geometry.boundingSphere===null)object.geometry.computeBoundingSphere()
   return new T.Vector4().copy(object.geometry.boundingSphere.center).applyMatrix4(object.matrixWorld).applyMatrix4(clip).z
}
let glowFirst=0,opticFirst=0
for(let i=0;i<2048;i++){
   for(const object of [g,o]){object.position.set((random()-.5)*140,random()*2,130-random()*220)}
   if(i%17===0)o.position.copy(g.position)
   const gz=project(g),oz=project(o),want=gz>oz||(gz===oz&&g.id<o.id)
   const actual=order(i%2===0?[[g,gz],[o,oz]]:[[o,oz],[g,gz]]).transparent
   assert.equal(actual[0],want?'streetGlow':'playerOptics')
   if(want)glowFirst++;else opticFirst++
}
assert(glowFirst>0&&opticFirst>0)
// Tangible counterexample to Euclidean-distance sorting: the sideways
// object is farther from the eye but its projected clip z is nearer.
g.position.set(100,2.32,123.14);o.position.set(0,2.32,103.14)
const gd=g.position.distanceTo(camera.position),od=o.position.distanceTo(camera.position),gz=project(g),oz=project(o)
assert(gd>od&&gz<oz)
assert.deepEqual(order([[g,gz],[o,oz]]).transparent,['playerOptics','streetGlow'])
console.log('X33_ORIGINAL_STATE_SORT_PASS',JSON.stringify({pin,tree,three:'0.187.0',opaque:expected,probes:2048,glowFirst,opticFirst,
 sourceContracts:'LEQUAL; player/street/moving double sided; terrain front; sky back depth 1/no write; optics premultiplied custom factors; glow additive nonpremultiplied',noGPU:true}))
