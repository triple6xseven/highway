// Run through the actual Open City on Chromium: node tests/city-street-glow-render.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/city-street-glow-vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  const loopback='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[loopback,'--enable-gpu','--use-angle=d3d11']}:
    {args:[loopback,'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.route('**/src/main.js*',async r=>{
    const response=await r.fetch()
    await r.fulfill({response,body:(await response.text())+
      '\nwindow.streetGlowTest={world:()=>world,race:()=>race,goSpot,saved};\n'})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'ultra',muted:true,
      graphics:{adaptiveQuality:false,aa:'none',effects:'full',resolution:60},weather:'clear',smooth:true}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const results=[]
  for(const [name,id,destination,rear,damage] of [
    ['Glassline'],['Helios','orbital'],['Night Basilica','keep'],
    ['Tape Beach','long'],['X seam','glass',{x:1079.6,z:0,altitude:0,azimuth:Math.PI*.5},true],
    ['Z seam','glass',{x:120,z:-1079.7,altitude:0,azimuth:0}],['Glassline lamp impact','glass',null,false,true]
  ]){
    const info=await page.evaluate(async({id,destination,rear,damage})=>{
      const qa=window.streetGlowTest
      if(id)qa.goSpot(id,destination)
      const w=qa.world(),g=qa.race(),r=w.renderer,gl=r.getContext()
      g.lookBack=!!rear
      if(damage){
        const {sites}=await import('/src/city/street-plan.js')
        const {wrap}=await import('/src/city/grid.js')
        const p=g.player
        const local=sites.filter(o=>o.kind==='lamp').map(o=>[o,
          wrap(o.x-p.x)**2+wrap(o.z-p.z)**2]).filter(([,d])=>d>64&&d<8100).sort((a,b)=>a[1]-b[1])[0]
        if(!local)throw Error('Missing local damage fixture')
        g.streets.active.set(local[0].id,{at:g.time-.1,vx:12,vz:3})
      }
      const draw=r.renderBufferDirect,old=new WeakMap()
      const frame=()=>w.draw(g,false,'chase',0,0,true,false,false,!!rear)
      frame();frame()
      const capture=full=>{
        let points
        r.renderBufferDirect=function(camera,scene,geometry,mat,object,...rest){
          if(!object?.isPoints||!geometry.index||!mat.vertexShader?.includes('gl_PointSize=clamp(scale*extent'))
            return draw.call(this,camera,scene,geometry,mat,object,...rest)
          const all=geometry.attributes.position.count
          points={all,rows:geometry.drawRange.count}
          const before=r.info.render.points
          // Shared attribute bytes, unchanged shader and original array order.
          // Render the exact old unindexed stream from this live scene.
          let original=old.get(geometry)
          if(full&&!original){
            original=new geometry.constructor()
            for(const [name,attribute] of Object.entries(geometry.attributes))original.setAttribute(name,attribute)
            original.setDrawRange(0,all)
            old.set(geometry,original)
          }
          const result=draw.call(this,camera,scene,full?original:geometry,mat,object,...rest)
          points.submitted=r.info.render.points-before
          return result
        }
        try{
          frame()
          const {draws,triangles,lightFx}=w.report()
          const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return {pixels,stats:{draws,triangles,lightFx,points}}
        }finally{r.renderBufferDirect=draw}
      }
      const a=capture(true),b=capture(false),again=capture(true)
      let changed=0,unstable=0,maxDelta=0
      for(let i=0;i<a.pixels.length;i+=4){
        const delta=Math.max(Math.abs(a.pixels[i]-b.pixels[i]),Math.abs(a.pixels[i+1]-b.pixels[i+1]),Math.abs(a.pixels[i+2]-b.pixels[i+2]))
        if(delta){changed++;maxDelta=Math.max(maxDelta,delta)}
        if(a.pixels[i]!==again.pixels[i]||a.pixels[i+1]!==again.pixels[i+1]||a.pixels[i+2]!==again.pixels[i+2])unstable++
      }
      return {base:a.stats,trimmed:b.stats,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
        error:gl.getError(),changed,unstable,maxDelta}
    },{id,destination,rear,damage})
    console.log(name,JSON.stringify(info))
    assert.equal(info.error,0)
    assert.equal(info.unstable,0,'Baseline A/A unstable at '+name)
    assert.equal(info.changed,0,'RGB mismatch at '+name)
    assert(info.base.points&&info.trimmed.points,'Street glow draw missing at '+name)
    assert.equal(info.base.draws,info.trimmed.draws,'Patch must not introduce a draw')
    assert.equal(info.base.triangles,info.trimmed.triangles,'Unrelated meshes must match')
    assert.equal(info.base.points.submitted,info.base.points.all,'A really submits the old full buffer')
    assert.equal(info.trimmed.points.submitted,info.trimmed.points.rows,'B really submits the compact index')
    assert(info.trimmed.points.rows<.22*info.base.points.all,'Expected many invisible glow points removed')
    results.push(info)
  }
  assert.equal(results.length,7)
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
