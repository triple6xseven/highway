// Real City renderer, ordinary parking and a held acceleration input.
// The Vite fixture only counts renderer submissions; it never creates FX.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {liftCurtains,tapeWaterIslands} from '../src/city/waterfall-plan.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=await mkdtemp(join(tmpdir(),'highway-waterfall-'))
const observer={name:'observe-waterfall-batches',enforce:'pre',transform(code,id){
    if(!id.replaceAll('\\','/').endsWith('/src/city/view.js'))return
    const anchor='      const trafficRush='
    assert.equal(code.split(anchor).length,2)
    return code.replace(anchor,`
      const spray=scene.getObjectByName('city-waterfall-contact')
      if(spray&&!spray.userData.observed){
        spray.userData.observed=true
        spray.onAfterRender=()=>{
          const audit=window.waterfallAudit
          audit.draws++
          audit.first??={x:p.x,z:p.z}
          audit.instances=Math.max(audit.instances,spray.geometry.instanceCount)
        }
      }
      window.waterfallAudit.visible=!!spray?.visible
    `+anchor)
  }}
let browser,server
try{
  // Exercise the shipped chunk/GLSL compilation paths without timing a
  // dev-server import storm alongside the other browser jobs.
  await build({root,logLevel:'error',plugins:[observer],build:{outDir:dist}})
  server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
    build:{outDir:dist},preview:{host:'127.0.0.1',port:0,open:false}})
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  const [x,z,y,r]=tapeWaterIslands.at(-1),[a,b]=liftCurtains(x,y,z,r)[1]
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len
  const X=(a[0]+b[0])*.5-5*nx,Z=(a[2]+b[2])*.5-5*nz
  const cityPark={x:X,z:Z,azimuth:Math.atan2(nx,-nz),altitude:elevation(X,Z),spot:'long',ridge:0,climb:0}
  await context.addInitScript(cityPark=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
      muted:true,view:'chase',weather:'clear',variant:0,cityChallenges:false,control:'touch',
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off'},cityPark}))
    window.waterfallAudit={draws:0,instances:0,visible:false}
  },cityPark)
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:70})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  console.error('Waterfall fixture: initial WebGL draw')
  await page.locator('#city').tap()
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
  const before=await page.evaluate(()=>({game:highwayReport(),audit:{...waterfallAudit}}))
  assert(Math.hypot(before.game.city.x-X,before.game.city.z-Z)<.15)
  assert.deepEqual(before.audit,{draws:0,instances:0,visible:false},'At the approach there is no spray batch')
  console.error('Waterfall fixture: parked on approach')
  await page.keyboard.down('ArrowUp')
  let during
  try{
    await wait(()=>waterfallAudit.draws>0)
    during=await page.evaluate(()=>({game:highwayReport(),audit:{...waterfallAudit}}))
    const shot=process.env.WATERFALL_SHOT
    if(shot)await page.screenshot({path:shot,timeout:30000})
    await wait(z=>highwayReport().city.z>z&&waterfallAudit.visible===false,(a[2]+b[2])*.5+6)
  }finally{await page.keyboard.up('ArrowUp')}
  const after=await page.evaluate(()=>({game:highwayReport(),audit:{...waterfallAudit}}))
  assert(during.audit.instances>0&&during.audit.instances<=24)
  assert(during.audit.first.z>Z+1&&during.audit.first.z<(a[2]+b[2])*.5+3)
  assert.equal(after.audit.visible,false)
  assert.equal(after.game.hits,before.game.hits,'Visual water does not add a collision')
  assert.equal(after.game.warps,before.game.warps)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({before:before.audit,during:during.audit,after:after.audit,hits:after.game.hits}))
}finally{
  await browser?.close()
  if(server)await new Promise(resolve=>server.httpServer.close(resolve))
  await rm(dist,{recursive:true,force:true})
}
