// Build first; optionally compare --baseline=/path/to/old/dist. Count only
// synchronous touch dispatch after the packaged game has entered a real pass.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url))
const baseline=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11)
const builds=[...(baseline?[['baseline',resolve(baseline)]]:[]),['current',resolve(root,'dist')]]
const results={}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  for(const [name,outDir] of builds){
    const server=await preview({root,configFile:false,base:'./',build:{outDir},preview:{host:'127.0.0.1',port:0}})
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      const [url]=server.resolvedUrls.local
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
      await ctx.routeWebSocket('**/*',s=>s.close())
      await ctx.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'high',control:'touch',muted:true,
          graphics:{adaptiveQuality:false}}))
      })
      const page=await ctx.newPage(),errors=[]
      page.setDefaultTimeout(75000)
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(url)
      await page.waitForFunction(()=>window.highwayReport?.().draws>0)
      await page.locator('#downhill').tap()
      await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
      await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
      results[name]=await page.evaluate(()=>{
        const surface=document.getElementById('hud')
        const contacts=[{identifier:1,clientX:40,clientY:312},{identifier:2,clientX:750,clientY:330}]
        function dispatch(type,count,target=surface){
          const e=new Event(type,{bubbles:true,cancelable:true})
          Object.defineProperties(e,{touches:{value:contacts.slice(0,count)},changedTouches:{value:contacts.slice(0,1)}})
          target.dispatchEvent(e)
          return e.defaultPrevented
        }
        // Synchronous transitions. A queued observer would be stale here.
        const modal=document.createElement('dialog'),overlay=document.getElementById('quickPhrases')
        const state=[]
        state.push(dispatch('touchmove',2));document.body.append(modal);modal.show()
        state.push(dispatch('touchmove',2));modal.close();state.push(dispatch('touchmove',2));modal.remove()
        overlay.hidden=false;state.push(dispatch('touchmove',2));overlay.hidden=true;state.push(dispatch('touchmove',2))
        surface.classList.add('editing');state.push(dispatch('touchmove',2));surface.classList.remove('editing')
        dispatch('touchcancel',0)
        state.push(dispatch('touchend',0));surface.hidden=true;dispatch('touchmove',1);surface.hidden=false
        state.push(dispatch('touchend',0),dispatch('touchend',0));dispatch('touchcancel',0)
        const bench=(count,iterations)=>{
          let prevented=0
          for(let i=0;i<iterations;i++)if(dispatch('touchmove',count))prevented++
          return prevented
        }
        const gesture={}
        for(const count of [1,2]){
          const selector=document.querySelector,get=document.getElementById
          let scans=0,ids=0,prevented
          document.querySelector=function(...args){scans++;return selector.apply(this,args)}
          document.getElementById=function(...args){ids++;return get.apply(this,args)}
          try{prevented=bench(count,600)}finally{delete document.querySelector;delete document.getElementById}
          const samples=[]
          for(let i=0;i<9;i++){
            const start=performance.now();bench(count,600)
            if(i>=2)samples.push(performance.now()-start)
          }
          gesture[count]={scans,ids,prevented,medianMs:samples.sort((a,b)=>a-b)[samples.length>>1]}
        }
        return {state,gesture,elements:document.getElementsByTagName('*').length}
      })
      assert.deepEqual(results[name].state,[true,false,true,false,true,false,false,false,true])
      assert.equal(results[name].gesture[1].prevented,0)
      assert.equal(results[name].gesture[2].prevented,600)
      assert.deepEqual(errors,[])
      console.log(name,JSON.stringify(results[name]))
    }finally{await ctx.close();await server.close()}
  }
  for(const count of [1,2])assert.equal(results.current.gesture[count].scans,0)
  assert.equal(results.current.gesture[1].ids,0)
  if(baseline)for(const count of [1,2])assert(results.baseline.gesture[count].scans>=600)
}finally{await browser.close()}
