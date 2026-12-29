// Canonical original City sky sphere/shader/rough source. No app, audio,
// network or rendering of copyrighted material. Source JS/JSON only.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=d=>createHash('sha256').update(d).digest('hex'),git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert(process.argv.length===3&&process.argv[2]);assert.equal(process.platform,'linux');assert.equal(process.arch,'x64')
assert.equal(process.version,'v24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66');assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'x33-sky-source-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'source.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'source.tar'),'-C',work])
 const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,air,asphalt,ocean]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/asphalt.js','src/city/ocean.js'].map(load))
 assert.equal(T.REVISION,'187');assert.equal(JSON.parse(await readFile(join(deps,'three/package.json'))).version,'0.187.0')
 const finish=g=>{let s;do{s=g.next()}while(!s.done);return s.value}
 const rough=asphalt.asphalt(),tide=finish(ocean.tideField()),scene=new T.Scene(),u={}
 for(const [k,v] of Object.entries({clock:0,tideTime:0,tideMap:tide,rough,abyss:0,magic:0,submerged:0,
   storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),groundTint:new T.Vector3(),horizonColor:new T.Vector3()}))u[k]={value:v}
 const update=air.makeAtmosphere(scene,u),sky=scene.children[0]
 assert(sky.isMesh);assert.equal(sky.geometry.type,'SphereGeometry');assert.equal(sky.geometry.parameters.radius,875)
 assert.equal(sky.geometry.parameters.widthSegments,32);assert.equal(sky.geometry.parameters.heightSegments,14)
 assert.equal(sky.renderOrder,90);assert.equal(sky.material.side,T.BackSide);assert.equal(sky.material.depthWrite,false)
 assert.equal(sky.material.depthTest,true);assert.equal(sky.material.transparent,false);assert.equal(sky.frustumCulled,false)
 assert.equal(sky.material.uniforms.pcAerialFx.value,0)
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 const vertices=bytes(sky.geometry.attributes.position.array),indices=bytes(sky.geometry.index.array)
 assert.equal(sky.geometry.attributes.position.itemSize,3);assert.equal(sky.geometry.attributes.position.count,495);assert(sky.geometry.index.array instanceof Uint16Array);assert.equal(sky.geometry.index.count,2496)
 const vs=sky.material.vertexShader,fs=sky.material.fragmentShader
 assert(vs.includes('gl_Position.z=gl_Position.w;'));assert(fs.includes('sRGBTransferEOTF'))
 const roughBytes=bytes(rough.image.data),tideBytes=bytes(tide.image.data)
 assert.equal(sha(roughBytes),'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
 assert.equal(sha(tideBytes),'50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06')
 for(const t of [rough,tide]){
    assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.wrapT,T.RepeatWrapping);assert.equal(t.magFilter,T.LinearFilter);assert.equal(t.minFilter,T.LinearMipmapLinearFilter);assert(t.generateMipmaps)
 }
 const out=resolve(process.argv[2]);await mkdir(out)
 const arrays={'SkyPositions.bin':vertices,'SkyIndices.bin':indices,'SkyVertex.glsl':Buffer.from(vs),'SkyFragment.glsl':Buffer.from(fs)}
 for(const [f,d] of Object.entries(arrays))await writeFile(join(out,f),d,{flag:'wx'})
 // Original atmosphere palettes and camera for numeric/WebGL witnesses.
 // Different real Helios points include actual dry and tinted sky, and
 // controlled source look directions produce a striped sun, orbit, stars.
 const states=[]
 const points=[[0,127],[-119,239],[119,0],[-100,60],[60,180]]
 for(const [i,[x,z]] of points.entries()){
   const c=new T.PerspectiveCamera(i%2?64:53, i%2?414/896:896/414,.23,915)
   const eye=new T.Vector3(x-0.7,2.32+i%2*.46,z+6.14)
   if(i===4)eye.y=29 // controlled high-eye branch, not physical gameplay
   c.position.copy(eye);c.lookAt(x+(i%2?15:-1.71),eye.y+(i%3===0?1.9:-1.5),z-10);c.updateMatrixWorld(true)
   u.clock.value=i*1.17;u.tideTime.value=i*.37
   update({x,z,nitro:0,airY:0},c,true);sky.updateMatrixWorld(true)
   const modelView=new T.Matrix4().multiplyMatrices(c.matrixWorldInverse,sky.matrixWorld)
   assert.equal(u.abyss.value,0)
   assert(u.submerged.value<=.122)
   assert.deepEqual(u.storm.value.toArray(),[0,0,0,0]);assert.deepEqual(u.squall.value.toArray(),[0,0,0,0])
   const v4=v=>[...v.toArray(),0].slice(0,4)
   states.push({label:'helios-'+i,x,z,width:i%2?414:896,height:i%2?896:414,fov:c.fov,eye:c.position.toArray(),view:c.matrixWorldInverse.elements,
      projection:c.projectionMatrix.elements,glClip:new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements,modelView:modelView.elements,uniform:[v4(c.position),v4(u.zenith.value),v4(u.haze.value),v4(u.accent.value),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.twilight.value,u.magic.value,u.pcAerialFx.value,0],[0,0,0,0],[0,0,0,0]].map(r=>r.map(Math.fround))})
 }
 // Generated texture representations stay private/test-only, not duplicate
 // assets in the future app. The runtime shares authenticated X28 source bytes.
 await writeFile(join(out,'Rough.bin'),roughBytes,{flag:'wx'});await writeFile(join(out,'Tide.bin'),tideBytes,{flag:'wx'})
 const manifest={schema:1,sourceRevision:pin,sourceTree:tree,three:'187',vertices:495,indices:2496,radius:875,segments:[32,14],depth:'z=w,lessEqual,noWrite',side:'back',order:90,
    files:Object.entries(arrays).map(([name,d])=>({name,bytes:d.length,sha256:sha(d)})),textures:{rough:sha(roughBytes),tide:sha(tideBytes)}}
 const m=Buffer.from(JSON.stringify(manifest)),p=Buffer.from(JSON.stringify(states))
 await writeFile(join(out,'SkyManifest.json'),m,{flag:'wx'});await writeFile(join(out,'SkySourceStates.json'),p,{flag:'wx'})
 console.log('X33_SKY_SOURCE_PACK',JSON.stringify({manifest,sha:sha(m),states:states.length,statesSHA:sha(p)}))
}finally{await rm(work,{recursive:true,force:true})}
