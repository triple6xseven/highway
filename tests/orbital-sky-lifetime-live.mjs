// Build each arm first. Run with CHROMIUM_EXECUTABLE for a local Chromium.
// Neutral controls are the real Downhill picker, Pause, Home and Arcade.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const candidate=resolve(process.env.HIGHWAY_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url)))
const base=process.env.HIGHWAY_TEST_BASE
const arms=base?[['baseline',resolve(base)],['candidate',candidate]]:[['candidate',candidate]]
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const defer=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
const browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{
  executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']
})
try{
  for(const [arm,root] of arms){
    const asset=await readFile(resolve(root,'dist','orbital-earth.webp'))
    const held=defer(),gate=defer(),requests=[]
    const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0},
      plugins:[{name:'hold-orbital-atlas-locally',configurePreviewServer(server){
        server.middlewares.use(async(req,res,next)=>{
          if(new URL(req.url,'http://127.0.0.1').pathname!=='/highway/orbital-earth.webp')return next()
          const state={closedBeforeReply:false,sent:false}
          requests.push(state)
          res.on('close',()=>{if(!state.sent)state.closedBeforeReply=true})
          if(requests.length===1){held.resolve();await gate.promise}
          if(res.destroyed)return
          state.sent=true
          res.setHeader('content-type','image/webp')
          res.setHeader('cache-control','no-store')
          res.end(asset)
        })
      }}]
    })
    const [url]=server.resolvedUrls.local,origin=new URL(url).origin
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&['GET','HEAD'].includes(r.request().method())?
        r.continue():r.abort('blockedbyclient'))
      await ctx.routeWebSocket('**/*',ws=>ws.close())
      await ctx.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
          muted:true,view:'chase',control:'touch',graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low'}}))
        const paths=[],tracked=new WeakMap()
        const image=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src')
        Object.defineProperty(HTMLImageElement.prototype,'src',{...image,set(value){
          if(new URL(value,location.href).pathname.endsWith('/orbital-earth.webp')){
            const state={loads:0,canceled:0,dimensions:null}
            paths.push(state)
            tracked.set(this,state)
            this.addEventListener('load',()=>{
              state.loads++
              state.dimensions=[this.naturalWidth,this.naturalHeight]
            },{once:true})
          }
          return image.set.call(this,value)
        }})
        const drop=Element.prototype.removeAttribute
        Element.prototype.removeAttribute=function(name){
          const state=tracked.get(this)
          if(state&&name.toLowerCase()==='src')state.canceled++
          return drop.call(this,name)
        }
        window.atlasLifetimeReceipt=()=>paths
      })
      const page=await ctx.newPage()
      page.setDefaultTimeout(45000)
      page.on('pageerror',err=>errors.push(err.message))
      page.on('console',message=>{
        if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
      })
      const wait=(f,a)=>page.waitForFunction(f,a,{polling:70})
      const tap=id=>page.locator('#'+id).tap()
      const inspect=()=>page.evaluate(()=>window.atlasLifetimeReceipt())
      const report=()=>page.evaluate(()=>window.highwayReport())
      async function orbital(){
        await tap('downhill')
        await page.locator('#summits nav [data-side="1"]').tap()
        await page.locator('#summits div button').filter({hasText:'Orbital Descent'}).tap()
        await wait(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Orbital Descent'&&highwayReport().draws>0)
      }
      async function home(){
        await tap('pause')
        await tap('home')
        await wait(()=>highwayReport().phase==='menu')
      }
      await page.goto(url)
      await wait(()=>window.highwayReport?.().draws>0)
      assert.equal(requests.length,0)
      await orbital()
      await Promise.race([held.promise,page.waitForTimeout(10000).then(()=>{throw Error('Atlas request never started')})])
      assert.deepEqual((await inspect())[0],{loads:0,canceled:0,dimensions:null})
      await home()
      await tap('arcade')
      await wait(()=>highwayReport().phase==='drive'&&highwayReport().arcade&&highwayReport().ticks>5)
      const before=await inspect(),other=await report()
      assert.equal(other.lost,false)
      assert.equal(other.passStream.resident,0,'Not just a hidden or paused Orbital world')
      assert.equal(before[0].loads,0)
      assert.equal(before[0].canceled,arm==='candidate'?1:0)
      const deadline=Date.now()+1400
      while(arm==='candidate'&&!requests[0].closedBeforeReply&&Date.now()<deadline)await new Promise(r=>setTimeout(r,25))
      const socketBeforeReply={...requests[0]}
      gate.resolve()
      if(arm==='baseline')await wait(()=>window.atlasLifetimeReceipt()[0].loads===1)
      if(arm==='candidate')assert.equal(socketBeforeReply.closedBeforeReply,true,'Retired atlas request keeps loading after the actual mode exit')
      else assert.equal(socketBeforeReply.closedBeforeReply,false)
      await home()
      await orbital()
      await wait(textures=>window.atlasLifetimeReceipt()[1]?.loads===1&&highwayReport().textures>textures,other.textures)
      const final=await inspect(),current=await report()
      assert.deepEqual(final[1],{loads:1,canceled:0,dimensions:[2048,1024]})
      assert.equal(final[0].loads,arm==='candidate'?0:1)
      // Chromium may reuse a just-decoded baseline image even with no-store.
      assert(requests.length>=1&&requests.length<=2)
      if(arm==='candidate')assert.equal(requests.length,2)
      assert.equal(current.course.name,'Orbital Descent')
      assert.equal(current.lost,false)
      assert(current.draws>0)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({arm,build:current.build,socketBeforeReply,before,after:final,requests,
        texturesAfterArcade:other.textures,texturesAfterRetry:current.textures,drawsAfterRetry:current.draws,errors}))
    }finally{
      gate.resolve()
      await ctx.close()
      await server.close()
    }
  }
}finally{await browser.close()}
