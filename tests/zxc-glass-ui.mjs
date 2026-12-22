// Built game, production Garage/Body rotation -> Highway. Optional screenshot folder.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
const out=process.env.GLASS_EVIDENCE
if(out)await mkdir(out,{recursive:true})
const server=await preview({root:resolve(process.env.GLASS_ROOT||'.'),base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:896,height:414},deviceScaleFactor:1.5,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:31,quickMode:'solo',quality:'high',muted:true,view:'chase',smooth:true,control:'touch',weather:'clear',graphics:{resolution:100,aa:'fxaa',adaptiveQuality:false}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const tap=id=>p.locator('#'+id).tap()
  const capture=async(name)=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
    if(out)await p.screenshot({path:out+'/'+name+'.png'})
    const v=await p.evaluate(()=>{const q=window.highwayReport();return {phase:q.phase,variant:q.variant,lost:q.lost,draws:q.draws,view:q.view,speed:q.speed}})
    assert.equal(v.variant,31);assert(v.draws>0&&!v.lost)
    return v
  }
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('openGarage');await tap('garageBody')
  const rotation=p.getByRole('button',{name:'Turn car right'})
  const result={}
  for(const [name,n] of [['rear',0],['side',1],['front',2]]){
    for(let i=0;i<n;i++)await rotation.tap()
    result[name]=await capture(name)
  }
  await tap('select');await tap('arcade')
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().view==='chase')
  await p.keyboard.down('w');await p.waitForFunction(()=>highwayReport().speed>2);await p.keyboard.up('w')
  result.highway=await capture('highway')
  assert.deepEqual(errors,[]);console.log(JSON.stringify({result,errors}))
}finally{await browser?.close();await server.close()}
