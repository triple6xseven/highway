// Run with Node/Playwright from a checkout. Compare exact same-scene Open City frames.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Test the actual garage and chase frames. This is pixel/dispatched-work
// evidence, not a graphics execution-time or physical-device benchmark.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const photos=process.argv.find(arg=>arg.startsWith('--photos='))?.slice(9)
const server=await createServer({root,cacheDir:root+'.local/city-glow-vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const [url]=server.resolvedUrls.local
  const loopback='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[loopback,'--enable-gpu','--use-angle=d3d11']}:
    {args:[loopback,'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const errors=[]
  async function enter(device){
    const context=await browser.newContext({...device,deviceScaleFactor:1,serviceWorkers:'block'})
    await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.route('**/src/main.js*',async r=>{
      const response=await r.fetch()
      await r.fulfill({response,body:(await response.text())+
        '\nwindow.glowTest={world:()=>world,race:()=>race,goSpot,saved};\n'})
    })
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'high',muted:true,
        graphics:{adaptiveQuality:false,aa:'none',effects:'full',resolution:60},weather:'clear',smooth:true}))
    })
    const page=await context.newPage()
    page.setDefaultTimeout(75000)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text())){
      errors.push(m.text());console.error(m.text())
    }})
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    console.log('Ready:',device.userAgent?'mobile profile':'desktop')
    return {context,page}
  }

  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const {page}=await enter(phone)
  await page.locator('#city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const results=[]
  for(const [name,id,destination] of [['Glassline'],['Helios','orbital'],['Tape Beach','long'],
    ['Wrap seam','glass',{x:480,z:1075,altitude:0,azimuth:Math.PI}]]){
    const {pictures,...info}=await page.evaluate(({id,destination,takePhotos})=>{
      if(id)glowTest.goSpot(id,destination)
      const w=glowTest.world(),g=glowTest.race(),r=w.renderer,gl=r.getContext()
      const draw=r.renderBufferDirect
      const frame=()=>w.draw(g,false,'chase',0,0,true)
      frame();frame()
      const capture=(full,photo)=>{
        let glow
        r.renderBufferDirect=function(camera,scene,geometry,mat,object,...rest){
          const range=geometry.drawRange
          if(!object?.isPoints||geometry.index||!mat.vertexShader?.includes('gl_PointSize=clamp(scale*extent')||!Number.isFinite(range.count))
            return draw.call(this,camera,scene,geometry,mat,object,...rest)
          const {start,count}=range,all=geometry.attributes.position.count
          if(full)geometry.setDrawRange(0,all)
          glow={start:range.start,count:range.count,all}
          try{draw.call(this,camera,scene,geometry,mat,object,...rest)}
          finally{if(full)geometry.setDrawRange(start,count)}
        }
        try{
          frame()
          const {draws,triangles,lightFx}=w.report()
          const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return {pixels,stats:{draws,triangles,lightFx,glow},pic:photo?r.domElement.toDataURL():undefined}
        }finally{r.renderBufferDirect=draw}
      }
      const a=capture(true,takePhotos),b=capture(false,takePhotos),repeat=capture(true,false)
      let changed=0,unstable=0,maxDelta=0
      for(let i=0;i<a.pixels.length;i+=4){
        const delta=Math.max(Math.abs(a.pixels[i]-b.pixels[i]),Math.abs(a.pixels[i+1]-b.pixels[i+1]),Math.abs(a.pixels[i+2]-b.pixels[i+2]))
        if(delta){changed++;maxDelta=Math.max(maxDelta,delta)}
        if(a.pixels[i]!==repeat.pixels[i]||a.pixels[i+1]!==repeat.pixels[i+1]||a.pixels[i+2]!==repeat.pixels[i+2])unstable++
      }
      return {base:a.stats,trimmed:b.stats,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
        error:gl.getError(),changed,unstable,maxDelta,pictures:takePhotos?[a.pic,b.pic]:null}
    },{id,destination,takePhotos:!!photos})
    console.log(name,JSON.stringify(info))
    assert.equal(info.error,0)
    assert.equal(info.unstable,0,'Baseline A/A unstable at '+name)
    assert.equal(info.changed,0,'Pixel mismatch at '+name)
    assert(info.base.glow&&info.trimmed.glow,'Static glow path inactive or missing at '+name)
    assert.equal(info.base.draws,info.trimmed.draws)
    assert.equal(info.base.triangles,info.trimmed.triangles)
    assert.equal(info.base.glow.all,info.base.glow.count)
    assert(info.trimmed.glow.count<=info.base.glow.count)
    results.push(info)
    if(pictures)for(const [i,picture] of pictures.entries()){
      await writeFile(join(photos,name+'-'+['full','trimmed'][i]+'.png'),Buffer.from(picture.split(',')[1],'base64'))
    }
  }
  assert(results.slice(0,3).every(info=>info.trimmed.glow.count<.65*info.base.glow.count),'Expected meaningful vertex reduction off the seam')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
