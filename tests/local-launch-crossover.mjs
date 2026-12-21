// Build first. Exercise both orders using the production menu and delayed
// JavaScript chunks, with no public network, workers, or saved drive.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
  const splitChunk=/\/assets\/split-screen-[^/]+\.js$/,cityChunk=/\/assets\/view-[^/]+\.js$/
  for(const [old,next,chunk,newChunk] of [['splitStart','city',splitChunk,cityChunk],['city','splitStart',cityChunk,splitChunk]]){
    const ctx=await browser.newContext({viewport:{width:900,height:560},serviceWorkers:'block'})
    const gate=Promise.withResolvers(),nextGate=Promise.withResolvers(),received=Promise.withResolvers()
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
      await ctx.route(chunk,async route=>{received.resolve(route.request().url());await gate.promise;await route.continue()})
      await ctx.route(newChunk,async route=>{await nextGate.promise;await route.continue()})
      await ctx.routeWebSocket('**/*',socket=>socket.close())
      await ctx.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
          control:'touch',split:{pads:[-1,-1],usePads:false},graphics:{adaptiveQuality:false,target:'30'}}))
      })
      const page=await ctx.newPage(),errors=[]
      page.setDefaultTimeout(75000)
      page.on('pageerror',error=>errors.push(error.message))
      console.log('Load menu for '+old+' -> '+next)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>window.highwayReport?.().draws>0)
      const first=page.locator('#'+old),second=page.locator('#'+next)
      console.log('Hold '+old+' asset')
      await first.click()
      const routeURL=await Promise.race([received.promise,page.waitForTimeout(12000).then(()=>{throw Error('Missing deferred request for '+old)})])
      assert.equal(await first.isDisabled(),true,'First input still owns the menu before a second selection')
      console.log('Select '+next+' while the previous asset is held')
      await second.click()
      assert.equal(await first.isEnabled(),true,'The new selection releases the old button even before its chunk arrives')
      assert.equal(await second.isDisabled(),true,'The new selection is still pending')
      const delivered=page.waitForResponse(r=>r.url()===routeURL&&r.ok())
      gate.resolve()
      assert.equal(await (await delivered).finished(),null)
      nextGate.resolve()
      if(next==='city'){
        await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city)
        assert.equal(await page.locator('#twoUp').count(),0,'The older Split cannot cover the City drive')
      }else{
        await page.locator('#twoUp[data-phase="setup"]').waitFor()
        await page.waitForFunction(()=>highwayReport().phase==='split'&&highwayReport().split?.screens.every(s=>s.draws>0))
        assert.equal(await page.evaluate(()=>!!highwayReport().city),false,'The older City cannot replace Split')
      }
      assert.deepEqual(errors,[])
      console.log(old+' -> '+next+': newest menu intent won after late JavaScript load.')
    }finally{gate.resolve();nextGate.resolve();await ctx.close()}
  }
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve))}
