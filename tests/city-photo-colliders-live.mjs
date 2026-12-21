// npm run build && node tests/city-photo-colliders-live.mjs
// Reproduce the reported pillars through actual City entry and input, not a
// physics debug hook. Only the starting parking pose comes from the fixture.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {eastSupport} from './city-photo-collider-fixture.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const jsIssues=[]
let browser
try{
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  async function parked(x,z,azimuth,spot){
    const c=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
    await c.routeWebSocket('**/*',s=>s.close())
    await c.addInitScript(cityPark=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'standalone',{value:true})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
        muted:true,view:'chase',weather:'clear',variant:0,cityChallenges:false,control:'touch',
        graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off'},cityPark}))
    },{x,z,azimuth,altitude:elevation(x,z),spot,ridge:0,climb:0})
    const p=await c.newPage()
    p.setDefaultTimeout(45000)
    p.on('pageerror',error=>jsIssues.push(error.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))jsIssues.push(m.text())})
    await p.goto(url)
    await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    await p.locator('#city').tap()
    await p.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
    const r=await p.evaluate(()=>highwayReport())
    assert(Math.hypot(r.city.x-x,r.city.z-z)<.15,'fixture must really start at the expected legitimate approach')
    return {c,p,r}
  }
  async function driveToHit(p,before,safety){
    await p.keyboard.down('ArrowUp')
    try{
      const first=await p.waitForFunction(({hits,maxX})=>{
        const r=highwayReport()
        if(r.hits<=hits&&r.city.x<maxX)return null
        return {x:r.city.x,z:r.city.z,hits:r.hits,speed:r.speed,warps:r.warps}
      },{hits:before.hits,maxX:safety},{timeout:20000})
      return await first.jsonValue()
    }finally{await p.keyboard.up('ArrowUp')}
  }
  const gallery=await parked(482,304,Math.PI/2,'glass')
  try{
    const hit=await driveToHit(gallery.p,gallery.r,492)
    console.log('Glassline gallery approach',JSON.stringify(hit))
    assert.equal(hit.hits,gallery.r.hits+1)
    assert.equal(hit.warps,gallery.r.warps)
    assert(Math.abs(hit.z-304)<.15)
    assert(hit.x<489,'the car must touch the visible gold post before reaching the wall behind it')
  }finally{await gallery.c.close()}

  const shade=await parked(eastSupport.x,eastSupport.z,Math.PI/2,'long')
  try{
    const hit=await driveToHit(shade.p,shade.r,27.5)
    console.log('Tape Beach east shelter support',JSON.stringify(hit))
    assert.equal(hit.hits,shade.r.hits+1,'painted support must not pass through the car')
    assert.equal(hit.warps,shade.r.warps)
    assert(hit.x<24.5,'stop at the front support face, not behind it')
    assert(hit.z>=eastSupport.outer&&hit.z<eastSupport.inner,'contact stays beside the support, outside the adjacent bench lane')
  }finally{await shade.c.close()}

  const bay=await parked(20.9,567,Math.PI,'long')
  try{
    assert(await bay.p.locator('#angleMeter').isHidden(),'an idle City has no default drift readout')
    await bay.p.locator('#cityStop').tap()
    assert.equal(await bay.p.locator('#cityStarterAction').count(),0,'Explore no longer has a separate starter drive button')
    assert(await bay.p.locator('#mapView').isVisible())
    await bay.p.locator('#leaveMap').tap()
    await bay.p.keyboard.down('ArrowUp')
    try{await bay.p.waitForFunction(()=>highwayReport().city.z>581)}
    finally{await bay.p.keyboard.up('ArrowUp')}
    const crossed=await bay.p.evaluate(()=>highwayReport())
    assert.equal(crossed.hits,bay.r.hits,'the open seaside bay is not a solid enclosure')
    assert.equal(crossed.warps,bay.r.warps)
    console.log('Tape Beach open bay stayed driveable',JSON.stringify({x:crossed.city.x,z:crossed.city.z}))
  }finally{await bay.c.close()}
  assert.deepEqual(jsIssues,[])
}finally{
  await browser?.close()
  await server.close()
}
