// Build first; accepts the stock candidate and, optionally, a built pre-fix
// checkout in HIGHWAY_BASELINE_ROOT. --expanded checks the 1194×552
// iOS startup surface; add --drive to enter City at that size as well.
// Structural WebGL check, not a phone FPS test.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const expanded=process.argv.includes('--expanded')
const enterCity=!expanded||process.argv.includes('--drive')
const css=expanded?[1194,552]:[896,414]
const baseline=expanded?[2371,1096]:[1882,869]
const candidate=expanded?[2090,966]:[1568,725]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const {defaultBrowserType,screen,...device}=devices['iPhone 11 Pro Max landscape']
async function sample(root,expected){
  const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  const context=await browser.newContext({...device,viewport:{width:css[0],height:css[1]},deviceScaleFactor:3,serviceWorkers:'block'})
  try{
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort())
    await context.routeWebSocket('**/*',socket=>socket.close())
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'auto',graphics:{},quickMode:'solo',muted:true,showLeader:false}))
      // Make the adaptive input identical in both builds: the speed of a CI
      // software GPU must not change the surface under comparison.
      const frame=requestAnimationFrame.bind(window)
      let stamp,now=performance.now()
      window.requestAnimationFrame=cb=>frame(t=>{if(stamp!==t){now+=1000/60;stamp=t}cb(now)})
    })
    const page=await context.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.highwayReport?.().draws>0,null,{timeout:90000})
    if(enterCity){
      await page.locator('#city').tap({timeout:60000})
      await page.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&r.city&&r.draws>0},null,{timeout:150000})
    }
    const result=await page.evaluate(()=>{
      const r=highwayReport(),gl=document.getElementById('canvas').getContext('webgl2')
      return {build:r.build,phase:r.phase,quality:r.quality,css:[innerWidth,innerHeight],ratio:devicePixelRatio,
        physical:[gl.drawingBufferWidth,gl.drawingBufferHeight],reported:r.resolution,lost:gl.isContextLost(),draws:r.draws}
    })
    assert.deepEqual(errors,[]);assert.equal(result.quality,'auto');assert.equal(result.ratio,3)
    assert.equal(result.phase,enterCity?'drive':'menu')
    assert.equal(result.lost,false);assert.deepEqual(result.css,css);assert.deepEqual(result.physical,expected)
    assert.deepEqual(result.reported,expected);console.log(JSON.stringify(result))
    return result
  }finally{await context.close();await server.close()}
}
try{
  if(process.env.HIGHWAY_BASELINE_ROOT)await sample(process.env.HIGHWAY_BASELINE_ROOT,baseline)
  await sample(root,candidate)
}finally{await browser.close()}
