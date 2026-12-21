// Build first; accepts a different built checkout and --old for the pre-fix control.
// node tests/split-model-cancel.mjs [checkout] [--old]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'
const root=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))??fileURLToPath(new URL('../',import.meta.url)))
const old=process.argv.includes('--old')
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser,release,markStarted,watch=false
const gate=new Promise(r=>release=r),started=new Promise(r=>markStarted=r)
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin,errors=[]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
  const c=await browser.newContext({viewport:{width:980,height:590},serviceWorkers:'block'})
  await c.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'eco',muted:true,quickMode:'solo'}))
    const getContext=HTMLCanvasElement.prototype.getContext
    const list=[],NativeResize=window.ResizeObserver
    window.ResizeObserver=class extends NativeResize{
      observe(canvas){
        const o=list.find(x=>x.canvas===canvas);if(o)o.observes++
        super.observe(canvas)
      }
    }
    HTMLCanvasElement.prototype.getContext=function(...args){
      const ctx=getContext.apply(this,args)
      if(args[0]==='webgl2'&&ctx&&!list.some(o=>o.ctx===ctx))list.push({main:this.id==='canvas',ctx,canvas:this,observes:0})
      return ctx
    }
    window.qaContexts=()=>list.map(c=>[c.main,c.ctx.isContextLost(),c.observes])
  })
  const model=await readFile(root+'/dist/islands.glb')
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==origin)return r.abort()
    if(watch&&u.pathname.endsWith('/islands.glb')){
      watch=false
      markStarted()
      await gate
      return r.fulfill({status:200,body:model,contentType:'model/gltf-binary'})
    }
    return r.continue()
  })
  await c.routeWebSocket('**/*',s=>s.close())
  const p=await c.newPage()
  p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Split screen unavailable|Split screen startup/.test(m.text()))errors.push(m.text())})
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  watch=true
  await p.locator('#splitStart').click()
  let holdDeadline
  try{await Promise.race([started,new Promise((_,reject)=>{holdDeadline=setTimeout(()=>reject(Error('Model not held')),10000)})])}
  finally{clearTimeout(holdDeadline)}
  await p.locator('#twoUp[data-phase=loading]').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('#twoUp').waitFor({state:'detached'})
  const whileHeld=await p.evaluate(()=>qaContexts())
  assert.deepEqual(whileHeld,[[true,false,1],[false,!old,0]])
  await Promise.all([p.waitForResponse(r=>r.url().endsWith('/islands.glb')),release()])
  await p.waitForFunction(()=>qaContexts()[1][1])
  const afterReply=await p.evaluate(()=>qaContexts())
  assert.deepEqual(afterReply,[[true,false,1],[false,true,old?1:0]])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({old,whileHeld,afterReply,errors}))
}finally{release();await browser?.close();await new Promise(r=>server.httpServer.close(r))}
