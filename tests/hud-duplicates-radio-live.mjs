// A cloned radio is a real swipe surface, not a second station state owner.
// Tests use muted deterministic receiver and never access external media.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await ctx.route('**/*',r=>{
    const url=r.request().url()
    if(url===origin+'/hud-copy-radio-fixture')return r.fulfill({contentType:'text/html',body:`
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/tuner.css"><link rel="stylesheet" href="/src/analog.css">
      <style>#hud{touch-action:none;width:100vw;height:100vh}#hud [data-hud-action]{pointer-events:auto!important}#hud [data-hud-action]>*{pointer-events:none}</style>
      <div id="options"><button id="nightCircuit" aria-pressed="false"></button><button id="rememberRadio"></button><div id="stations"></div></div>
      <main id="hud">
        <button id="radioGesture"><span class="fmSlide">‹ ♪ ›</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
        <section id="radioPicker" hidden>
          <header><button id="rideNightCircuit" aria-pressed="false">Night Circuit</button><button aria-label="Close radio stations">Close</button></header>
          <div id="receiver"><div id="radioArt"></div><div id="radioIdentity"><span></span><b></b><small></small></div>
            <div class="tuner"><button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button></div>
          </div><div id="rideStations"></div>
        </section><div id="radioCard" hidden><b></b><span></span></div>
      </main>
      <p id="radioStatus"></p><button id="radioGestureSetting"></button><button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`})
    return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await page.goto(origin+'/hud-copy-radio-fixture')
  await page.evaluate(async()=>{
    const {installStreams}=await import('/src/streams.js')
    const {createHudCopies}=await import('/src/hud-control-instances.js')
    Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
    HTMLMediaElement.prototype.play=()=>{throw Error('Muted receiver must not play external music')}
    HTMLMediaElement.prototype.pause=HTMLMediaElement.prototype.load=function(){}
    const saved={station:'chillsynth',muted:true,track:'afterglow',effects:false,levels:{music:1}}
    let streams
    const sync=()=>streams.update('drive')
    streams=installStreams({saved,sync,save(){},radio:{unlock(){},listen(){},setPageSound(){},close(){},set(){},setTrack(){},setMenuMusic(){}},notify(){}})
    sync()
    const get=id=>document.getElementById(id)
    const copies=createHudCopies(get('hud'),get),row={'radioGesture--copy-1':[.3,.5]}
    window.applyAlias=on=>{
      for(const b of copies.sync(on?row:{},()=>{})){
        b.style.setProperty('--control-x','200px')
        b.style.setProperty('--control-y','175px')
      }
    }
    window.radioTest={saved,streams,sync}
    applyAlias(true)
  })
  const dial=page.locator('#radioGesture'),copy=page.locator('#radioGesture--copy-1')
  await copy.waitFor()
  const station=()=>page.evaluate(()=>radioTest.saved.station)
  const reset=()=>page.evaluate(()=>{radioTest.saved.station='chillsynth';radioTest.sync()})
  const session=await ctx.newCDPSession(page)
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  async function beginMove(node){
    const b=await node.boundingBox()
    assert(b&&b.width>40)
    const start={id:81,x:b.x+b.width/2,y:b.y+b.height/2}
    assert(await node.evaluate((n,p)=>n.contains(document.elementFromPoint(p.x,p.y)),start),'independent alias hitbox')
    await touch('touchStart',start)
    await touch('touchMove',{...start,x:start.x-42})
    assert.equal(await node.getAttribute('data-swipe'),'left')
  }
  await beginMove(dial)
  await touch('touchEnd')
  const expected=await station()
  assert.notEqual(expected,'chillsynth')
  await reset()
  await beginMove(copy)
  await touch('touchEnd')
  assert.equal(await station(),expected,'same shared station step from actual cloned touch')
  await reset()
  await beginMove(copy)
  await page.evaluate(()=>applyAlias(false))
  await touch('touchEnd')
  assert.equal(await station(),'chillsynth','removed radio cannot finish stale swipe')
  await page.evaluate(()=>applyAlias(true))
  await beginMove(copy)
  await touch('touchCancel')
  assert.equal(await station(),'chillsynth')
  assert.equal(await copy.getAttribute('data-swipe'),null)
  await copy.tap()
  assert(await page.locator('#radioPicker').isVisible(),'tap copied dial opens the actual receiver')
  assert.deepEqual(errors,[])
  console.log('HUD_COPY_RADIO_PASS original and alias same station step; removed/canceled swipe retired; copied tap opens shared receiver; muted')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
