// Production HUD and layout proof, with music muted and every external
// request/peer connection blocked. Optional photographs are local only.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import {stationArt} from '../src/station-art.js'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const observation=process.argv.includes('--observe')
const expectedPath=stationArt('ebsm').match(/<path d="([^"]+)"/)[1]
const cache=await mkdtemp(join(tmpdir(),'radio-hud-icon-'))
const server=await createServer({root,cacheDir:cache,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,
  fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}}})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  for(const mobile of [false,true]){
    const context=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'}:
      {viewport:{width:1920,height:1080},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:true})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      // Keep game layout & real driving screen, skip costly software raster
      // submission: these photographs concern the actual HUD only.
      for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(api)
        for(const m of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer'])
          if(typeof api.prototype[m]==='function')api.prototype[m]=()=>{}
      // Absolute mute and no network/audio playback; the real badge will
      // report MUTED while its exact station-art path remains the same.
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,effects:false,quality:'eco',
        radioPreset:'ebsm',stationLabel:true,control:'touch'}))
    })
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(45000)
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await page.locator('#downhill').evaluate(e=>e.click())
    await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).evaluate(e=>e.click())
    await page.waitForFunction(()=>highwayReport().phase==='drive')
    const measure=()=>page.locator('#radioGesture').evaluate(el=>{
      const b=el.getBoundingClientRect()
      const visible=[...el.querySelectorAll('svg')].filter(s=>{
        const r=s.getBoundingClientRect()
        return r.width>0&&r.height>0&&getComputedStyle(s).visibility==='visible'
      })
      return {box:[b.x,b.y,b.width,b.height],class:el.className,text:el.innerText,paths:visible.map(s=>s.querySelector('path')?.getAttribute('d')),
        centerReachable:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}
    })
    const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    for(const [w,h] of mobile?[[896,414],[667,375],[568,320],[414,896],[320,568]]:[[1920,1080]]){
      await page.setViewportSize({width:w,height:h})
      await settle()
      const full=await measure()
      console.log(JSON.stringify({mobile,w,h,mode:'full',...full}))
      if(photos)await page.locator('#radioGesture').screenshot({path:join(photos,`${w}x${h}-full.png`)})
      if(!observation){assert.deepEqual(full.paths,[expectedPath]);assert(full.centerReachable)}
      // Existing user compact preference must retain its old hit rectangle,
      // but also show the exact current station art, not a generic ♪ icon.
      await page.locator('#radioStationName').evaluate(e=>e.click())
      await settle()
      const compact=await measure()
      console.log(JSON.stringify({mobile,w,h,mode:'compact',...compact}))
      if(photos)await page.locator('#radioGesture').screenshot({path:join(photos,`${w}x${h}-compact.png`)})
      if(!observation){
        assert.deepEqual(compact.paths,[expectedPath]);assert(compact.centerReachable)
        await page.locator('#radioGesture')[mobile?'tap':'click']()
        await page.locator('#radioPicker').waitFor({state:'visible'})
        await page.locator('#radioPicker [aria-label="Close radio stations"]').evaluate(e=>e.click())
      }
      await page.locator('#radioStationName').evaluate(e=>e.click())
      await settle()
    }
    assert.deepEqual(errors,[])
    await context.close()
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
