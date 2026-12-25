// Package entry point, genuine game controls and native analyzer, parked in
// Drive. All third-party media is blocked (an original in-game station).
import assert from 'node:assert/strict'
import {mkdtemp,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(process.argv.find(a=>a.startsWith('--photos='))?.slice(9)||await mkdtemp(join(tmpdir(),'bassline-parked-radio-')))
await mkdir(out,{recursive:true})
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser,ctx,page,stage='load'
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin,errors=[],media=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--autoplay-policy=no-user-gesture-required']})
  ctx=await browser.newContext({viewport:{width:896,height:504},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(r.request().resourceType()==='media'||u.pathname.endsWith('.mp3')){media.push(u.pathname);return r.abort()}return u.origin===origin&&r.request().method()==='GET'?r.continue():r.abort()})
  await ctx.routeWebSocket('**/*',r=>r.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',muted:false,music:true,effects:false,variant:0,levels:{music:100},stationLabel:true,radioPreset:'iron-circuit',smooth:false,quality:'high',view:'chase',handling:'sport',weather:'clear',showLeader:false,graphics:{target:'30',adaptiveQuality:false,resolution:80,effects:'full',shadows:'auto',reflections:'full'}}))
    window.nativeRadioProof={reads:0,active:0,peak:-120}
    const Native=window.AudioContext||window.webkitAudioContext,p=Native.prototype,create=p.createAnalyser
    p.createAnalyser=function(){const a=create.call(this),get=a.getFloatFrequencyData.bind(a);a.getFloatFrequencyData=function(out){get(out);let peak=-120;for(let i=1;i<out.length;i++)if(Number.isFinite(out[i]))peak=Math.max(peak,out[i]);window.nativeRadioProof.reads++;if(peak>-75)window.nativeRadioProof.active++;window.nativeRadioProof.peak=Math.max(window.nativeRadioProof.peak,peak)};return a}
  })
  page=await ctx.newPage();page.setDefaultTimeout(75000);page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const report=()=>page.evaluate(()=>highwayReport()),el=id=>page.locator('#'+id)
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:75000,polling:150})
  await page.goto(url);await wait(()=>window.highwayReport?.().phase==='menu')
  await el('downhill').click();await el('summits').locator('[data-side="1"]').click();await el('summits').locator('[data-route-id="ridge16"]').click()
  await wait(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Bassline Highway'&&highwayReport().draws>0)
  stage='route launched';console.log(stage,await page.evaluate(()=>({phase:highwayReport().phase,speed:highwayReport().speed,proof:window.nativeRadioProof,station:document.querySelector('#radioStationReadout strong')?.textContent,status:document.querySelector('#radioStatus')?.textContent})))
  assert.equal(await el('radioStationReadout').locator('strong').innerText(),'Iron Circuit')
  // Drive briefly using real input, then brake and stay in Drive; never use Pause.
  stage='driving';await page.keyboard.down('ArrowUp');await wait(()=>highwayReport().speed>3);await page.keyboard.up('ArrowUp')
  await wait(()=>window.nativeRadioProof.active>=2)
  stage='braking'
  await page.keyboard.down('ArrowDown');await wait(()=>highwayReport().speed<.35)
  // Brake is also reverse after stopping. Holding it during a slow
  // software-renderer screenshot can drive the car backward, not park it.
  await page.keyboard.up('ArrowDown');await page.keyboard.down('Space')
  await wait(()=>highwayReport().speed<.12)
  await page.waitForTimeout(400)
  const stopped=await report(),first=await page.evaluate(()=>({...window.nativeRadioProof}))
  await page.screenshot({path:join(out,'parked-a.png')});await page.waitForTimeout(1400)
  const second=await report();await page.screenshot({path:join(out,'parked-b.png')})
  const live=await page.evaluate(()=>({...window.nativeRadioProof}))
  assert.equal(stopped.phase,'drive');assert.equal(second.phase,'drive');assert(second.speed<.5&&Math.abs(second.metres-stopped.metres)<1.2,JSON.stringify({stopped:[stopped.metres,stopped.speed],second:[second.metres,second.speed]}))
  assert(live.active>first.active&&live.reads>first.reads,'actual song continues to feed analyser while stopped')
  // Muting in the driving radio picker releases the tap without switching phases.
  await el('radioGesture').click();await el('toggleFM').click();await el('radioPicker').getByRole('button',{name:'Close radio stations'}).click()
  await page.waitForTimeout(500);const off=await page.evaluate(()=>({...window.nativeRadioProof}));await page.waitForTimeout(600)
  const still=await page.evaluate(()=>({...window.nativeRadioProof}));assert.equal(still.reads,off.reads)
  await page.screenshot({path:join(out,'parked-muted.png')});assert.equal((await report()).phase,'drive')
  await page.keyboard.up('Space');assert.deepEqual(errors,[]);assert.deepEqual(media,[])
  console.log(JSON.stringify({build:stopped.build,station:'Iron Circuit',stopped:{s:stopped.metres,v:stopped.speed},after:{s:second.metres,v:second.speed},analysis:{first,live,off,still},out}))
}catch(e){console.error(stage,await page?.evaluate(()=>({report:window.highwayReport?.(),proof:window.nativeRadioProof,status:document.querySelector('#radioStatus')?.textContent,saved:JSON.parse(localStorage.getItem('highway.afterglow.v1')||'{}').radioPreset})).catch(()=>null));throw e}
finally{await ctx?.close();await browser?.close();await server.close()}
