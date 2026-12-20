import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Check the explicit-gradient moon sampling against the original implicit
// samples using the same camera, geometry and mipmapped terrain noise.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_OPERATION/.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'moon-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'moon-fixture')
  const result=await page.evaluate(async()=>{
    const [{passSky},{selectPass},T]=await Promise.all([
      import('/src/touge-sky.js'),import('/src/touge-track.js'),import('/node_modules/three/build/three.module.js')])
    const r=new T.WebGLRenderer(), gl=r.getContext()
    const w=540,h=320
    const target=new T.WebGLRenderTarget(w,h)
    r.setRenderTarget(target)
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,600)
    const bytes=new Uint8Array(512*512*4)
    let seed=547
    for(let i=0;i<bytes.length;i++)bytes[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const rough=new T.DataTexture(bytes,512,512)
    rough.generateMipmaps=true
    rough.minFilter=T.LinearMipmapLinearFilter;rough.magFilter=T.LinearFilter
    rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.needsUpdate=true
    const update=passSky(scene,{rough:{value:rough},clock:{value:26.3}})
    const [sky,...ridges]=scene.children
    for(const ridge of ridges)ridge.visible=false
    const current=sky.material.fragmentShader
    const reference=current.replace(/vec2 q=\(r.xy-axis.xy\)[\s\S]*?(?=sky\+=vec3\(\.56,\.26,\.38\))/,
      'vec2 q=(r.xy-axis.xy)*4.45+.5;'+
      'float maria=texture2D(rough,q*.33).b*.7+texture2D(rough,q*.64).g*.3;'+
      'vec3 moon=mix(vec3(1.,.58,.65),vec3(.91,.97,1.),q.y)*(.89+.22*maria);'+
      'moon-=vec3(.08,.14,.08)*smoothstep(.52,.75,maria);'+
      'sky=mix(sky,moon,1.-smoothstep(.110,.112,d));\n')
    if(current===reference)throw new Error('Missing reference shader substitution')
    const sample=new Uint8Array(w*h*4),base=new Uint8Array(w*h*4)
    const cases=[]
    for(const [route,yaw,fov] of [[6,0,54],[6,1.3,54],[0,0,54],[1,.44,28],[7,-.21,72]]){
      selectPass(route)
      camera.fov=fov;camera.updateProjectionMatrix()
      camera.rotation.y=yaw
      update(camera,0,600,camera)
      const read=(source,pixels)=>{
        sky.material.fragmentShader=source
        sky.material.needsUpdate=true
        r.render(scene,camera)
        r.readRenderTargetPixels(target,0,0,w,h,pixels)
      }
      read(reference,base)
      read(current,sample)
      let changed=0,lit=0
      for(let i=0;i<sample.length;i+=4){
        if(sample[i]||sample[i+1]||sample[i+2])lit++
        if(base[i]!==sample[i]||base[i+1]!==sample[i+1]||base[i+2]!==sample[i+2])changed++
      }
      cases.push({route,yaw,changed,lit})
    }
    return {cases,error:gl.getError()}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  for(const frame of result.cases){
    assert.ok(frame.lit>0,Object.values(frame).join(','))
    assert.equal(frame.changed,0,Object.values(frame).join(','))
  }
  console.log('Touge sky: same RGB in 5 route/camera cases with mipmapped noise')
}finally{
  await browser?.close()
  await server.close()
}
