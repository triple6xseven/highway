// Optional real, moving chase check; normal full-DPR rotation CI stays independent.
// Build first; CAMERA_ROOT may point at an integrated build, CAMERA_EVIDENCE saves the frames.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=process.env.CAMERA_ROOT?resolve(process.env.CAMERA_ROOT):fileURLToPath(new URL('../',import.meta.url))
const evidence=process.env.CAMERA_EVIDENCE
if(evidence)await mkdir(evidence,{recursive:true})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',smooth:false,control:'touch',handling:'sport',weather:'clear',passCamera:true,
      graphics:{resolution:60,saver:true,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30'}}))
    localStorage.setItem('highway.city.explore1','ridge2')
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap(),report=()=>p.evaluate(()=>highwayReport())
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await p.waitForFunction(()=>window.highwayReport?.().city&&highwayReport().phase==='drive',null,{timeout:150000})
  console.log('Entered City')
  await p.waitForFunction(()=>highwayReport().chaseCamera&&!highwayReport().lost)
  if(evidence)await p.screenshot({path:evidence+'/city-chase.png'})
  await tap('cityStop');await tap('passView')
  await el('passList').locator('button').filter({hasText:'Foxfire Steps'}).tap()
  await tap('passSummit')
  await p.waitForFunction(()=>highwayReport().city?.pass==='Foxfire Steps'&&highwayReport().passStream?.resident>0)
  const summit=await report()
  await p.keyboard.down('ArrowUp')
  let moving
  try{
    await p.waitForFunction(peak=>{const r=highwayReport();return r.speed>12&&r.chaseCamera&&r.city?.climb<peak-5},summit.city.climb)
    moving=await report()
  }finally{await p.keyboard.up('ArrowUp')}
  assert(!moving.lost&&moving.draws>0)
  if(evidence)await p.screenshot({path:evidence+'/pass-landscape.png'})
  await p.setViewportSize({width:390,height:844})
  await p.waitForFunction(()=>{const r=highwayReport();return r.resolution[0]<r.resolution[1]&&r.chaseCamera&&r.phase==='drive'&&r.city?.pass==='Foxfire Steps'})
  if(evidence)await p.screenshot({path:evidence+'/pass-portrait.png'})
  console.log('Live downhill Chase:',{speedKmh:Math.round(moving.speed*3.6),fov:moving.chaseCamera.fov,draws:moving.draws})
  assert.deepEqual(errors,[])
  console.log('Moving Foxfire Steps Chase retained its route after landscape → portrait rotation.')
}finally{await ctx.close();await browser.close();await server.close()}
