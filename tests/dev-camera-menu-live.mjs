// Exercise the actual shipped menus and read submitted cameras from the game's telemetry.
// Run from repo root: CHROMIUM_EXECUTABLE=... CAMERA_LAB_EVIDENCE=/tmp/... node tests/dev-camera-menu-live.mjs
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {build,preview} from 'vite'
import {chromium} from 'playwright'
const out=await mkdtemp(join(tmpdir(),'camera-lab-build-')),evidence=process.env.CAMERA_LAB_EVIDENCE
let browser,server
try{
  if(evidence)await mkdir(evidence,{recursive:true})
  await build({logLevel:'error',build:{outDir:out,emptyOutDir:true}})
  server=await preview({configFile:false,base:'./',logLevel:'error',build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({viewport:{width:896,height:504},serviceWorkers:'block'})
  // No online room, streamed radio, hosted media, telemetry uploads or service worker.
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',view:'chase',
      handling:'sport',muted:true,music:false,effects:false,weather:'clear',
      graphics:{resolution:65,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30'}}))
  })
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const click=selector=>p.locator(selector).click()
  const selected=id=>'[data-dev-camera="'+id+'"]'
  const active=id=>p.waitForFunction(id=>{const q=highwayReport()
    return q.phase==='drive'&&q.draws>0&&!q.lost&&q.devCamera?.active&&q.devCamera.selected===id},id)
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await click('#settings')
  for(let i=0;i<9;i++)await click('#helpTab')
  assert.equal(await p.locator('#developerMenu').isVisible(),false)
  await click('#helpTab');assert.equal(await p.locator('#developerMenu').isVisible(),true)
  assert.equal(await p.locator('#rideLogPanel').evaluate(e=>e.open),true)
  const ids=await p.locator('#devCameraOptions button').evaluateAll(bs=>bs.map(b=>[b.dataset.devCamera,b.textContent]))
  assert.equal(ids.length,14)
  await click('#close');await click('#arcade');await p.waitForFunction(()=>highwayReport().phase==='drive')
  const results=[],poses=new Set()
  for(const [id,name] of ids){
    if(id!=='off'){
      await click('#pause');await click('#helpTab');await click(selected(id))
      assert.equal(await p.locator(selected(id)).getAttribute('aria-pressed'),'true')
      await click('#resume');await active(id)
    }
    const sample=await p.evaluate(()=>{const q=highwayReport();return {phase:q.phase,lost:q.lost,draws:q.draws,cam:q.devCamera}})
    assert.equal(sample.phase,'drive');assert.ok(sample.draws>0&&!sample.lost)
    if(id==='off')assert.equal(sample.cam.active,false)
    else{
      assert.ok([...sample.cam.pose.position,...sample.cam.pose.quaternion,sample.cam.pose.fov].every(Number.isFinite))
      poses.add(sample.cam.pose.position.map(n=>n.toFixed(2)).join(':'))
    }
    results.push({id,name,sample})
    if(evidence)await p.screenshot({path:join(evidence,id+'.jpg'),quality:83})
  }
  assert.equal(poses.size,13)
  await click('#pause');await click('#home');await p.waitForFunction(()=>highwayReport().phase==='menu')
  await click('#city');await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city)
  await click('#pause');await click('#helpTab');await click(selected('tele-chase'));await click('#resume');await active('tele-chase')
  await click('#switchView');await p.waitForFunction(()=>{const q=highwayReport();return q.devCamera.selected==='off'&&!q.devCamera.active})
  await click('#pause');await click('#helpTab');assert.equal(await p.locator(selected('off')).getAttribute('aria-pressed'),'true')
  assert.deepEqual(errors,[])
  if(evidence)await writeFile(join(evidence,'cameras.json'),JSON.stringify(results,null,2))
  console.log('Developer menu: Help 9 hidden / 10 visible with logs; 13 distinct finite Highway mounts; City mount, then original camera restored.')
}finally{await browser?.close();await server?.close();await rm(out,{recursive:true,force:true})}
