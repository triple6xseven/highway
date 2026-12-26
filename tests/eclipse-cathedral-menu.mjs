// Run against the integrated dist: zero network game writes, no diagnostics
// modifying gameplay. Real touch on the picker, City map and pedals.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(args.root||fileURLToPath(new URL('../',import.meta.url)))
const out=resolve(args.out||await mkdtemp(join(tmpdir(),'cathedral-menu-'))),route='Eclipse Cathedral'
await mkdir(out,{recursive:true})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser,ctx,page,stage='load'
const point=s=>{stage=s;console.log('Eclipse UI: '+s)}
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin,errors=[],writes=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  ctx=await browser.newContext({...phone,viewport:{width:667,height:375},screen:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url())
    if(req.method()!=='GET')writes.push(req.method()+' '+u.pathname)
    if(u.origin!==origin||req.method()!=='GET'||req.resourceType()==='media')return r.abort()
    return r.continue()
  })
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,
    quality:'eco',view:'chase',control:'touch',handling:'sport',weather:'clear',variant:0,showLeader:false,
    graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))})
  page=await ctx.newPage();page.setDefaultTimeout(75000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('response',r=>{if(r.status()>=400)console.error(r.status(),new URL(r.url()).pathname)})
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap(),report=()=>page.evaluate(()=>highwayReport())
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:75000,polling:150})
  const phase=s=>wait(s=>window.highwayReport?.().phase===s,s)
  const mapDrive=()=>wait(()=>{const r=window.highwayReport?.();return r?.phase==='drive'&&!!r.city&&r.draws>0})
  const passDrive=()=>wait(name=>{const r=window.highwayReport?.();return r?.phase==='drive'&&r.course?.name===name&&r.course.direction===1&&r.draws>0},route)
  const shot=id=>page.screenshot({path:join(out,id+'.png'),animations:'disabled',timeout:45000})
  const sample=r=>({build:r.build,phase:r.phase,course:r.course?.name,index:r.descent?.index,metres:r.metres,city:r.city&&{x:r.city.x,z:r.city.z},draws:r.draws,triangles:r.triangles})
  point('load');await page.goto(url);console.log('Loaded',await page.title(),new URL(page.url()).pathname);await phase('menu')
  point('downhill picker');await tap('downhill')
  const rows=el('summits').locator('div button'),choice=rows.filter({hasText:route})
  assert.equal(await choice.count(),1)
  await el('summits').locator('nav [data-side="1"]').tap()
  await choice.scrollIntoViewIfNeeded();await shot('downhill-card')
  await choice.tap();await passDrive()
  point('trusted gas');const start=await report()
  assert.equal(start.descent?.index,15);assert.equal(start.city,null)
  const touch=await ctx.newCDPSession(page)
  async function gasUntil(fn,arg){
    const gas=await el('gas').boundingBox();assert.ok(gas)
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
    try{await wait(fn,arg)}
    finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  await gasUntil(d=>{const r=highwayReport();return r.metres>d+8&&r.physics.throttle>.05},start.metres)
  const moved=await report();assert.equal(moved.hits,start.hits)
  await tap('pause');await phase('pause');await tap('home');await phase('menu')
  point('home to City');await tap('city');await mapDrive();const parked=await report()
  point('map standalone list');await tap('cityStop');await tap('passView');await tap('soloDescentScope')
  const card=el('soloDescentList').getByRole('button',{name:route,exact:true})
  await card.tap()
  assert.equal(await el('passAside').locator('strong').innerText(),route)
  assert.equal(await el('passSummit').isEnabled(),true)
  await shot('city-entry')
  point('City to course');await tap('passSummit');await passDrive();const fromCity=await report();point('return to City')
  assert.equal(fromCity.descent?.index,15)
  await tap('pause');await phase('pause');await tap('home');await mapDrive();const returned=await report()
  assert.ok(Math.hypot(parked.city.x-returned.city.x,parked.city.z-returned.city.z)<3,'return to the actual City park')
  await shot('city-return')
  // The separate city-cathedral-journey.mjs drives through the native City entrance.
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
  const summary={start:sample(start),trustedGas:sample(moved),parked:sample(parked),fromCity:sample(fromCity),returned:sample(returned),errors,writes}
  console.log(JSON.stringify(summary))
  await writeFile(join(out,'menu.json'),JSON.stringify(summary,null,2))
}catch(e){
  console.error(stage,await page?.evaluate(()=>({state:window.highwayReport?.()?.phase,title:document.title,body:document.body?.innerText.slice(0,200),scripts:[...document.scripts].map(s=>s.src),dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id)})).catch(()=>null))
  throw e
}finally{await ctx?.close();await browser?.close();await server.close()}
