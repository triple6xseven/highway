// Build first. Hold the real City chunk while the player switches to Downhill.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const gate=Promise.withResolvers()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const ctx=await browser.newContext({...phone,viewport:{width:544,height:252},deviceScaleFactor:1,serviceWorkers:'block'})
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.route(/\/assets\/view-[^/]+\.js$/,async r=>{await gate.promise;return r.continue()})
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:false,target:'30'}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(err.message))
  let stage='open menu'
  try{
    await p.goto(url)
    await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    const city=p.locator('#city')
    stage='wait for held City chunk'
    const waiting=p.waitForRequest(/\/assets\/view-[^/]+\.js$/)
    await city.tap()
    const request=await waiting
    assert(await city.isDisabled())
    assert.match(await city.locator('span').textContent(),/Preparing streets/)
    stage='open Downhill while City waits'
    await p.locator('#downhill').tap()
    assert(await p.locator('#summits').isVisible())
    assert(await city.isEnabled(),'Opening Downhill must re-enable the abandoned City button immediately')
    assert.doesNotMatch(await city.locator('span').textContent(),/Preparing streets/)
    stage='resolve the City chunk'
    const response=p.waitForResponse(r=>r.url()===request.url()&&r.ok())
    gate.resolve()
    assert.equal(await (await response).finished(),null)
    assert.equal(await p.evaluate(()=>highwayReport().phase),'menu')
    stage='launch Foxfire'
    await p.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
    await p.waitForFunction(()=>window.highwayReport?.().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
    await p.waitForFunction(()=>highwayReport().ticks>2)
    assert.equal(await p.evaluate(()=>highwayReport().course?.name),'Foxfire Steps')
    assert.deepEqual(errors,[])
    console.log('City preparation cancelled at the real Downhill picker; late City module did not replace Foxfire.')
  }catch(e){
    console.error('City launch switch:',stage,await p.evaluate(()=>window.highwayReport?.().phase).catch(()=>null))
    throw e
  }
}finally{gate.resolve();await ctx.close();await browser.close();await server.close()}
