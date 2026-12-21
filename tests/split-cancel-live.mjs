// Build first. Network is loopback-only; the test withholds an actual
// shipped resource while closing a pending Split Screen attempt.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {preview} from 'vite'

const opt=key=>process.argv.find(s=>s.startsWith('--'+key+'='))?.slice(key.length+3)
const root=resolve(opt('root')||fileURLToPath(new URL('../',import.meta.url)))
const legacy=process.argv.includes('--expect-old-lifetime')
const wasm=await readFile(resolve(root,'dist','road.wasm'))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
const gate=deferred(),held=deferred(),released=deferred()
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  const dns='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:[dns,'--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:900,height:560},serviceWorkers:'block'})
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'eco',muted:true,
      effects:false,quickMode:'solo',split:{pads:[-1,-1],usePads:false},graphics:{adaptiveQuality:false,resolution:60,target:'30',aa:'none',effects:'low'}}))
    const contexts=[],roads=[],nativeGet=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(...args){
      const gl=nativeGet.apply(this,args)
      if(args[0]==='webgl2'&&gl&&!contexts.some(item=>item.gl===gl)){
        const item={canvas:this,gl,lossEvents:0,drawCalls:0}
        for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
          const draw=gl[name]
          gl[name]=function(...args){item.drawCalls++;return draw.apply(this,args)}
        }
        this.addEventListener('webglcontextlost',()=>item.lossEvents++)
        contexts.push(item)
      }
      return gl
    }
    const originalFetch=window.fetch
    window.fetch=function(input,init){
      const requestURL=input instanceof Request?input.url:new URL(input,location.href).href
      if(!new URL(requestURL).pathname.endsWith('/road.wasm'))return originalFetch.apply(this,arguments)
      const signal=init?.signal??(input instanceof Request?input.signal:undefined)
      const item={status:'waiting',signal}
      roads.push(item)
      return originalFetch.apply(this,arguments).then(response=>{
        item.status=response.ok?'ok':'http '+response.status
        return response
      },error=>{
        item.status=error.name
        throw error
      })
    }
    window.splitBirthAudit=()=>({
      contexts:contexts.map(({canvas,gl,lossEvents,drawCalls})=>({main:canvas.id==='canvas',
        lost:gl.isContextLost(),attached:canvas.isConnected,lossEvents,drawCalls})),
      roads:roads.map(({status,signal})=>({status,aborted:signal?.aborted===true}))
    })
  })
  let watchNext=false,holds=0,sockets=0
  const blocked=[],gridErrors=[],responseErrors=[],gameWarnings=[],releaseErrors=[]
  await ctx.routeWebSocket('**/*',ws=>{sockets++;ws.close()})
  await ctx.route('**/*',async r=>{
    const u=new URL(r.request().url()),method=r.request().method()
    if(u.origin!==origin||!['GET','HEAD'].includes(method)){
      blocked.push({origin:u.origin,method})
      return r.abort('blockedbyclient')
    }
    if(watchNext&&u.pathname.endsWith('/road.wasm')){
      watchNext=false
      holds++
      held.resolve()
      await gate.promise
      try{
        await r.fulfill({status:200,body:wasm,contentType:'application/wasm'})
      }catch(error){releaseErrors.push(error.message)}finally{released.resolve()}
      return
    }
    return r.continue()
  })
  const p=await ctx.newPage()
  p.setDefaultTimeout(50000)
  p.on('pageerror',err=>gridErrors.push(err.message))
  p.on('response',resp=>{if(resp.status()>=400&&new URL(resp.url()).origin===origin)responseErrors.push(resp.url())})
  p.on('console',msg=>{
    if(/Split screen unavailable|Split screen startup/.test(msg.text()))gameWarnings.push(msg.text())
    if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(msg.text()))gridErrors.push(msg.text())
  })
  const inspect=()=>p.evaluate(()=>window.splitBirthAudit())
  const report=()=>p.evaluate(()=>highwayReport())
  const wait=(f,a)=>p.waitForFunction(f,a,{polling:70,timeout:50000})
  const click=id=>p.locator('#'+id).click()
  const shape=stats=>stats.contexts.map(({main,lost,attached})=>({main,lost,attached}))
  const main={main:true,lost:false,attached:true}
  const orphan={main:false,lost:true,attached:false}
  const second={main:false,lost:false,attached:true}
  await p.goto(url)
  await wait(()=>window.highwayReport?.().draws>0)
  assert.deepEqual(shape(await inspect()),[main])
  const build=(await report()).build
  if(opt('build'))assert(build.startsWith(opt('build')),'Unexpected build '+build)

  watchNext=true
  await click('splitStart')
  const expiry=await Promise.race([held.promise.then(()=>false),p.waitForTimeout(10000).then(()=>true)])
  assert(!expiry,'Expected to withhold the pending split road request')
  await p.locator('#twoUp[data-phase="loading"]').waitFor()
  await wait(()=>window.splitBirthAudit().contexts.length===2)
  assert.deepEqual(shape(await inspect()),[main,second])
  assert.equal((await inspect()).roads[1].status,'waiting')
  await p.keyboard.press('Escape')
  await p.locator('#twoUp').waitFor({state:'detached'})
  assert.equal((await report()).phase,'menu')
  if(!legacy)await wait(()=>window.splitBirthAudit().contexts[1]?.lost)
  const beforeResponse=await inspect()
  assert.deepEqual(shape(beforeResponse),[main,legacy?{...second,attached:false}:orphan],
    'Escape must release only the first split context while its response is still withheld')
  assert.equal(holds,1)
  assert.equal(beforeResponse.roads[1].aborted,!legacy,'pending road fetch follows the canceled split lifetime')

  // Prepare and draw both seats with a distinct secondary context while
  // the old request is still withheld. Then deliver the late response.
  await click('splitStart')
  await p.locator('#twoUp[data-phase="setup"]').waitFor()
  await wait(()=>highwayReport().split?.screens.length===2&&highwayReport().split.screens.every(s=>s.draws>0))
  const retry=await inspect(),healthy=await report()
  assert.equal(healthy.phase,'split')
  assert.deepEqual(shape(retry),[main,legacy?{...second,attached:false}:orphan,second])
  gate.resolve()
  await released.promise
  await wait(()=>window.splitBirthAudit().contexts[1]?.lost&&window.splitBirthAudit().roads[1]?.status!=='waiting')
  await wait(min=>window.splitBirthAudit().contexts[2]?.drawCalls>min,retry.contexts[2].drawCalls)
  const afterResponse=await inspect(),stillSplit=await report()
  assert.deepEqual(shape(afterResponse),[main,orphan,second],'the late route does not dispose the active split renderer')
  assert.equal(stillSplit.split.phase,'setup')
  assert.deepEqual(stillSplit.split.screens.map(s=>s.nick),healthy.split.screens.map(s=>s.nick))
  if(releaseErrors.length)assert(afterResponse.roads[1].aborted,'only a canceled fetch can reject the late loopback reply')
  await click('duoBack')
  await p.locator('#twoUp').waitFor({state:'detached'})
  await wait(()=>window.splitBirthAudit().contexts.every(c=>c.main||c.lost))
  const soloFloor=(await inspect()).contexts[0].drawCalls
  await click('arcade')
  await wait(min=>highwayReport().phase==='drive'&&highwayReport().draws>0&&window.splitBirthAudit().contexts[0].drawCalls>min,soloFloor)
  const solo=await report()
  const final=await inspect()
  assert.deepEqual(shape(final),[main,orphan,orphan])
  assert.equal(solo.lost,false)
  assert.equal(solo.drivers,1)
  assert.equal(sockets,0)
  assert.deepEqual([gridErrors,responseErrors,gameWarnings], [[],[],[]])
  console.log(JSON.stringify({build,mode:legacy?'baseline observation':'cancellation gate',withheldRequests:holds,
    beforeResponse,afterResponse,final,splitDraws:stillSplit.split.screens.map(s=>s.draws),
    soloDraws:solo.draws,lateLoopbackWasRejected:releaseErrors.length>0,blockedRequests:blocked.length}))
}finally{
  gate.resolve()
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
