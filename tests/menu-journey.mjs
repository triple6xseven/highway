// Run with: node tests/menu-journey.mjs (npm ci and Playwright Chromium installed).
// Use the real gamepad polling loop, with a deterministic standard controller.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[root,modules]}}})
let browser
try {
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},serviceWorkers:'block'})
  // Local app assets are served normally; discovery and public services are never contacted.
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'global',muted:true}))
    window.testPad={id:'Menu test controller',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]})
  })
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(url);await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function press(index){
    await page.evaluate(async i=>{
      const wait=()=>new Promise(requestAnimationFrame)
      const b=window.testPad.buttons[i]
      b.pressed=true;b.value=1;await wait();await wait()
      b.pressed=false;b.value=0;await wait();await wait()
    },index)
  }
  async function downFrom(selector){
    await page.locator(selector).focus()
    await press(13)
    assert.ok(await page.evaluate(selector=>{
      const el=document.activeElement
      return el!==document.body&&!el.matches(selector)&&!el.closest('details:not([open]) > :not(summary)')
    },selector),'D-pad Down should land on another visible control from '+selector)
  }
  await page.locator('#settings').click()
  assert.equal(await page.locator('#driveSetup').evaluate(e=>e.open),false)
  const city=page.locator('#citySetup'),summary=city.locator('summary')
  assert.equal(await city.evaluate(e=>e.open),false)
  assert.equal(await city.locator('button:visible').count(),0)
  assert.equal(await summary.textContent(),'City handling · Default')
  // Reach the closed disclosure from the preceding world control; A opens it,
  // then Down + A selects an actual City override without changing global handling.
  await page.locator('#route').focus()
  await press(13)
  assert.ok(await summary.evaluate(el=>el===document.activeElement))
  await press(0)
  assert.equal(await city.evaluate(e=>e.open),true)
  await press(13)
  assert.ok(await city.locator('[data-value=downhill]').evaluate(el=>el===document.activeElement))
  await press(0)
  assert.equal(await summary.textContent(),'City handling · Downhill')
  assert.equal(await city.locator('[data-value=downhill]').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#handlingMode [data-value=sport]').getAttribute('aria-pressed'),'true')
  await downFrom('#hotCity')
  await page.locator('#driveSetup > summary').click()
  const slider=page.locator('#analog-speedAssist')
  await slider.focus()
  const value=+(await slider.inputValue())
  await press(value===+await slider.getAttribute('max')?14:15)
  assert.notEqual(+(await slider.inputValue()),value,'An expanded setting should still respond')
  await page.locator('#viewTab').click()
  await downFrom('#quality [data-value="ultra"]')
  await page.locator('#close').click()
  assert.match(await page.locator('#rideHelp').textContent(),/Offline.*Solo/i)
  await page.locator('#downhill').click()
  assert.match(await page.locator('#summits header small').textContent(),/Offline.*Solo/i)
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).click()
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  const ride=await page.evaluate(()=>highwayReport())
  assert.equal(ride.course.name,'Foxfire Steps')
  assert.equal(ride.quickMode,'global','Keep the preferred network for when connectivity returns')
  assert.ok(!ride.openLAN)
  // A is both the menu-confirm button and the default physical throttle.
  // Resume must not turn the same held press into a new driving action.
  const confirm=down=>page.evaluate(pressed=>Object.assign(window.testPad.buttons[0],
    {pressed,value:Number(pressed)}),down)
  const frames=n=>page.evaluate(async count=>{
    while(count--)await new Promise(requestAnimationFrame)
  },n)
  await page.locator('#pause').click()
  await page.waitForFunction(()=>highwayReport().phase==='pause')
  await page.locator('#resume').focus()
  await confirm(true)
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  await frames(18)
  const resumed=await page.evaluate(()=>highwayReport())
  assert.equal(resumed.metres,ride.metres,'a held menu confirmation must not accelerate after Resume')
  await confirm(false)
  await frames(3)
  await confirm(true)
  await page.waitForFunction(s=>highwayReport().metres>s+.5,ride.metres)
  await confirm(false)
  assert.deepEqual(errors,[])
  console.log('Passed: controller navigation, offline Downhill entry, and release-to-drive after Resume')
}finally{
  await browser?.close()
  await server.close()
}
