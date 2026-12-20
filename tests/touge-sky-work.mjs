import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Run with installed Chromium. An optional first argument is the baseline
// touge-sky.js source, for checkouts that do not contain the pinned commit.
// Compare the actual shaders with identical uniforms, depth and viewport.
const root=fileURLToPath(new URL('../',import.meta.url))
const baseline='3aedd58f738992e0c483da82d78045404aaffbab'
const source=process.argv[2]?readFileSync(process.argv[2],'utf8'):
  execFileSync('git',['show',baseline+':src/touge-sky.js'],{cwd:root,encoding:'utf8'})
const reference=source.match(/fragmentShader:`([\s\S]*?)`\s*\n\s*\}\)\)/)?.[1]
assert(reference?.includes('void main()'))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'sky-work-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'sky-work-fixture')
  const result=await page.evaluate(async({reference,measure})=>{
    const [{passSky},T]=await Promise.all([
      import('/src/touge-sky.js'),import('/node_modules/three/build/three.module.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext()
    const target=new T.WebGLRenderTarget(540,320)
    r.setRenderTarget(target)
    const scene=new T.Scene(),skyRoot=new T.Group(),camera=new T.PerspectiveCamera()
    scene.add(skyRoot)
    const bytes=new Uint8Array(512*512*4)
    let seed=547
    for(let i=0;i<bytes.length;i++)bytes[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const rough=new T.DataTexture(bytes,512,512)
    rough.generateMipmaps=true
    rough.minFilter=T.LinearMipmapLinearFilter;rough.magFilter=T.LinearFilter
    rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.needsUpdate=true
    const clock={value:0},update=passSky(skyRoot,{rough:{value:rough},clock})
    const [sky,...ridges]=skyRoot.children
    if(!r.compile(scene,camera).has(sky.children[0]?.material))throw Error('The hidden late sky missed preparation')
    let current=sky.material
    const older=current.clone()
    older.fragmentShader=reference
    older.uniforms=current.uniforms
    const origin={position:new T.Vector3()}
    function setup(route,take){
      const {w,h,city,yaw,pitch,fov,roll,offset,heading}=take
      r.setRenderTarget(null)
      target.setSize(w,h)
      r.setRenderTarget(target)
      camera.position.set(city?76:1.75,city?98:2.32,city?-184:7.3)
      camera.rotation.set(pitch,yaw,roll,'YXZ')
      camera.fov=fov;camera.aspect=w/h;camera.near=city?.23:.1;camera.far=city?915:520
      camera.clearViewOffset()
      if(offset)camera.setViewOffset(w,h,offset,h*.072,w,h)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      if(city)skyRoot.position.copy(camera.position)
      else skyRoot.position.setScalar(0)
      clock.value=26.3+yaw*2.7
      sky.material=current
      update(city?origin:camera,heading,558+yaw*480,camera,route)
      current=sky.material
      if(route<8&&current.fragmentShader!==reference)throw Error('Old route changed its compiled fragment source')
    }
    const takes=[
      {w:540,h:320,city:false,yaw:0,pitch:0,fov:54,roll:0,offset:0,heading:0},
      {w:360,h:640,city:true,yaw:.91,pitch:.16,fov:62,roll:.13,offset:-25,heading:Math.PI},
      {w:600,h:274,city:false,yaw:2.81,pitch:-.25,fov:64,roll:-.19,offset:79,heading:1.04},
      {w:425,h:280,city:true,yaw:-.31,pitch:.62,fov:65,roll:.26,offset:46,heading:0},
      {w:506,h:362,city:false,yaw:-2.95,pitch:-.48,fov:52,roll:.23,offset:0,heading:-.63},
      {w:480,h:260,city:true,yaw:-1.64,pitch:-.12,fov:48,roll:-.04,offset:0,heading:Math.PI}
    ]
    const draw=(v)=>{sky.material=v?current:older;r.render(scene,camera)}
    let pixels=0,frames=0
    const different=[]
    for(let route=0;route<11;route++)for(const take of takes){
      setup(route,take)
      const {w,h}=take,base=new Uint8Array(w*h*4),sample=new Uint8Array(w*h*4)
      draw(0);r.readRenderTargetPixels(target,0,0,w,h,base)
      const calls=r.info.render.calls
      draw(1);r.readRenderTargetPixels(target,0,0,w,h,sample)
      if(r.info.render.calls!==calls)throw Error('A shader swap changed the number of draws')
      let changed=0,upper=0
      for(let i=0;i<sample.length;i+=4){
        if(base[i]!==sample[i]||base[i+1]!==sample[i+1]||base[i+2]!==sample[i+2]||base[i+3]!==sample[i+3])changed++
        if(sample[i]||sample[i+1]||sample[i+2])upper++
      }
      if(!upper||changed)different.push({route,yaw:take.yaw,city:take.city,changed,upper})
      pixels+=w*h;frames++
    }
    const timing=[]
    if(measure){
      for(const obj of ridges)obj.visible=false
      const percentile=(xs,p)=>+[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*p)].toFixed(3)
      const {w,h}=takes[0],readback=new Uint8Array(w*h*4)
      // Force every offscreen sky draw to finish. Chromium can defer a
      // command-only batch; the identical full readback is part of both timings.
      const renderRead=v=>{draw(v);r.readRenderTargetPixels(target,0,0,w,h,readback)}
      for(let route=0;route<11;route++){
        setup(route,takes[0])
        for(let i=0;i<10;i++)renderRead(i%2)
        const samples=[[],[]]
        for(let i=0;i<11;i++)for(const v of i%2?[1,0]:[0,1]){
          const begin=performance.now()
          for(let j=0;j<4;j++)renderRead(v)
          samples[v].push((performance.now()-begin)/4)
        }
        timing.push({route,p50:samples.map(a=>percentile(a,.5)),p95:samples.map(a=>percentile(a,.95))})
      }
    }
    return {frames,pixels,different,timing,error:gl.getError()}
  },{reference,measure:process.env.HIGHWAY_SKY_BENCH==='1'})
  console.log(JSON.stringify({baseline,...result,errors}))
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  assert.deepEqual(result.different,[])
}finally{
  await browser?.close()
  await server.close()
}
