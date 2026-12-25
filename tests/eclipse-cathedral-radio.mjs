// Production preference/UI smoke. All station transports are mocked;
// even the HTML media src setter cannot reach a third-party recording.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(args.root||fileURLToPath(new URL('../',import.meta.url)))
const route=args.route||'ridge15',name=({ridge15:'Eclipse Cathedral',ridge16:'Bassline Highway'})[route]
assert(name,'Expected a cosmic radio preset route')
const out=resolve(args.out||await mkdtemp(join(tmpdir(),'cathedral-radio-')))
await mkdir(out,{recursive:true})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser,context,p,stage='load'
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin,errors=[],outboundMedia=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  context=await browser.newContext({...phone,viewport:{width:667,height:375},screen:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url())
    if(req.resourceType()==='media'||u.pathname.endsWith('.mp3')){outboundMedia.push(u.pathname);return r.abort()}
    return u.origin===origin&&req.method()==='GET'?r.continue():r.abort()
  })
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'onLine',{value:true,configurable:true})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'solo',muted:true,music:true,backgroundMusic:false,effects:false,variant:0,levels:{music:0},stationLabel:true,
      quality:'eco',view:'chase',control:'touch',handling:'sport',weather:'clear',showLeader:false,
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
    const NativeWorker=window.Worker
    window.Worker=function(url,options){
      if(!String(url).includes('radio-worker'))return new NativeWorker(url,options)
      return {postMessage(){},terminate(){}}
    }
    window.EventSource=class{close(){}}
    const proto=HTMLMediaElement.prototype,native=Object.getOwnPropertyDescriptor(proto,'src')
    Object.defineProperty(proto,'src',{...native,set(value){
      if(!value||new URL(value,location.href).origin===location.origin)native.set.call(this,value)
    }})
    proto.play=()=>Promise.resolve()
  })
  p=await context.newPage()
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap(),read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:75000,polling:120})
  const phase=s=>wait(s=>window.highwayReport?.().phase===s,s)
  const hud=()=>el('radioStationReadout').locator('strong').innerText()
  const select=async()=>{
    await phase('menu');await tap('downhill')
    await el('summits').locator('[data-side="1"]').tap()
    await el('summits').locator('[data-route-id="'+route+'"]').tap()
    await wait(name=>window.highwayReport?.().course?.name===name&&highwayReport().phase==='drive'&&highwayReport().draws>0,name)
  }
  await p.goto(url);stage='cold start';await select()
  assert.equal(await hud(),'EBSM')
  await p.screenshot({path:join(out,'default-hud.png'),animations:'disabled'})
  stage='manual selection';await tap('pause');await phase('pause');await tap('soundTab')
  const remember=el('rememberRadio'),station=el('stations').locator('[data-id="horrorsynth"]')
  assert.equal(await remember.getAttribute('aria-pressed'),'false')
  await remember.tap()
  await station.tap()
  assert.equal(await remember.getAttribute('aria-pressed'),'true')
  assert.equal(await station.getAttribute('aria-pressed'),'true')
  assert.equal((await read()).radioPreset,'horrorsynth')
  await p.screenshot({path:join(out,'manual-sound.png'),animations:'disabled'})
  await tap('resume');await phase('drive');assert.equal(await hud(),'Horrorsynth')
  await tap('pause');await phase('pause');await tap('home');await phase('menu')
  stage='relaunch';await p.reload();await select();assert.equal(await hud(),'Horrorsynth')
  const actual=(await read()).radioPreset
  assert.equal(actual,'horrorsynth')
  await p.screenshot({path:join(out,'restored-hud.png'),animations:'disabled'})
  assert.deepEqual(errors,[]);assert.deepEqual(outboundMedia,[])
  const result={cold:'EBSM',manual:'Horrorsynth',restored:actual,route,externalMediaRequests:outboundMedia.length,errors}
  console.log(result);await writeFile(join(out,'radio.json'),JSON.stringify(result,null,2))
}catch(e){console.error(stage,await p?.evaluate(()=>({state:window.highwayReport?.()?.phase,dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id)})).catch(()=>null));throw e}
finally{await context?.close();await browser?.close();await server.close()}
