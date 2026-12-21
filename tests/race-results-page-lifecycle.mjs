import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {checkpoint} from '../src/checkpoint.js'
import {Race} from '../src/race.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:process.env.MEMORY_BASELINE_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const race=new Race(987)
  Object.assign(race.bots[0],{x:race.player.x,s:4.15})
  race.player.v=44
  const save=checkpoint(race)
  race.step(1/120)
  assert.equal(race.player.cause,'rival')
  assert(race.bots.every(b=>b.alive))
  const final=race.finish().map(b=>b.name)
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(save=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
    localStorage.setItem('highway.afterglow.v1.checkpoint',save)
    let hidden=false
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
    window.visibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))}
    window.waitFrames=n=>new Promise(resolve=>{
      function step(){if(--n)requestAnimationFrame(step);else resolve()}
      requestAnimationFrame(step)
    })
  },save)
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(addr)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function crash(persisted){
    await page.evaluate(persisted=>{
      const title=document.querySelector('#resultsTitle')
      const observer=new MutationObserver(()=>{
        if(title.textContent!=='Finishing…')return
        observer.disconnect()
        visibility(true)
        dispatchEvent(new PageTransitionEvent('pagehide',{persisted}))
        window.parked=true
      })
      observer.observe(title,{childList:true})
    },persisted)
    await page.locator('#continueRun').tap()
    await page.waitForFunction(()=>window.parked)
    await page.evaluate(()=>waitFrames(60)) // callbacks delivered despite controlled hide
    assert.equal(await page.locator('#resultsTitle').textContent(),'Finishing…','Background bots completed a hidden results screen')
  }
  await crash(true)
  await page.evaluate(async()=>{
    visibility(false) // A visible event cannot revive a frozen document.
    await waitFrames(30)
  })
  assert.equal(await page.locator('#resultsTitle').textContent(),'Finishing…')
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
  await page.waitForFunction(()=>document.querySelector('#resultsTitle').textContent!=='Finishing…')
  const rows=await page.locator('#standings > *').evaluateAll(nodes=>nodes.map(el=>el.firstChild.textContent.trim().slice(2).trim()))
  assert.deepEqual(rows,final)
  await page.reload()
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await crash(false)
  await page.evaluate(async()=>{
    visibility(false)
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    await waitFrames(30)
  })
  assert.equal(await page.locator('#resultsTitle').textContent(),'Finishing…','Terminal departure revived results')
  assert.deepEqual(errors,[])
  console.log('Continue → rival crash: hidden, BFCache and terminal results inert across 180 delivered callbacks; restored visible ranks agree with deterministic finish:',final.join(', '))
}finally{await browser?.close();await server.close()}
