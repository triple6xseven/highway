import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=createServer(async (req,res)=>{
  const at=new URL(req.url,'http://127.0.0.1').pathname
  if(at==='/'){
    res.setHeader('content-type','text/html');res.end('<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');return
  }
  if(!at.startsWith('/src/')&&!at.startsWith('/node_modules/three/')&&at!='/public/islands.glb'&&at!='/public/road.wasm'){res.writeHead(404);res.end();return}
  try{const b=await readFile(path.join(root,at));res.setHeader('content-type',at.endsWith('.json')?'application/json':at.endsWith('.glb')?'application/octet-stream':at.endsWith('.wasm')?'application/wasm':'text/javascript');res.end(b)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
 const page=await browser.newPage()
 const errs=[]
 page.on('console',m=>{if(/Shader Error|INVALID_(VALUE|OPERATION|ENUM)|GL_OUT_OF_MEMORY/.test(m.text())){errs.push(m.text());console.log(m.text())}})
 page.on('pageerror',e=>errs.push(e.message));page.on('response',r=>{if(r.status()>=400)errs.push('HTTP '+r.status()+' '+r.url())})
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 const result=await page.evaluate(async ()=>{
   const [T,{rootedOrchids},{chunks},{streetscape},{TileWriter,facadeMaterial},{setPcCitySurface},{surface}]=await Promise.all([
     import('three'),import('/src/city/orchid-stems.js'),import('/src/city/blocks.js'),import('/src/city/monuments.js'),
     import('/src/city/blocks-view.js'),import('/src/city/pc-surface.js'),import('/src/surface.js')])
   const site=rootedOrchids[0],chunk=chunks.find(c=>Math.abs(c.x-site.x)<60&&Math.abs(c.z-site.z)<60)
   const writer=new TileWriter();writer.glow=writer.brush=()=>{};streetscape(writer,chunk)
   const geometry=writer.finish(),tags=geometry.getAttribute('tint'),filtered=[]
   for(let i=0;i<geometry.index.count;i+=3){
     const x=geometry.index.getX(i),kind=tags.getW(x)
     if(kind===10||kind===4)filtered.push(x,geometry.index.getX(i+1),geometry.index.getX(i+2))
   }
   geometry.setIndex(filtered);geometry.setDrawRange(0,filtered.length)
   const binary=await WebAssembly.compileStreaming(fetch('/public/road.wasm')),road=surface(new T.Scene(),new WebAssembly.Instance(binary).exports),u=road.u
   const U=value=>({value}),vec=(...a)=>U(new T.Vector3(...a))
   Object.assign(u,{storm:U(new T.Vector4()),squall:U(new T.Vector4()),zenith:vec(.2,.15,.4),haze:vec(.25,.23,.47),accent:vec(.65,.37,.9),marker:vec(),twilight:U(.2),reach:U(480),horizonRange:U(780),carEye:vec(),groundTint:vec(.42,.34,.47),pcEffects:U(0),adverts:U(u.rough.value),stores:U(u.rough.value),tideMap:U(u.rough.value),pcShadowReady:U(0)})
   const scene=new T.Scene(),material=facadeMaterial(u,true),mesh=new T.Mesh(geometry,material)
   scene.add(mesh);const cam=new T.PerspectiveCamera(42,1.4,.15,200),r=new T.WebGLRenderer({antialias:false}),target=new T.WebGLRenderTarget(672,480)
   cam.position.set(site.x+3,site.y+site.height+9,site.z+52);cam.lookAt(site.x,site.y+site.height*.65,site.z);cam.updateMatrixWorld(true)
   r.setRenderTarget(target);const draw=()=>{r.render(scene,cam);const p=new Uint8Array(672*480*4);r.readRenderTargetPixels(target,0,0,672,480,p);return p}
   function toggle(on){u.pcEffects.value=+on;road.setPcEffects(on);setPcCitySurface(u,on)}
   const off=draw();toggle(true);const on=draw(),shader=material.fragmentShader
   material.fragmentShader=shader.replace('gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));','gl_FragColor=kind==10.?vec4(1.,0.,0.,1.):vec4(0.,1.,0.,1.);')
   material.needsUpdate=true
   const mask=draw();material.fragmentShader=shader;material.needsUpdate=true
   toggle(false);const back=draw()
   let changed=0,leafPixels=0,woodPixels=0,woodChanges=0,reverted=0
   for(let i=0;i<off.length;i+=4){
     const leaf=mask[i]===255&&mask[i+1]===0&&mask[i+2]===0,wood=mask[i]===0&&mask[i+1]===255&&mask[i+2]===0
     leafPixels+=leaf;woodPixels+=wood;
     const diff=Math.max(...[0,1,2].map(j=>Math.abs(off[i+j]-on[i+j])))
     changed+=leaf&&diff>2;woodChanges+=wood&&diff>0
     reverted+=off[i]!==back[i]||off[i+1]!==back[i+1]||off[i+2]!==back[i+2]
   }
   console.log('orchid '+JSON.stringify({site,changed,leafPixels,woodPixels,woodChanges,reverted,triangles:filtered.length/3,err:r.getContext().getError()}))
   const result={changed,leafPixels,woodPixels,woodChanges,reverted,triangles:filtered.length/3,error:r.getContext().getError()}
   r.dispose();return result
 })
 console.log(JSON.stringify({result,errs}));assert.deepEqual(errs,[])
 assert(result.changed>100&&result.leafPixels>100&&result.woodPixels>100);assert.equal(result.woodChanges,0);assert.equal(result.reverted,0);assert.equal(result.error,0)
}finally{await browser?.close();server.close()}
