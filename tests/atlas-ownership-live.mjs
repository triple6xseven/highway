import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Actual garage, in-game Driver camera and controlled standalone hide/resume.
// Use ATLAS_BASELINE=1 and ATLAS_DIST=... for an unmodified build. Pixel
// dimensions measure owned source stores, not browser/native process RSS.
const baseline=!!process.env.ATLAS_BASELINE
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:process.env.ATLAS_DIST||'dist'},
  preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...device}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...device,viewport:{width:844,height:390},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    const id='0000000000001191',layers=Array.from({length:36},(_,i)=>[13,i%6,450+i,510,8+i,30,0xff4444])
    localStorage.setItem('highway.vinyl.v1.0',JSON.stringify({id,layers}))
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:0,quality:'high',control:'touch',view:'driver',muted:true,tunes:[{ink:id}],graphics:{adaptiveQuality:false,target:'30'}}))
    const f=window.atlasProbe={sheets:[],uploads:0,drops:0,labels:0,losses:0}
    const make=document.createElement.bind(document)
    document.createElement=function(...args){
      const el=make(...args)
      if(args[0]==='canvas'&&f.track)f.sheets.push(el)
      return el
    }
    const p=WebGL2RenderingContext.prototype,known=new WeakSet()
    for(const k of ['texSubImage2D','texImage2D']){
      const original=p[k]
      p[k]=function(...args){
        const result=original.apply(this,args),image=args.at(-1)
        if(image instanceof HTMLCanvasElement&&image.width===1024&&image.height===512&&image.getContext('2d')&&f.dial===image){
          known.add(this.getParameter(this.TEXTURE_BINDING_2D));f.uploads++
        }
        return result
      }
    }
    const orig=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(t,...args){
      if(this.canvas.width===1024&&this.canvas.height===512&&t==='A F T E R G L O W'){f.dial=this.canvas;f.labels++}
      return orig.call(this,t,...args)
    }
    const drop=p.deleteTexture
    p.deleteTexture=function(tex){if(known.has(tex))f.drops++;return drop.apply(this,arguments)}
    let hidden=false
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
    f.hide=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'))}
    f.crc=async canvas=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)),n=>n.toString(16).padStart(2,'0')).join('')
  })
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(addr)
  const wait=async(fn,arg)=>{try{return await page.waitForFunction(fn,arg,{polling:100,timeout:60000})}catch(e){throw Error(fn+'; '+JSON.stringify(await page.evaluate(()=>({phase:window.highwayReport?.().phase,view:window.highwayReport?.().view,labels:atlasProbe.labels,uploads:atlasProbe.uploads,drops:atlasProbe.drops,vinyl:document.querySelector('#vinylLab')?.open,ordinal:document.querySelector('[data-do=ordinal]')?.textContent,dialog:document.querySelector('dialog[open]')?.id}))),{cause:e})}}
  await wait(()=>window.highwayReport?.().draws>0)
  await page.locator('#openGarage').tap()
  await page.evaluate(()=>atlasProbe.track=true)
  await page.locator('#garageVinyl').tap()
  await wait(()=>document.querySelector('[data-do=ordinal]')?.textContent.includes('/ 36')&&atlasProbe.sheets.filter(c=>c.width===512&&c.height===512).length>=3)
  const read=()=>page.evaluate(async()=>{
    const board=document.querySelector('[data-do=sheet]')
    const covers=[...document.querySelectorAll('[data-do=looks] canvas')]
    // Omit separately owned print textures created by garage refresh.
    return {owned:atlasProbe.edit?.map(c=>c.width*c.height*4),board:board.width*board.height*4,covers:await Promise.all(covers.map(c=>c.width?atlasProbe.crc(c):null))}
  })
  await page.evaluate(()=>{atlasProbe.edit=atlasProbe.sheets.filter(c=>c.width===512&&c.height===512);atlasProbe.track=false})
  const opened=await read()
  if(!baseline)assert.ok(opened.covers.every(v=>v===null),'opening a saved design does not allocate unvisited covers')
  await page.locator('[data-do=setsButton]').tap()
  const shown=await read()
  assert.ok(shown.covers.every(Boolean))
  await page.evaluate(()=>document.querySelector('#vinylLab').close())
  await wait(()=>!document.querySelector('#garage').classList.contains('printing'))
  const closed=await read()
  console.log('editor:',JSON.stringify({opened:opened.owned,closed:closed.owned,board:closed.board}))
  if(!baseline)assert.ok(closed.covers.every(v=>v===null))
  assert.ok(opened.covers.length>=6)
  if(!baseline){assert.ok(closed.owned.every(v=>v===0));assert.equal(closed.board,0)}
  await page.locator('#garageVinyl').tap()
  await wait(()=>document.querySelector('[data-do=sheet]').height===64&&document.querySelector('#vinylLab').open)
  const reopened=await read()
  assert.equal(reopened.board,opened.board);assert.equal(opened.covers.length,reopened.covers.length)
  await page.evaluate(()=>document.querySelector('#vinylLab').close())
  await wait(()=>!document.querySelector('#garage').classList.contains('printing'))
  await page.locator('#leaveGarage').tap()
  await page.locator('#arcade').tap();console.log('started Highway')
  await wait(()=>highwayReport().phase==='drive'&&atlasProbe.uploads>0)
  const before=await page.evaluate(async()=>({labels:atlasProbe.labels,uploads:atlasProbe.uploads,hash:await atlasProbe.crc(atlasProbe.dial)}))
  await page.evaluate(()=>atlasProbe.hide(true))
  const parked=await page.evaluate(()=>({drops:atlasProbe.drops,phase:highwayReport().phase}))
  assert.equal(parked.phase,'pause')
  if(!baseline)assert.equal(parked.drops,1)
  await page.evaluate(()=>atlasProbe.hide(false))
  await page.locator('#resume').tap()
  await wait(()=>highwayReport().phase==='drive')
  if(!baseline)await wait(n=>atlasProbe.uploads>n,before.uploads)
  const after=await page.evaluate(async()=>({labels:atlasProbe.labels,uploads:atlasProbe.uploads,hash:await atlasProbe.crc(atlasProbe.dial),view:highwayReport().view,lost:highwayReport().lost}))
  assert.equal(before.hash,after.hash);assert.equal(before.labels,after.labels);assert.equal(after.view,'driver');assert.ok(!after.lost);assert.deepEqual(errors,[])
  console.log(JSON.stringify({baseline,opened,closed,before,parked,after}))
}finally{await browser?.close();await server.close()}
