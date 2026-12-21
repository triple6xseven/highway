// Real City shader A/B in one Chromium context at fixed dimensions. The
// second program is the same shader without *only* the wet haze exit.
// Pixel/branch receipts isolate the work; they are not iPhone FPS measurements.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const context=await browser.newContext({serviceWorkers:'block'})
  const errors=[]
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.route('**/wet-haze-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixed City weather shader</title>'}))
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(e.text()))errors.push(e.text())})
  await page.goto(url+'wet-haze-fixture')
  const rows=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {makeAtmosphere}=await import('/src/city/air.js')
    const uniform=value=>({value}),vec=()=>uniform(new T.Vector3()),weather=()=>uniform(new T.Vector4())
    const bytes=Uint8Array.from({length:64*64*4},(_,i)=>(i*31+Math.imul(i,i+11)*17)&255)
    const noise=new T.DataTexture(bytes,64,64)
    noise.wrapS=noise.wrapT=T.RepeatWrapping
    noise.minFilter=T.LinearMipmapLinearFilter;noise.magFilter=T.LinearFilter
    noise.generateMipmaps=true;noise.needsUpdate=true
    const u={groundTint:vec(),horizonColor:vec(),storm:weather(),squall:weather(),rough:uniform(noise),tideMap:uniform(noise),
      clock:uniform(18),tideTime:uniform(15),abyss:uniform(0),submerged:uniform(0),magic:uniform(0)}
    const scene=new T.Scene()
    makeAtmosphere(scene,u)
    const sky=scene.children[0]
    for(const child of scene.children.slice(1))scene.remove(child)
    u.haze.value.set(.425,.267,.49);u.zenith.value.set(.14,.02,.28);u.accent.value.set(.8,.3,.5)
    u.twilight.value=.7
    const optimized=sky.material,slow=optimized.clone(),marker=optimized.clone()
    slow.uniforms=marker.uniforms=optimized.uniforms
    const branch='gl_FragColor=sRGBTransferEOTF(vec4(weatherHaze(haze,h,clouds),1.));'
    if(!optimized.fragmentShader.includes(branch))throw Error('Missing wet haze branch')
    // Break only the exit condition. The comparison still runs both cloud
    // taps, the original gradient and exactly the same post-haze fog math.
    slow.fragmentShader=optimized.fragmentShader.replace(/if\(cameraPosition\.y>24\.[^{}\n]+\{\s*gl_FragColor=sRGBTransferEOTF\(vec4\(weatherHaze\(haze,h,clouds\),1\.\)\);\s*return;\s*}/, '')
    if(slow.fragmentShader===optimized.fragmentShader)throw Error('Wet haze control did not remove the branch')
    marker.fragmentShader=optimized.fragmentShader.replace(branch,'gl_FragColor=vec4(.853,.014,.795,1.);')
    const width=544,height=252,camera=new T.PerspectiveCamera(60,width/height,.1,1000),r=new T.WebGLRenderer()
    const target=new T.WebGLRenderTarget(width,height),gl=r.getContext()
    function draw(mat,read=true){
      sky.material=mat
      r.setRenderTarget(target);r.render(scene,camera)
      if(!read)return
      const rgba=new Uint8Array(width*height*4)
      r.readRenderTargetPixels(target,0,0,width,height,rgba)
      return rgba
    }
    function difference(a,b){
      let count=0,max=0
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(d){count++;max=Math.max(max,d)}
      }
      return {count,max}
    }
    const rows=[]
    for(const [name,y,storm,squall,deep=0,abyss=0] of [
      ['dry',80,[0,0,0,0],[0,0,0,0]],['wet-road',80,[0,.64,0,0],[0,0,0,0]],
      ['rain',80,[.84,.93,.33,.41],[0,0,.4,.74]],['snow',80,[0,.61,.52,.33],[.82,0,.4,.32]],
      ['low-city-control',18,[.84,.93,.33,.41],[0,0,.4,.74]],['lightning-control',80,[.84,.93,.33,.41],[0,.68,.4,.74]],
      ['reef-control',80,[.84,.93,.33,.41],[0,0,.4,.74],.7,.58]] ){
      camera.position.set(0,y,0);camera.lookAt(12,y-37,-180);sky.position.copy(camera.position)
      u.storm.value.fromArray(storm);u.squall.value.fromArray(squall);u.submerged.value=deep;u.abyss.value=abyss
      const a=draw(slow),b=draw(optimized),again=draw(slow),tagged=draw(marker)
      rows.push({name,viewport:[width,height],difference:difference(a,b),repeat:difference(a,again),
        shortcutPixels:difference(b,tagged).count,error:gl.getError(),draws:r.info.render.calls})
    }
    target.dispose();noise.dispose();optimized.dispose();slow.dispose();marker.dispose();sky.geometry.dispose();r.dispose()
    return rows
  })
  for(const row of rows){
    assert.deepEqual(row.difference,{count:0,max:0},row.name)
    assert.deepEqual(row.repeat,{count:0,max:0},row.name+' A/A')
    if(['wet-road','rain','snow'].includes(row.name))assert.ok(row.shortcutPixels>1000,row.name)
    else assert.equal(row.shortcutPixels,0,row.name)
    assert.equal(row.draws,1);assert.equal(row.error,0);console.log(JSON.stringify(row))
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
