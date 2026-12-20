// npm run build && node tests/city-relic-upgrade.mjs
// Upgrading an existing profile, not a physical phone test. Block all
// off-origin requests: this check must not submit scores or diagnostics.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'

const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({viewport:{width:960,height:540},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    if(localStorage.getItem('highway.reflex.r1')===null){
      localStorage.setItem('highway.reflex.r1','10'.repeat(25))
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        cityPark:{x:7,z:-141,altitude:0,azimuth:0,spot:'orbital',ridge:0,climb:0}}))
    }
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(addr)
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0,null,{timeout:60000})
  const read=()=>page.locator('#explorer span:first-child b').innerText()
  await ready()
  await page.locator('#partyInvite').click()
  assert.equal(await read(),'25 / 70')
  assert.equal(await page.evaluate(()=>localStorage.getItem('highway.reflex.r2')),null)
  await page.locator('#driverClose').click()
  await page.locator('#city').click()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await page.waitForFunction(()=>document.querySelector('#relicCount').textContent.includes('45 left'))
  await page.keyboard.down('ArrowUp')
  try{
    await page.waitForFunction(()=>localStorage.getItem('highway.reflex.r2')?.[60]==='1',null,{timeout:30000})
  }finally{await page.keyboard.up('ArrowUp')}
  await page.waitForFunction(()=>document.querySelector('#relicCount').textContent.includes('44 left'))
  await page.reload();await ready()
  await page.locator('#partyInvite').click()
  assert.equal(await read(),'26 / 70')
  assert.equal(await page.evaluate(()=>localStorage.getItem('highway.reflex.r1')),'10'.repeat(25))
  assert.deepEqual(errors,[])
  console.log('Lobby 25/70 → Solo City 45 left → drive and collect → 44 left → reload Lobby 26/70; original 50-bit save intact.')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
