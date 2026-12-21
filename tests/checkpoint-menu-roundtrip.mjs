// Test the shipped application: create a real save through Pause, reload,
// and resume it. A checkpoint made from a bare constructor misses UI fields.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {checkpointKey,preferenceKey} from '../src/preferences.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  for(const [mode,button] of [['race','#start'],['arcade','#arcade']]){
    const context=await browser.newContext({viewport:{width:720,height:405},serviceWorkers:'block'})
    try{
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
      await context.routeWebSocket('**/*',socket=>socket.close())
      await context.addInitScript(key=>{
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',
          muted:true,handling:'classic',graphics:{adaptiveQuality:false,target:'30'}}))
      },preferenceKey)
      const page=await context.newPage(),errors=[]
      page.setDefaultTimeout(75000)
      page.on('pageerror',error=>errors.push(String(error)))
      const phase=value=>page.waitForFunction(v=>window.highwayReport?.().phase===v,value)
      await page.goto(url);await phase('menu')
      if(mode==='race')await page.locator('#events').click()
      await page.locator(button).click();await phase('drive')
      await page.keyboard.down('ArrowUp')
      try{await page.waitForFunction(()=>window.highwayReport().metres>3)}finally{await page.keyboard.up('ArrowUp')}
      await page.locator('#pause').click();await phase('pause')
      const row=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),checkpointKey)
      assert.equal(row.mode,mode);assert(row.state.player.s>3)
      assert.equal(Object.hasOwn(row.state,'lookBack'),false)
      await page.locator('#home').click();await phase('menu')
      assert(await page.locator('#continueRun').isVisible())
      // The old application persisted this transient Boolean in real saves.
      row.state.lookBack=true
      await page.evaluate(({key,json})=>localStorage.setItem(key,json),{key:checkpointKey,json:JSON.stringify(row)})
      await page.reload();await phase('menu')
      await page.locator('#continueRun').click();await phase('drive')
      const live=await page.evaluate(()=>{const r=highwayReport();return {distance:r.metres,rear:r.lookBack,lost:r.lost}})
      assert(live.distance>=row.state.player.s-.01);assert.equal(live.lost,false);assert.equal(live.rear,false)
      assert.deepEqual(errors,[])
      console.log(mode,'paused, returned home, reloaded a legacy mirror save and resumed at',live.distance.toFixed(2),'m')
    }finally{await context.close()}
  }
}finally{await browser?.close();await server.close()}
