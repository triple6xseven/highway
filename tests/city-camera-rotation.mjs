// Build first; verify the real City pass returns to the same drive on rotation.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},serviceWorkers:'block'})
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',passCamera:true,
      graphics:{adaptiveQuality:false,target:'30'}}))
    localStorage.setItem('highway.city.explore1','ridge2')
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap(),report=()=>p.evaluate(()=>highwayReport())
  await p.goto(url)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await p.waitForFunction(()=>window.highwayReport?.().city&&highwayReport().phase==='drive')
  await tap('cityStop');await tap('passView')
  await el('passList').locator('button').filter({hasText:'Foxfire Steps'}).tap()
  await tap('passSummit')
  await p.waitForFunction(()=>highwayReport().city?.pass==='Foxfire Steps'&&highwayReport().passStream?.resident>0)
  await tap('pause')
  await p.waitForFunction(()=>highwayReport().phase==='pause')
  const baseline=await report()
  const snapshots=[]
  for(const [width,height] of [[896,414],[414,896],[896,414]]){
    await p.setViewportSize({width,height})
    await p.waitForFunction(l=>{const [w,h]=highwayReport().resolution;return (w>h)===l},width>height)
    const r=await report()
    assert.equal(r.phase,'pause')
    assert.equal(r.city.pass,'Foxfire Steps')
    assert.equal(r.city.climb,baseline.city.climb)
    assert.equal(r.view,'chase')
    assert(!r.lost)
    snapshots.push(r.resolution)
  }
  assert.deepEqual(snapshots[0],snapshots[2])
  const area=([w,h])=>w*h
  assert(Math.abs(area(snapshots[0])/area(snapshots[1])-1)<.03,'Rotating matched dimensions must keep the same pixel budget')
  await tap('resume')
  await p.keyboard.down('ArrowUp')
  try{await p.waitForFunction(climb=>highwayReport().phase==='drive'&&highwayReport().city?.climb<climb-5,baseline.city.climb)}
  finally{await p.keyboard.up('ArrowUp')}
  assert.deepEqual(errors,[])
  console.log('City / Foxfire Steps: stationary route and buffer survive rotation, then the same ride moves. '+JSON.stringify(snapshots))
}finally{await ctx.close();await browser.close();await server.close()}
