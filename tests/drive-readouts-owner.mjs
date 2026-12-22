// npm run build && node tests/drive-readouts-owner.mjs [packaged checkout]
// Weak probes only: do not expose rides, inject a simulation, or retain targets.
// GC checks ownership after exiting, not physical memory returned to the OS.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=process.argv[2]||fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
    // Observes only the Time Attack's six-minute, five-byte/tick input tape.
    const probes=[]
    window.Uint8Array=new Proxy(Uint8Array,{construct(target,args,ctor){
      const tape=Reflect.construct(target,args,ctor)
      if(args.length===1&&args[0]===120*360*5)probes.push(new WeakRef(tape))
      return tape
    }})
    window.auditTapes=()=>probes.map(ref=>ref.deref()?.byteLength??0)
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>errors.push(e.message))
  const cdp=await context.newCDPSession(page)
  await page.goto(url)
  const wait=phase=>page.waitForFunction(p=>window.highwayReport?.().phase===p,phase)
  const tap=selector=>page.locator(selector).tap()
  const collect=async()=>{await cdp.send('HeapProfiler.collectGarbage');return page.evaluate(()=>auditTapes())}
  await wait('menu')
  for(let i=0;i<2;i++){
    await tap('#events');await tap('#tougeEvents')
    await tap('#passEvents [data-event="attack"]');await tap('#startPass')
    await wait('drive')
    assert.deepEqual(await collect(),[...Array(i).fill(0),216000])
    await tap('#pause');await wait('pause')
    // A real pause must keep the original tape, including after a resume.
    assert.deepEqual(await collect(),[...Array(i).fill(0),216000])
    await tap('#resume');await wait('drive')
    await tap('#pause');await tap('#home')
    await wait('touge');await tap('#leavePass');await tap('#leaveEvents');await wait('menu')
    const tapes=await collect()
    console.log(JSON.stringify({cycle:i+1,phase:'menu',tapes}))
    assert.deepEqual(tapes,Array(i+1).fill(0),'Home still strongly references a departed Time Attack input tape')
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
