import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/sea-check',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errs=[]
  page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errs.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'waves'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'waves')
  const result=await page.evaluate(async()=>{
    const [T,{makeHorizon}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/horizon.js')])
    const w=384,h=176,renderer=new T.WebGLRenderer(),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,520),dst=new T.WebGLRenderTarget(w,h),u={}
    for(const [k,v] of Object.entries({wide:0,detail:1,horizon:.51,sun:.46,scale:2.1,aspect:w/h,clock:13.9,distanceM:945,run:982,flow:.6,dusk:.2,submerged:0,magic:0,dream:0,direction:1,resolution:new T.Vector2(w,h),horizonColor:new T.Color(.55,.21,.56)}))u[k]={value:v}
    const data=new Uint8Array(64*64*4);let seed=51357
    for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const noise=new T.DataTexture(data,64,64);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true;u.rough={value:noise}
    const update=makeHorizon(scene,u),sea=scene.children.find(o=>o.material.vertexShader.includes('p.z-=204.')),base=sea.material
    // Exercise the real horizon integration and explicit toggle.
    u.pcEffects={value:0};u.fullMirror={value:1}
    const set=value=>{u.pcEffects.value=+value;if(!value)update.releasePc()}
    const marker=new T.Mesh(new T.BoxGeometry(17,11,4),new T.MeshBasicMaterial({color:0xff0000}));marker.position.set(1,4,-35);scene.add(marker)
    camera.position.set(1.33,2.4,6);camera.rotation.x=-.14;camera.setViewOffset(w,h,0,-12,w,h)
    function draw(){update(camera,820);renderer.setRenderTarget(dst);renderer.render(scene,camera);const out=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(dst,0,0,w,h,out);return out}
    function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
    const ref=draw();set(false);const unchanged=diff(ref,draw()),baselineTextures=renderer.info.memory.textures
    set(true);const on=draw(),changed=diff(ref,on),first=sea.material.uniforms.pcReflection.value.renderTarget,mem=renderer.info.memory.textures
    function mirror(){let out=new Uint8Array(first.width*first.height*4);renderer.readRenderTargetPixels(first,0,0,first.width,first.height,out);return out}
    const red=mirror();marker.material.color.setHex(0x0000ff);draw();const held=diff(red,mirror());u.clock.value+=.13;draw();const blue=mirror()
    let redBlue=0;for(let i=0;i<red.length;i+=4)if(red[i]>200&&red[i+2]<10&&blue[i]<10&&blue[i+2]>200)redBlue++
    marker.material.color.setHex(0xff0000);u.clock.value-=.13;set(false);const restored=diff(ref,draw())
    const out={unchanged,changed,held,redBlue,restored,restoredMaterial:base===sea.material,cap:[first.width,first.height,first.samples],baselineTextures,mem,release:renderer.info.memory.textures}
    // Exercise individual switches through the actual horizon. No shader
    // replacement or abandoned target during a partial mode change.
    u.pcWaterFx={value:1};u.pcRipplesFx={value:1};u.pcCausticsFx={value:0};u.pcPlanarFx={value:0}
    draw()
    const active=sea.material,uniforms=active.uniforms
    const rippleOnly=renderer.info.memory.textures
    const rippleAbsentMirror=uniforms.pcReflection.value===null
    u.pcPlanarFx.value=1;draw()
    const both=renderer.info.memory.textures,second=uniforms.pcReflection.value.renderTarget
    const priorRipple=uniforms.pcRipples.value
    let rippleReleased=0,mirrorReleased=0
    priorRipple.addEventListener('dispose',()=>rippleReleased++)
    second.addEventListener('dispose',()=>mirrorReleased++)
    u.pcRipplesFx.value=0;draw()
    const mirrorOnly=renderer.info.memory.textures
    const mirrorAbsentRipple=uniforms.pcRipples.value===null
    const texBefore=new Uint8Array(second.width*second.height*4)
    renderer.readRenderTargetPixels(second,0,0,second.width,second.height,texBefore)
    // The same PerspectiveCamera object was teleported while the capture
    // clock is inside its 125 ms budget. Keep the existing capture and
    // invalidate its use, rather than sampling a stale view or adding a pass.
    camera.position.x+=24
    u.clock.value+=.02
    draw()
    const invalidated=uniforms.pcMirrorReady.value===0
    const texAfter=new Uint8Array(texBefore.length)
    renderer.readRenderTargetPixels(second,0,0,second.width,second.height,texAfter)
    const captureHeld=diff(texBefore,texAfter)===0
    u.clock.value+=.13;draw()
    const recaptured=uniforms.pcMirrorReady.value===1
    // A view change is distinguishable from ordinary motion even though
    // Three reuses the camera instance.
    camera.setViewOffset(w,h,Math.round(w*.4),-12,w,h)
    u.clock.value+=.02;draw()
    const projectionInvalidated=uniforms.pcMirrorReady.value===0
    u.pcPlanarFx.value=0;u.pcRipplesFx.value=1;draw()
    const afterMirror=renderer.info.memory.textures
    const sameMaterial=sea.material===active
    u.pcWaterFx.value=0;draw()
    Object.assign(out,{rippleOnly,both,mirrorOnly,afterMirror,rippleAbsentMirror,mirrorAbsentRipple,rippleReleased,mirrorReleased,
      invalidated,captureHeld,recaptured,projectionInvalidated,sameMaterial,finalTextures:renderer.info.memory.textures,error:renderer.getContext().getError()})
    dst.dispose();renderer.dispose();return out
  })
  console.log(result,errs);assert.deepEqual(errs,[]);assert.equal(result.unchanged,0);assert(result.changed>200);assert.equal(result.held,0);assert(result.redBlue>20);assert.equal(result.restored,0);assert.equal(result.restoredMaterial,true);assert.equal(result.release,result.baselineTextures);assert.equal(result.error,0);assert.deepEqual(result.cap,[256,144,0])
  assert.equal(result.rippleOnly,result.baselineTextures+1)
  assert.equal(result.both,result.baselineTextures+2)
  assert.equal(result.mirrorOnly,result.baselineTextures+1)
  assert.equal(result.afterMirror,result.baselineTextures+1)
  assert.equal(result.finalTextures,result.baselineTextures)
  for(const name of ['rippleAbsentMirror','mirrorAbsentRipple','invalidated','captureHeld','recaptured','projectionInvalidated','sameMaterial'])assert.equal(result[name],true,name)
  assert.equal(result.rippleReleased,1)
  assert.equal(result.mirrorReleased,1)
}finally{await browser?.close();await server.close()}
