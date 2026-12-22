// Real menu -> city and highway; never inject a pose into the simulation.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const out=process.env.CHASE_EVIDENCE??'.local/chase-camera';await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const base=server.resolvedUrls.local[0],origin=new URL(base).origin
const context=await browser.newContext({hasTouch:true,viewport:{width:896,height:414},deviceScaleFactor:.7,serviceWorkers:'block'});await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await context.routeWebSocket('**/*',s=>s.close())
await context.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:31,quality:'eco',view:'chase',smooth:false,handling:'sport',control:'touch',muted:true,weather:'clear',cityChallenges:false,graphics:{resolution:60,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30'}}))})
const p=await context.newPage(),errors=[];p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(String(e)))
const tap=id=>p.locator('#'+id).tap({force:true}),r=()=>p.evaluate(()=>{const q=window.highwayReport();return {speed:q.speed,camera:q.chaseCamera,draws:q.draws,lost:q.lost,view:q.view}})
try{
  await p.goto(base);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  for(const mode of ['arcade','city'].filter(id=>!process.env.CHASE_MODE||id===process.env.CHASE_MODE)){
    await tap(mode);await p.waitForFunction(()=>{const v=highwayReport();return v.phase==='drive'&&v.chaseCamera&&v.draws>0})
    const starting=await r();console.log(mode,'started',starting);await p.keyboard.down('w');await p.waitForFunction(()=>{const v=highwayReport();return v.speed>1.7&&v.chaseCamera?.boomOffset>.10});const acceleration=await r();await p.screenshot({path:out+'/'+mode+'-chase.png'});await p.keyboard.up('w');await p.keyboard.down('s');await p.waitForFunction(()=>{const v=highwayReport();return v.chaseCamera?.load<-.13||v.speed<.5});const braking=await r();await p.keyboard.up('s');
    assert(acceleration.camera.boomOffset>braking.camera.boomOffset);assert(!braking.lost);await tap('switchView');await p.waitForFunction(()=>{const v=highwayReport();return v.view!=='chase'&&!v.chaseCamera});console.log('PASS',mode,{starting,acceleration,braking});await tap('pause');await tap('cameraTab');await p.locator('#camera [data-value=chase]').tap({force:true});await tap('home');await p.waitForFunction(()=>highwayReport().phase==='menu')
  }
  assert.deepEqual(errors,[])
}catch(e){console.error(errors,await r().catch(()=>null));throw e}finally{await browser.close();await server.close()}
