// Actual driving HUD + radio picker in desktop, controller and small-phone
// layouts. No external streams, WebSocket, peer session or audible music.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import {stationArt} from '../src/station-art.js'
import {radioStations} from '../src/radio-stations.js'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const path=stationArt('ebsm').match(/<path d="([^"]+)"/)[1]
const cache=await mkdtemp(join(tmpdir(),'radio-brand-header-'))
const server=await createServer({root,cacheDir:cache,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,
  fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}}})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  for(const [kind,mobile,pad,sizes] of [['desktop',false,false,[[1920,1080]]],['gamepad',false,true,[[1366,768]]],['phone',true,false,[[896,414],[568,320],[414,896],[320,568]]]]){
    const context=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'}:
      {viewport:{width:1366,height:768},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    await context.addInitScript(pad=>{
      Object.defineProperty(navigator,'onLine',{value:true})
      const controller={index:0,id:'Wireless Controller',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
      Object.defineProperty(navigator,'getGamepads',{value:()=>pad?[controller]:[]})
      // The DOM, controller poll, view layout and input still run normally.
      // Avoid unnecessary software raster work while inspecting the HUD.
      for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(api)
        for(const m of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer'])
          if(typeof api.prototype[m]==='function')api.prototype[m]=()=>{}
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,effects:false,quality:'eco',
        radioPreset:'ebsm',stationLabel:true,control:'touch'}))
    },pad)
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000)
    await page.goto(url);await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await page.locator('#downhill').evaluate(e=>e.click())
    await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).evaluate(e=>e.click())
    await page.waitForFunction(()=>highwayReport().phase==='drive')
    if(pad)await page.waitForFunction(()=>document.documentElement.classList.contains('gamepad'))
    const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});await settle()
      const label=kind+'-'+w+'x'+h
      const art=await page.locator('#radioGesture').evaluate(el=>{
        const svg=[...el.querySelectorAll('svg')].find(x=>x.getBoundingClientRect().width>0)
        const b=el.getBoundingClientRect()
        return {d:svg?.querySelector('path')?.getAttribute('d'),hit:el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}
      })
      assert.deepEqual(art,{d:path,hit:true},label+' original station emblem')
      await page.locator('#radioGesture')[mobile?'tap':'click']()
      await page.locator('#radioPicker').waitFor({state:'visible'})
      await settle()
      const header=await page.locator('#radioPicker header').evaluate(el=>{
        const mark=el.querySelector('.fmBrandMark'),ref=document.querySelector('#stationChip .fmBrandMark')
        const logo=getComputedStyle(mark),old=getComputedStyle(ref),bounds=el.getBoundingClientRect()
        const rect=mark.getBoundingClientRect(),buttons=[...el.querySelectorAll('button')].map(b=>{
          const box=b.getBoundingClientRect();return {id:b.id,left:box.left,right:box.right,top:box.top,bottom:box.bottom,
            hit:b===document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)}
        })
        return {sameSun:logo.backgroundImage===old.backgroundImage&&logo.boxShadow===old.boxShadow,
          mark:[rect.width,rect.height],fits:rect.left>=bounds.left-1&&buttons.every(x=>x.left>=bounds.left-1&&x.right<=bounds.right+1),
          noOverlap:buttons[0].right<=buttons[1].left+1,buttons}
      })
      assert(header.sameSun&&header.mark.every(v=>v>=20)&&header.fits&&header.noOverlap&&header.buttons.every(x=>x.hit),JSON.stringify({label,header}))
      assert.deepEqual(await page.locator('#rideStations [data-id]').evaluateAll(nodes=>nodes.map(b=>b.dataset.id)),
        Object.keys(radioStations),label+' must offer all 23 live stations and 3 playlists in the real HUD')
      assert.equal(await page.locator('#rideStations [data-local-track]').count(),0)
      assert.equal(await page.locator('#rideStations [data-track]').count(),2)
      if(photos)await page.locator('#radioPicker').screenshot({path:join(photos,label+'-all.png')})
      await page.locator('#rideNightCircuit')[mobile?'tap':'click']();await settle()
      const filtered=await page.evaluate(()=>{
        const group=document.getElementById('rideStations'),buttons=[...group.children]
        const rendered=buttons.filter(b=>getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().width>0).sort((a,b)=>{
          const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.abs(x.top-y.top)>2?x.top-y.top:x.left-y.left
        })
        const bounds=group.getBoundingClientRect()
        const firstThreeAboveFold=rendered.slice(0,3).every(b=>{const box=b.getBoundingClientRect();return box.top>=bounds.top-1&&box.bottom<=bounds.bottom+1})
        return {ids:rendered.map(b=>b.dataset.id),firstThreeAboveFold,visibleHidden:buttons.filter(b=>b.hidden&&getComputedStyle(b).display!=='none').length,
          hidden:buttons.filter(b=>b.hidden).length,settings:document.getElementById('nightCircuit').getAttribute('aria-pressed')}
      })
      const expected=new Set(['ebsm','horrorsynth','darksynth','datawave','rekt','rektify','rektory','flux-techno'])
      assert.equal(filtered.ids.length,8,JSON.stringify({label,filtered}))
      assert.deepEqual(new Set(filtered.ids),expected)
      assert(filtered.hidden>0);assert.equal(filtered.visibleHidden,0);assert.equal(filtered.settings,'true')
      assert(filtered.firstThreeAboveFold,label+' should show the first real filtered stations without scrolling')
      if(photos)await page.locator('#radioPicker').screenshot({path:join(photos,label+'-night.png')})
      console.log(JSON.stringify({label,header,filtered}))
      await page.locator('#rideNightCircuit')[mobile?'tap':'click']()
      await page.locator('#radioPicker header [aria-label="Close radio stations"]')[mobile?'tap':'click']()
      await page.locator('#radioPicker').waitFor({state:'hidden'})
      await page.locator('#radioGestureSetting').evaluate(e=>e.click());await settle()
      assert.equal(await page.locator('#radioGesture').isVisible(),false,'Explicit hide-shortcut setting must stay hidden')
      await page.locator('#radioGestureSetting').evaluate(e=>e.click());await settle()
      assert.equal(await page.locator('#radioGesture').isVisible(),true)
    }
    assert.deepEqual(errors,[]);await context.close()
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
