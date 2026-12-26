import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
// Pass a separate baseline checkout with dependencies installed. The
// native browser renders the same world twice, not an image approximation.
assert(process.argv[2],'Supply the baseline checkout')
const historical=resolve(process.argv[2]),oldURL='/@fs'+resolve(historical,'src/pc-sea.js')
assert.notEqual(historical,resolve(root))
const server=await createServer({root,cacheDir:root+'.local/sea-a-b',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules,historical]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errs=[]
  page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errs.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'waves'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'waves')
  const result=await page.evaluate(async oldURL=>{
    const [T,{makeHorizon},before,after]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/horizon.js'),import(oldURL),import('/src/pc-sea.js')])
    const w=384,h=176,r=new T.WebGLRenderer(),dst=new T.WebGLRenderTarget(w,h)
    const data=new Uint8Array(64*64*4);let seed=51357
    for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const noise=new T.DataTexture(data,64,64);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
    function setup(module,flags){
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,520),u={}
      for(const [k,v] of Object.entries({wide:0,detail:1,horizon:.51,sun:.46,scale:2.1,aspect:w/h,clock:13.9,distanceM:945,run:982,flow:.6,dusk:.2,submerged:0,magic:0,dream:0,direction:1,resolution:new T.Vector2(w,h),horizonColor:new T.Color(.55,.21,.56),pcRipplesFx:flags[0],pcCausticsFx:flags[1],pcPlanarFx:flags[2]}))u[k]={value:v}
      u.rough={value:noise}
      const update=makeHorizon(scene,u),sea=scene.children.find(o=>o.material.vertexShader.includes('p.z-=204.')),set=module.attachPcSea(sea,u)
      const marker=new T.Mesh(new T.BoxGeometry(17,11,4),new T.MeshBasicMaterial({color:0xff0000}));marker.position.set(1,4,-35);scene.add(marker)
      return {scene,camera,u,update,set,marker}
    }
    function draw(f,frame){
      const {camera,u,scene,update,set,marker}=f
      camera.position.set(1.33+frame*.12,2.4+frame*.03,6+frame*.29);camera.rotation.set(-.14+.006*frame,.012*frame,0);camera.setViewOffset(w,h,0,-12,w,h)
      u.clock.value=13.9+frame/60;u.run.value=982+frame*.29
      marker.material.color.setHex(frame>5?0x0000ff:0xff0000)
      update(camera,820,false);set(true);r.setRenderTarget(dst);r.render(scene,camera)
      const pixels=new Uint8Array(w*h*4);r.readRenderTargetPixels(dst,0,0,w,h,pixels);return pixels
    }
    const stats=[]
    for(const flags of [[1,1,1],[1,1,0],[1,0,0],[0,1,0],[0,0,1]]){
      const a=setup(before,flags),b=setup(after,flags)
      let changed=0,strong=0,max=0
      for(let f=0;f<12;f++){
        const x=draw(a,f),y=draw(b,f)
        for(let p=0;p<x.length;p+=4){
          const d=Math.max(Math.abs(x[p]-y[p]),Math.abs(x[p+1]-y[p+1]),Math.abs(x[p+2]-y[p+2]),Math.abs(x[p+3]-y[p+3]))
          if(d)changed++;if(d>2)strong++;max=Math.max(max,d)
        }
      }
      stats.push({flags,frames:12,pixels:12*w*h,changed,strong,max})
      a.set(false);b.set(false)
    }
    // Minimal ownership and stale-capture counterexamples: the old path
    // creates a mirror target even with the planar control disabled, and
    // retains ready=1 after a same-camera teleport inside its budget.
    const a=setup(before,[1,1,0]),b=setup(after,[1,1,0])
    draw(a,0);draw(b,0)
    const uniforms=f=>f.scene.children.find(o=>o.material.uniforms.pcMirrorReady).material.uniforms
    const oldInactiveTarget=!!uniforms(a).pcReflection.value,newInactiveTarget=!!uniforms(b).pcReflection.value
    a.set(false);b.set(false)
    const old=setup(before,[0,0,1]),now=setup(after,[0,0,1])
    draw(old,0);draw(now,0)
    for(const f of [old,now]){
      f.camera.position.x+=24;f.u.clock.value+=.02
      f.update(f.camera,820,false);f.set(true);r.setRenderTarget(dst);r.render(f.scene,f.camera)
    }
    const stale={oldReady:uniforms(old).pcMirrorReady.value,newReady:uniforms(now).pcMirrorReady.value}
    old.set(false);now.set(false)
    dst.dispose();r.dispose();return {stats,oldInactiveTarget,newInactiveTarget,stale}
  },oldURL)
  console.log(result,errs)
  assert.deepEqual(errs,[])
  assert(result.stats.every(row=>row.changed===0),JSON.stringify(result))
  assert.equal(result.newInactiveTarget,false)
  assert.equal(result.stale.newReady,0)
}finally{await browser?.close();await server.close()}
