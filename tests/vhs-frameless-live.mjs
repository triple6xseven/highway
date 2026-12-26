// Actual packaged Highway: independent saved View VHS, no external traffic.
// First npm run build; optionally export VHS_SCREENSHOTS=directory.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const screenshots=process.env.VHS_SCREENSHOTS
if(screenshots)await mkdir(screenshots,{recursive:true})
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    if(localStorage.getItem('highway.afterglow.v1')===null)localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',smooth:true,muted:true,graphics:{resolution:85,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30'}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(50000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  const click=id=>p.locator('#'+id).click()
  const state=(phase,title,ride)=>p.waitForFunction(([phase,title,ride])=>{
    const q=window.highwayReport?.()
    return q?.phase===phase&&q.draws>0&&q.titleTapeActive===title&&q.rideTapeActive===ride
  },[phase,title,ride])
  const sample=async name=>{
    await p.waitForFunction(()=>{const q=window.highwayReport?.(),r=q?.resolution;return r&&((r[0]>r[1])===(innerWidth>innerHeight))})
    if(screenshots)await p.screenshot({path:screenshots+'/'+name+'.png'})
  }
  const demo=p.locator('#menuVhs'),rideVhs=p.locator('#opticsOptions [data-experimental=rideVhs]')
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  await p.goto(url);await state('menu',false,false)
  for(const [name,width,height] of [['wide',896,414],['portrait',390,844]]){
    await p.setViewportSize({width,height});await state('menu',false,false);await sample(name+'-title-stock')
    await demo.click();await state('menu',true,false);await sample(name+'-title-vhs')
    await demo.click();await state('menu',false,false)
  }
  await p.setViewportSize({width:896,height:414})
  await click('settings');await click('viewTab');assert.equal(await rideVhs.getAttribute('aria-pressed'),'false')
  // The View switch cannot activate title VHS, independently of PC.
  await rideVhs.click();assert.equal(await rideVhs.getAttribute('aria-pressed'),'true')
  assert.equal((await saved()).graphics.experimental.rideVhs,true)
  await p.keyboard.press('Escape');await state('menu',false,false)
  await demo.click();await state('menu',true,false)
  await click('arcade');await state('drive',false,true);await sample('wide-ride-vhs')
  await p.setViewportSize({width:390,height:844});await state('drive',false,true);await sample('portrait-ride-vhs')
  await click('pause');await click('viewTab');assert.equal(await rideVhs.getAttribute('aria-pressed'),'true')
  await rideVhs.click();await click('resume');await state('drive',false,false);await sample('portrait-ride-stock')
  await p.setViewportSize({width:896,height:414});await state('drive',false,false);await sample('wide-ride-stock')
  // Exercise OFF -> ON again without touching the title setting.
  await click('pause');await click('viewTab');await rideVhs.click();await click('resume');await state('drive',false,true)
  await click('pause');await click('home');const confirm=p.locator('dialog[open] button').filter({hasText:/exit|leave|confirm/i})
  if(await confirm.count()&&await confirm.first().isVisible())await confirm.first().click()
  await state('menu',true,false);assert.equal((await saved()).menuVhs,true)
  await p.reload();await state('menu',true,false);await click('settings');await click('viewTab');assert.equal(await rideVhs.getAttribute('aria-pressed'),'true')
  await p.keyboard.press('Escape');await state('menu',true,false)
  await demo.click();await state('menu',false,false);assert.equal((await saved()).graphics.experimental.rideVhs,true)
  await click('city');await state('drive',false,true);await sample('wide-city-vhs')
  assert.deepEqual(errors,[])
  console.log('Both orientations, independent title/ride toggles, View persistence and reload, menu→highway→menu→city, no WebGL/page errors.')
}finally{await browser?.close();await server.close()}
