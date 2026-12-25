// Test the real Blender district sole layer and GPU. No speaker, stream or
// network media. Alpha-mask deltas must survive without glass/colour changes.
import assert from 'node:assert/strict'
import {mkdtemp,rm,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'bassline-v5-cities-'))
const server=await createServer({root,configFile:false,cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/probe',(_,r)=>{r.setHeader('content-type','text/html');r.end('<!doctype html><meta charset=utf-8>')})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.goto(origin+'/probe')
  const rows=await page.evaluate(async()=>{
    const [T,{makeBasslineCityLayer,citySites},{mountainSampler,tougeLength},{makeFarPass}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/course-design/bassline-v5-city.js'),import('/src/touge-track.js'),import('/src/touge-far.js')])
    const W=480,H=320,renderer=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setClearColor(0,0)
    const gl=renderer.getContext(),pix=new Uint8Array(W*H*4)
    const camera=new T.PerspectiveCamera(36,W/H,.1,600),scene=new T.Scene(),u={musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()},musicAccent:{value:new T.Vector3()}}
    const layer=makeBasslineCityLayer(scene,u),sampler=mountainSampler(16),lap=sampler.point(tougeLength,0,new T.Vector3()),I=new T.Matrix4(),rows=[]
    const get=()=>{
      renderer.render(scene,camera);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pix)
      return new Uint8Array(pix)
    }
    const compare=(a,b)=>{
      let mask=0,rgb=0
      for(let i=0;i<a.length;i+=4){if((a[i+3]>64)!==(b[i+3]>64))mask++;if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6)rgb++}
      return {mask,rgb}
    }
    for(let id=0;id<3;id++){
      const [s,x,,angle]=citySites[id],a=sampler.point(s,x,new T.Vector3());a.y-=17
      const dir=new T.Vector3(.26,.65,1).applyAxisAngle(new T.Vector3(0,1,0),-sampler.heading(s)+angle)
      const eye=camera.position.copy(a).addScaledVector(dir,107);camera.lookAt(a.clone().add(new T.Vector3(0,27,0)))
      for(let i=0;i<80;i++){layer.update(sampler,I,eye,lap);if(scene.children.length)break;await new Promise(r=>setTimeout(r,25))}
      if(!scene.children.length)throw Error('Missing production asset')
      // Isolated district proves its own kinetic shape; other buildings cannot
      // substitute their alpha or colour response for this instrument.
      scene.children.forEach((v,j)=>v.visible=j===id)
      u.musicEnergy.value.setScalar(0);u.musicAccent.value.setScalar(0);u.musicPhase.value.setScalar(.15)
      const q=get(),bin=[2,0,1][id];u.musicAccent.value.setComponent(bin,1)
      const hit=get();u.musicAccent.value.setScalar(0)
      u.musicEnergy.value.setComponent(bin,1);const wave=get();u.musicPhase.value.setScalar(.65);const later=get()
      u.musicEnergy.value.setScalar(0);const restored=get()
      rows.push({id,hit:compare(q,hit),travel:compare(wave,later),rest:compare(q,restored),triangles:renderer.info.render.triangles,draws:renderer.info.render.calls,textures:renderer.info.memory.textures})
    }
    layer.release();renderer.render(scene,camera);if(renderer.info.render.calls||gl.getError())throw Error('WebGL release/error')
    const pass=makeFarPass(scene,u)
    const update=index=>{const s=mountainSampler(index);pass.update(index,s,I,camera.position,s.point(tougeLength,0,new T.Vector3()))}
    update(15)
    if(scene.children.length!==1)throw Error('districts leaked into Cathedral')
    update(16)
    for(let i=0;i<100&&scene.children.length===1;i++){await new Promise(r=>setTimeout(r,25));update(16)}
    if(scene.children.filter(m=>m.name.startsWith('Bassline district:')).length!==12)throw Error('Missing production pass attachment')
    update(15)
    if(scene.children.length!==1)throw Error('districts leaked across pass change')
    pass.release();renderer.dispose();return rows
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const row of rows){assert(row.hit.mask>8&&row.travel.mask>8);assert(row.hit.rgb>70);assert.deepEqual(row.rest,{mask:0,rgb:0});assert.equal(row.draws,1);assert.equal(row.textures,0)}
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
