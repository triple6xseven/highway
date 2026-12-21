import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// A same-document stress check of production navigation and GL residency.
// Longer runs: HIGHWAY_SOAK_ROUNDS=6 HIGHWAY_SOAK_SECONDS=60 node tests/thermal-ride-soak.mjs
// This is not a measurement of temperature or phone-wide memory.
const root=fileURLToPath(new URL('../',import.meta.url))
const rounds=Number(process.env.HIGHWAY_SOAK_ROUNDS??3),seconds=Number(process.env.HIGHWAY_SOAK_SECONDS??8)
assert(Number.isInteger(rounds)&&rounds>=2&&rounds<=12&&seconds>=3&&seconds<=180)
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',ws=>ws.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',view:'chase',
      control:'touch',muted:true,weather:'clear',cityChallenges:false,graphics:{adaptiveQuality:false,target:'30'}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(f,a)=>p.waitForFunction(f,a,{polling:100})
  const sample=label=>p.evaluate(label=>{
    const r=highwayReport()
    return {label,ticks:r.ticks,geometries:r.geometries,textures:r.textures,draws:r.draws,
      cityTiles:r.cityResident,cityBytes:r.cityStream?.liveBytes??0,passSections:r.passStream?.resident??0,
      fps:r.fps,p95:r.frameMs?.p95,resolution:r.resolution,lost:!!r.lost}
  },label)
  async function coast(label){
    const first=await sample(label+' start')
    await p.keyboard.down('ArrowUp')
    try{await p.waitForTimeout(seconds*1000)}
    finally{await p.keyboard.up('ArrowUp')}
    const last=await sample(label+' end')
    assert(last.ticks>first.ticks+30&&last.draws>0&&!last.lost)
    assert.deepEqual(last.resolution,first.resolution)
    console.log(JSON.stringify({first,last}))
    return last
  }
  async function home(){
    await tap('pause')
    await tap('home')
    await wait(()=>highwayReport().phase==='menu')
  }
  await p.goto(addr)
  await wait(()=>window.highwayReport?.().draws>0)
  const city=[],pass=[]
  for(let n=0;n<rounds;n++){
    await tap('city')
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
    city.push(await coast('City '+(n+1)))
    await home()
    await tap('downhill')
    await p.locator('#summits nav button[data-side="1"]').tap()
    await p.locator('#summits div button').filter({hasText:'Midnight Touge'}).tap()
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&r.course?.name==='Midnight Touge'&&r.passStream?.resident>0})
    pass.push(await coast('Downhill '+(n+1)))
    assert.equal(pass.at(-1).cityTiles,0,'standalone mountain retained City tile slots')
    assert.equal(pass.at(-1).cityBytes,0,'standalone mountain retained live City buffers')
    await home()
  }
  // Resource counts can vary with traffic/visibility. Bound growth rather
  // than requiring byte identity at different points in an open city.
  for(const rows of [city,pass]){
    const first=rows[0]
    for(const row of rows.slice(1)){
      assert(row.textures<=first.textures+8,'texture residency accumulated across trips')
      assert(row.geometries<=first.geometries+36,'geometry residency accumulated across trips')
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
