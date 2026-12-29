// Production build, real service worker, actual original MP3 assets.
// No provider audio; block all non-local host resolution and requests.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--mute-audio','--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']})
  for(const mobile of [false,true]){
    const ctx=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1}:{viewport:{width:1024,height:768}})
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await ctx.routeWebSocket(/^wss?:\/\//,r=>r.close())
    await ctx.addInitScript(()=>{
      if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
        quickMode:'solo',quality:'eco',muted:true,radioPreset:'future-synth',track:'classic',levels:{music:100},effects:false
      }))
    })
    const p=await ctx.newPage(),errors=[]
    p.on('pageerror',e=>errors.push(String(e)))
    p.setDefaultTimeout(45000)
    await p.goto(url)
    await p.locator('#menuRadio').waitFor({state:'visible'})
    await p.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
    // Highway intentionally does not clients.claim(): reload only after
    // activation to adopt the atomically selected complete release.
    await p.reload()
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
    const paths=['ion-oversteer','vector-bloom','carbon-sideslip','blacktop-arc']
    const cached=await p.evaluate(async names=>{
      const result=[]
      for(const name of names){
        const r=await caches.match(new URL('./radio-original/'+name+'.mp3',document.baseURI))
        if(r)result.push({name,bytes:(await r.arrayBuffer()).byteLength})
      }
      return result
    },paths)
    assert.equal(cached.length,4)
    assert.equal(cached.reduce((n,r)=>n+r.bytes,0),3104914)
    await ctx.setOffline(true)
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
    await p.locator('#menuRadio').click()
    await p.locator('#toggleFM').click()
    await p.waitForFunction(()=>document.getElementById('radioStatus').textContent.includes('Ion Oversteer'))
    assert.match(await p.locator('#radioIdentity').textContent(),/PLAYLIST · ORIGINALS/)
    await p.locator('#radioPicker [data-id="drift-phonk"]').click()
    await p.waitForFunction(()=>document.getElementById('radioStatus').textContent.includes('Carbon Sideslip'))
    await p.locator('#menuRadio').click()
    assert.match(await p.locator('#radioIdentity').textContent(),/PLAYLIST · ORIGINALS/)
    await p.locator('#toggleFM').click()
    assert.match(await p.locator('#radioStatus').textContent(),/Muted/)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({mobile,actualBrowserOffline:true,cached,stations:['Future Synth','Drift Phonk'],stoppedOnMute:true}))
    await ctx.close()
  }
}finally{await browser?.close();await server.close()}
