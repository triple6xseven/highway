// Actual pinned City material and original texture generation, independent
// numeric source-stage witnesses. No game, audio, browser or external art.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../../',import.meta.url))
const fixtures=fileURLToPath(new URL('../../fixtures/',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
const packageDir=process.argv[2],output=process.argv[3];assert(packageDir&&output&&process.argv.length===4)
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'stock-city-original-'))
try {
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  git('archive','-o',join(dir,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
  const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(dir,'node_modules'),'dir')
  const pkg=JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
  assert.equal(JSON.parse(await readFile(join(modules,'three/package.json'),'utf8')).version,pkg.dependencies.three)
  const load=p=>import(pathToFileURL(join(dir,p)).href)
  const [T,a,p,air,asphalt,ink,ocean]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/atlas.js'),load('src/city/paving.js'),load('src/city/air.js'),load('src/asphalt.js'),load('src/city/ink.js'),load('src/city/ocean.js')])
  function finish(g){let s;do{s=g.next()}while(!s.done);return s.value}
  const u={},scene=new T.Scene(),sky=new T.Scene(),rough=asphalt.asphalt(),tide=finish(ocean.tideField())
  for(const [name,value] of Object.entries({clock:17,tideTime:17,tideMap:tide,rough,abyss:0,magic:0,submerged:0,storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),groundTint:new T.Vector3(),horizonColor:new T.Vector3(),fullMirror:1,detail:0,lampOrigin:new T.Vector4(1000,1000,0,1),lampSpread:new T.Vector3(.6,7,0),carEye:new T.Vector3(),sonar:new T.Vector4(0,0,0,0),choirChord:0,lift:0,courtPulse:0,shadowRange:0,playerShadow:0}))u[name]={value}
  const weather=air.makeAtmosphere(sky,u);p.makeGround(scene,u,false);finish(ink.bakeStreetLight(u))
  const mat=scene.children[1].material,manifest=JSON.parse(await readFile(join(fixtures,'TerrainManifest.json'),'utf8'))
  assert.equal(sha(Buffer.from(mat.vertexShader)),manifest.material.vertexShaderSHA256);assert.equal(sha(Buffer.from(mat.fragmentShader)),manifest.material.fragmentShaderSHA256)
  assert.deepEqual(mat.defines,{INSIDE_ROAD:1})
  const colorChunk=T.ShaderChunk.colorspace_pars_fragment
  assert(colorChunk.includes('value.rgb * 0.9478672986')&&colorChunk.includes('vec3( 0.0521327014 )')&&colorChunk.includes('value.rgb * 0.0773993808')&&colorChunk.includes('vec3( 0.04045 )'))
  for(const clause of ['vec2 lane=abs(mod(p+pitch*.5,pitch)-pitch*.5);','float road=1.-smoothstep(10.47,10.64,a);','plaza=1.-smoothstep(72.,73.,focus);','vec3 neon=mix(vec3(.98,.093,.48),vec3(.078,.93,1.),step(pitch*.5,mod(lane.x<lane.y?p.x:p.y,pitch)));','vec3 n=texture2D(rough,coord/30.).rgb;','float wet=texture2D(rough,coord/vec2(80.,160.)+vec2(.003*clock,0.)).g;','vec4 lighting=texture2D(cityInk,coord/span+.5);','float r=reach*(1.-.44*storm.z);','smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15','asphalt=mix(asphalt,asphalt*.72+mirror+vec3(.14,.28,.46)*smear*shine,storm.y);'])assert(mat.fragmentShader.includes(clause),'exact original probe expression: '+clause)
  await mkdir(packageDir,{recursive:true})
  for(const t of manifest.material.textures){
    const texture=u[t.id]?.value,bytes=Buffer.from(texture.image.data.buffer,texture.image.data.byteOffset,texture.image.data.byteLength)
    assert.equal(sha(bytes),t.sha256);assert.equal(bytes.length,t.byteCount);assert.equal(texture.image.width,t.width);assert.equal(texture.image.height,t.height)
    if(t.id!=='heightField')await writeFile(join(packageDir,t.id+'.bin'),bytes) // height pre-baked in geometry
  }
  const mod=(x,y)=>x-y*Math.floor(x/y),clamp=x=>Math.min(1,Math.max(0,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
  function sample(texture,u,v){
    const {width:w,height:h,data}=texture.image,x=u*w-.5,y=v*h-.5,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy
    const at=(i,j,c)=>data[(mod(j,h)*w+mod(i,w))*4+c]/255
    return Array.from({length:4},(_,c)=>mix(mix(at(ix,iy,c),at(ix+1,iy,c),fx),mix(at(ix,iy+1,c),at(ix+1,iy+1,c),fx),fy))
  }
  function v4(x){return x.toArray().concat(0,0,0,0).slice(0,4)}
  function vectorUniforms(camera){return [v4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>v4(u[n].value)),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.reach.value,u.horizonRange.value,u.twilight.value,u.detail.value],[u.fullMirror.value,u.lift.value,u.courtPulse.value,u.shadowRange.value],[u.playerShadow.value,u.choirChord.value,0,0]].map(v=>v.map(Math.fround))}
  const points=[[-90,30],[-60,60],[-30,72],[-30,73],[0,0],[0,71.9],[0,72.5],[0,73.1],[-.001,127],[.001,127],[5,127],[10.46,127],[10.55,127],[10.65,127],[13,127],[-30,120],[30,120],[60,180],[90,210],[-119,239],[119,239],[2160.001,2287],[-2160.001,-2033]]
  function probe(x,z,vectors){
    const camera=vectors[0],haze=vectors[2],clock=vectors[12][0],reach=vectors[13][0],storm=vectors[10],y=a.elevation(x,z)
    // Float32 material probe positions: same Metal parameter representation.
    x=Math.fround(x);z=Math.fround(z);const p=[x,Math.fround(y),z,0]
    const lx=Math.abs(mod(x+60,120)-60),lz=Math.abs(mod(z+60,120)-60),lane=Math.min(lx,lz)
    const road=1-smooth(10.47,10.64,lane),plaza=1-smooth(72,73,Math.hypot(a.wrap(x),a.wrap(z))),neon=mod(lx<lz?x:z,120)>=60?[.078,.93,1]:[.98,.093,.48]
    const n=sample(rough,x/30,z/30),wet=sample(rough,x/80+.003*clock,z/160)[1],light=sample(u.cityInk.value,x/2160+.5,z/2160+.5)
    const range=Math.hypot(p[0]-camera[0],p[1]-camera[1],p[2]-camera[2]),r=reach*(1-.44*storm[2]),fog=smooth(r*.23,r*.91,range)*.85+smooth(r*.68,r,range)*.15
    const srgb=x=>x<=.04045?x*.0773993808:Math.pow(x*.9478672986+.0521327014,2.4)
    return {p,expected:[lane,road,plaza,wet,...neon,range,...n.slice(0,3),light[0],...neon.map((c,i)=>srgb(mix(c,haze[i],fog))),1].map(Math.fround)}
  }
  const camera=new T.PerspectiveCamera(64,1,.1,1000);camera.position.set(0,52,120);camera.updateMatrixWorld()
  const frames=[]
  for(const [name,rain,mist] of [['dry',0,0],['wet',.8,0],['mist',.45,.33]]){
    u.storm.value.set(0,rain,mist,0);weather({x:0,z:127,nitro:0,airY:0},camera,false)
    assert.equal(u.abyss.value,0);assert(u.submerged.value>=0&&u.submerged.value<.01)
    const uniform=vectorUniforms(camera);assert.equal(uniform.length,16)
    frames.push({name,uniform,probes:points.map(([x,z])=>probe(x,z,uniform))})
  }
  await writeFile(output,JSON.stringify({pin,tree,material:manifest.material.id,textureDigests:manifest.material.textures.filter(t=>t.id!=='heightField').map(t=>[t.id,t.sha256]),frames}))
  console.log('CITY_STOCK_ORIGINAL_MATERIAL',JSON.stringify({frames:frames.length,probes:frames.reduce((n,f)=>n+f.probes.length,0),textures:5,source:pin,textureBytes:manifest.material.textures.filter(t=>t.id!=='heightField').reduce((n,t)=>n+t.byteCount,0),stockShader:manifest.material.fragmentShaderSHA256}))
}finally{await rm(dir,{recursive:true,force:true})}
