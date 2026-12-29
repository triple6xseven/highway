// Actual original Three r187 geometry+facade shader+skyRail selection.
// Independent layer readback, not a composed or running native game.
import assert from 'node:assert/strict'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,readFile,writeFile,symlink,realpath,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'
const q=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../',import.meta.url)),frames=join(q,'..')
const [deps,three,out]=process.argv.slice(2).map(p=>resolve(p)); assert.equal(process.argv.length,5,'NODE_MODULES THREE_DIR OUTPUT_DIR')
const {chromium}=await import(pathToFileURL(join(deps,'playwright/index.mjs'))),{createServer}=await import(pathToFileURL(join(deps,'vite/dist/node/index.js')))
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=async(p,h,zip=true)=>{const wire=await readFile(p),raw=zip?gunzipSync(wire):wire;assert.equal(sha(raw),h);return JSON.parse(raw)}
const assets=await read(join(frames,'helios-product-skyrail-relic-x42/AssetPack.v1.json'),'8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3',false)
const instances=await read(join(frames,'helios-product-skyrail-relic-x42/SourceInstances.v1.json.gz'),'403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45')
const controls=await read(join(frames,'helios-product-skyrail-relic-x42/ControlSelection.v1.json.gz'),'86c97c7e9f0adf9eaf06de2bb3bdac55228d2b773797a6008797ee4e47ef9451')
const dynamic=await read(join(frames,'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz'),'9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7')
const pin=assets.pin,tree=assets.tree;const git=(...args)=>exec('git',['-C',root,...args],{maxBuffer:48*1024*1024})
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
assert.equal(sha(await readFile(join(three,'build/three.module.js'))),'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341')
assert.equal(sha(await readFile(join(three,'build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
const cases=[]
for(const i of [0,20,200,601,1000,1201]){
 const s=instances.rows[i],d=dynamic.rows[i];assert.equal(s.trace,d.trace);assert.equal(s.tick,d.tick)
 const order=d.population.ordered.findIndex(x=>x[0]==='landmark.skyrail')
 assert.equal(order>=0,s.rail.count>0)
 if(order>=0){assert.equal(d.population.ordered[order][1],'facade');assert(order<d.population.ordered.findIndex(x=>x[0]==='sky'));assert(order<d.population.ordered.findIndex(x=>x[0]==='building.glow'))}
 cases.push({id:`${s.trace}/${s.tick}`,sourceIndex:i,controlIndex:null,x:s.x,z:s.z,trafficClock:s.trafficClock,reach:s.reach,rail:s.rail,planes:s.planes,eye:d.camera.eye,view:d.camera.view,projection:d.camera.glProjection,material:d.material,order})
}
// Explicitly synthetic camera CONTROLS, identical to the separate X42 original
// view selection table. The palette is frozen from a real source row; this is
// NOT an original game traversal or proof of a new source material region.
for(const i of [6,75,88,180,201,229]){
 const s=controls.controls[i]
 cases.push({id:`control/${i}`,sourceIndex:null,controlIndex:i,x:s.x,z:s.z,trafficClock:s.trafficClock,reach:s.reach,rail:s.rail,planes:s.planes,material:JSON.parse(JSON.stringify(dynamic.rows[20].material)),order:null})
}
const work=await mkdtemp(join(tmpdir(),'x43-rail-raster-'));let browser,server
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').toString().trim().split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths);exec('tar',['-xf',join(work,'src.tar'),'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}');await mkdir(join(work,'node_modules'));await symlink(await realpath(three),join(work,'node_modules/three'),'dir');await writeFile(join(work,'index.html'),'<!doctype html><html></html>')
 server=await createServer({root:work,cacheDir:join(work,'cache'),logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[work,three]}}})
 await server.listen();const [url]=server.resolvedUrls.local
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
 await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.continue());await page.goto(url)
 const result=await page.evaluate(async({cases,assets})=>{
  const [T,{skyRail},{facadeMaterial},{Geometry},{asphalt},{tideField}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/city/skyrail.js'),import('/src/city/blocks-view.js'),import('/src/city/prop-geometry.js'),import('/src/asphalt.js'),import('/src/city/ocean.js')])
  const check=(v,m)=>{if(!v)throw Error(m)},equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')
  const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength),decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)),encoder=new TextEncoder()
  const b64=raw=>{let s='';for(let i=0;i<raw.length;i+=8192)s+=String.fromCharCode(...raw.subarray(i,i+8192));return btoa(s)}
  const finish=g=>{let s;do{s=g.next()}while(!s.done);return s.value}
  const width=896,height=414,renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(width,height,false);renderer.setPixelRatio(1);renderer.setClearColor(0,0);renderer.toneMapping=T.NoToneMapping;renderer.outputColorSpace=T.SRGBColorSpace
  const gl=renderer.getContext();check(gl instanceof WebGL2RenderingContext&&T.REVISION==='187','actual WebGL2 Three r187')
  const u={},scalar=(key,value)=>u[key]={value},v3=key=>scalar(key,new T.Vector3()),v4=key=>scalar(key,new T.Vector4())
  for(const key of ['zenith','haze','accent','marker','groundTint','horizonColor','lampSpread','carEye'])v3(key)
  for(const key of ['lampOrigin','sonar','storm','squall'])v4(key)
  for(const key of ['clock','tideTime','submerged','abyss','magic','reach','horizonRange','twilight','detail','fullMirror','lift','courtPulse','shadowRange','playerShadow','choirChord','pcEffects','pcFullEffects'])scalar(key,0)
  scalar('resolution',new T.Vector2(width,height));scalar('rough',asphalt());scalar('tideMap',finish(tideField()));for(const k of ['adverts','stores','passes'])scalar(k,null)
  const material=facadeMaterial(u,false,false),scene=new T.Scene(),select=skyRail(scene,material,Geometry),mesh=scene.children[0]
  check(scene.children.length===1&&mesh.material===material&&mesh.isInstancedMesh&&mesh.count===72,'actual original constructor')
  check(material.side===T.DoubleSide&&!material.transparent&&material.depthWrite&&material.depthTest&&material.depthFunc===T.LessEqualDepth&&Object.keys(material.defines).length===0,'actual original state')
  check(await sha(encoder.encode(material.vertexShader))===assets.shaders.rail.vertexSHA&&await sha(encoder.encode(material.fragmentShader))===assets.shaders.rail.fragmentSHA,'actual original GLSL')
  for(const [k,a] of Object.entries(assets.rail.attributes))check(equal(bytes(mesh.geometry.attributes[k].array),decode(a.bytes)),'actual original '+k)
  check(equal(bytes(mesh.geometry.index.array),decode(assets.rail.indices.bytes)),'actual original indices')
  const rt=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:false,samples:0});rt.texture.colorSpace=T.SRGBColorSpace
  const camera=new T.PerspectiveCamera(),clip=new T.Matrix4(),frustum=new T.Frustum()
  const results=[]
  for(const row of cases){
   if(row.controlIndex!==null){
    const h=(row.controlIndex%8)*Math.PI/4
    camera.matrixAutoUpdate=camera.matrixWorldAutoUpdate=true;camera.fov=88;camera.aspect=896/414;camera.near=.1;camera.far=1000;camera.updateProjectionMatrix();camera.position.set(row.x+Math.sin(h)*60,47,row.z+Math.cos(h)*60);camera.lookAt(row.x,21,row.z);camera.updateMatrixWorld()
    row.eye=camera.position.toArray();row.view=camera.matrixWorldInverse.toArray();row.projection=camera.projectionMatrix.toArray();row.material[0]=[...row.eye.map(Math.fround),0]
   }else{
    camera.matrixAutoUpdate=camera.matrixWorldAutoUpdate=false;camera.position.fromArray(row.eye);camera.matrixWorldInverse.fromArray(row.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(row.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   }
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip)
   check(frustum.planes.every((p,i)=>[...p.normal.toArray(),p.constant].every((v,j)=>Math.abs(v-row.planes[i][j])<1e-8)),'original camera planes '+row.id)
   const raw=row.material
   for(const [key,i] of [['zenith',1],['haze',2],['accent',3],['marker',4],['groundTint',5],['lampSpread',7],['carEye',9]])u[key].value.fromArray(raw[i])
   for(const [key,i] of [['lampOrigin',6],['sonar',8],['storm',10],['squall',11]])u[key].value.fromArray(raw[i])
   for(const [key,val] of Object.entries({clock:raw[12][0],tideTime:raw[12][1],submerged:raw[12][2],abyss:raw[12][3],reach:row.reach,horizonRange:660.04,twilight:raw[13][2],detail:raw[13][3],fullMirror:raw[14][0],lift:raw[14][1],courtPulse:raw[14][2],shadowRange:raw[14][3]}))u[key].value=val
   check(u.abyss.value===0&&raw[10].every(x=>x===0)&&raw[11].every(x=>x===0),'stock dry clear scope')
   select({player:{x:row.x,z:row.z},time:row.trafficClock+901,trafficFlow:{clock:row.trafficClock}},frustum)
   check(mesh.count===row.rail.count&&mesh.visible===(mesh.count>0),'actual selection '+row.id)
   check(equal(bytes(mesh.instanceMatrix.array.subarray(0,mesh.count*16)),decode(row.rail.matrix))&&equal(bytes(mesh.instanceColor.array.subarray(0,mesh.count*3)),decode(row.rail.color)),'actual matrices/color '+row.id)
   const render=()=>{renderer.setRenderTarget(rt);renderer.clear(true,true,true);renderer.render(scene,camera);check(gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING)===gl.SRGB,'original sRGB target');const p=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(rt,0,0,width,height,p);return {p,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}}
   const a=render(),b=render();check(equal(a.p,b.p),'original A/A '+row.id);check(a.calls===(mesh.count?1:0)&&a.triangles===mesh.count*336,'original draw count '+row.id)
   let covered=0;for(let i=3;i<a.p.length;i+=4){check(a.p[i]===0||a.p[i]===255,'original opaque alpha');if(a.p[i]===255)covered++;else check(a.p[i-3]===0&&a.p[i-2]===0&&a.p[i-1]===0,'original empty pixel')}
   if(!mesh.count)check(covered===0,'original inactive case')
   // Original source shader, independent A/B negative: change only the linear
   // instance color multiply, then restore exact original and require A/A.
   let negative=0
   if(row.controlIndex===180){const source=material.vertexShader;check(source.split('paint*=instanceColor;').length===2,'exact negative mutation');material.vertexShader=source.replace('paint*=instanceColor;','paint*=vec3(1.);');material.needsUpdate=true;const bad=render();for(let i=0;i<a.p.length;i+=4)if(a.p[i]!==bad.p[i]||a.p[i+1]!==bad.p[i+1]||a.p[i+2]!==bad.p[i+2])negative++;check(negative>0,'original color negative');material.vertexShader=source;material.needsUpdate=true;check(equal(a.p,render().p),'original source restored')}
   results.push({...row,covered,negative,calls:a.calls,triangles:a.triangles,sha256:await sha(a.p),pixels:b64(a.p)})
  }
  const err=gl.getError(),description=gl.getParameter(gl.VERSION);rt.dispose();renderer.dispose();return {results,err,description}
 },{cases,assets})
 assert.deepEqual(errors,[]);assert.equal(result.err,0)
 const buffers=[],manifest={schema:1,sourceRevision:pin,sourceTree:tree,width:896,height:414,orientation:'RGBA8_sRGB_lowerLeft',cases:[]}
 for(const row of result.results){const {pixels,...record}=row;const raw=Buffer.from(pixels,'base64');assert.equal(raw.length,896*414*4);assert.equal(sha(raw),row.sha256);buffers.push(raw);manifest.cases.push(record);console.log(row.id,row.rail.count,row.covered,row.negative)}
 const raw=Buffer.concat(buffers),gzip=gzipSync(raw,{level:9,mtime:0});manifest.rawSHA256=sha(raw);manifest.gzipSHA256=sha(gzip)
 assert(manifest.cases.filter(c=>c.covered>0).length>=6&&manifest.cases.filter(c=>c.rail.count===0).length===2)
 await mkdir(out,{recursive:true});await writeFile(join(out,'SkyRailRaster.v1.rgba.gz'),gzip,{flag:'wx'});const wire=Buffer.from(JSON.stringify(manifest)+'\n');await writeFile(join(out,'SkyRailRaster.v1.json'),wire,{flag:'wx'});console.log('X43_ORIGINAL_WEBGL',result.description,'raw',raw.length,manifest.rawSHA256,'gz',gzip.length,manifest.gzipSHA256,'manifest',wire.length,sha(wire))
}finally{await browser?.close();await server?.close();await rm(work,{recursive:true,force:true})}
