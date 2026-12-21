import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Actual standalone and City Summit touch entries first. The focused DOM
// bench then invokes only the real standings renderer between browser
// frames. It does not report phone FPS or reproduce a hardware stall.
const current=fileURLToPath(new URL('../',import.meta.url))
const flag=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=')
const baseline=flag('baseline')
const modes=flag('mode')?.split(',')??['standalone','city']
const sources=baseline?[['baseline',resolve(baseline)],['candidate',current]]:[['candidate',current]]
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
const results={}
try{
  for(const [name,root] of sources){
    const server=await createServer({root,cacheDir:root+'/.local/pass-hud-work',logLevel:'error',server:{
      host:'127.0.0.1',port:0,open:false,hmr:false,watch:null,fs:{allow:[root,modules]}
    }})
    try{
      await server.listen()
      const [url]=server.resolvedUrls.local,origin=new URL(url).origin
      results[name]={}
      for(const mode of modes){
        const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
        const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
        try{
          await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
          await context.routeWebSocket('**/*',s=>s.close())
          await context.route('**/src/main.js*',async r=>{
            const response=await r.fetch()
            await r.fulfill({response,body:(await response.text())+`
window.passHudWork=()=>{
  const chip=document.getElementById('descentChip'),echo=document.getElementById('passGhost'),nick=document.getElementById('nick')
  const run=standings.run
  if(!run?.active||chip.hidden)throw Error('Must enter a real active pass')
  const remember=['waiting','valid','previous','displayUntil','result','score','elapsed']
  const before=Object.fromEntries(remember.map(k=>[k,run[k]]))
  const snap=()=>({
    children:[...chip.children].map(c=>c.textContent),classes:chip.className,direction:chip.dataset.direction,
    stage:chip.lastElementChild.dataset.state,transform:chip.children[3].style.transform,
    echo:echo.textContent,title:echo.title,ghost:echo.getAttribute('aria-pressed'),hidden:echo.hidden
  })
  function state(kind){
    Object.assign(run,{waiting:false,valid:true,previous:370,displayUntil:-1,result:null,score:1468,elapsed:4300})
    if(kind==='ready')Object.assign(run,{waiting:true,valid:false,previous:-6.2,score:0,elapsed:0})
    if(kind==='practice')Object.assign(run,{valid:false,previous:1381,score:22,elapsed:2510})
    if(kind==='finish')Object.assign(run,{previous:2400,displayUntil:race.time+90,
      result:{time:35423,drift:6522,valid:true,pb:true,timeMargin:-613}})
    if(kind==='ties')Object.assign(run,{previous:2400,displayUntil:race.time+90,
      result:{time:35423,drift:6522,valid:true,pb:false,timeMargin:0}})
    if(kind==='unranked')Object.assign(run,{previous:2400,displayUntil:race.time+90,
      result:{time:47502,drift:560,valid:false,pb:false}})
    standings.render(race)
  }
  const snapshots={}
  try{
    for(const kind of ['ready','timed','practice','finish','ties','unranked','timed']){
      state(kind)
      snapshots[kind]=snap()
    }
    const showFold=()=>{
      chip.click()
      state('practice')
      const folded=snap()
      chip.click()
      state('timed')
      return folded
    }
    snapshots.folded=showFold()

    function sequence(hz,frames){
      for(let i=0;i<frames;i++){
        run.elapsed=4300+i*1000/hz
        run.previous=370+i*36/hz
        run.score=1468+Math.floor(i/4)
        standings.render(race)
      }
    }
    function counts(hz,frames){
      const proto=Node.prototype,d=Object.getOwnPropertyDescriptor(proto,'textContent')
      const element=Element.prototype,attr=element.getAttribute,classes=DOMTokenList.prototype.contains
      const input=HTMLInputElement.prototype,inputValue=Object.getOwnPropertyDescriptor(input,'value')
      const chipClasses=chip.classList,ghostClasses=echo.classList
      const metrics={textReads:0,textWrites:0,attrReads:0,classReads:0,nickReads:0}
      const within=node=>chip.contains(node)||echo.contains(node)
      Object.defineProperty(proto,'textContent',{...d,get(){
        if(within(this))metrics.textReads++
        return d.get.call(this)
      },set(v){
        if(within(this))metrics.textWrites++
        return d.set.call(this,v)
      }})
      Object.defineProperty(input,'value',{...inputValue,get(){
        if(this===nick)metrics.nickReads++
        return inputValue.get.call(this)
      }})
      element.getAttribute=function(...args){
        if(this===echo||this===chip)metrics.attrReads++
        return attr.apply(this,args)
      }
      DOMTokenList.prototype.contains=function(value){
        if(this===ghostClasses||this===chipClasses)metrics.classReads++
        return classes.call(this,value)
      }
      try{sequence(hz,frames)}
      finally{
        Object.defineProperty(proto,'textContent',d)
        Object.defineProperty(input,'value',inputValue)
        element.getAttribute=attr
        DOMTokenList.prototype.contains=classes
      }
      return metrics
    }
    const rates={}
    for(const hz of [30,60]){
      state('timed')
      rates[hz]=counts(hz,hz*4)
      // Warm both versions before the median of multiple equal courses;
      // no interception or forced layout during this CPU-only timing.
      const durations=[]
      for(let k=0;k<11;k++){
        state('timed')
        const start=performance.now()
        sequence(hz,2400)
        if(k>=2)durations.push(performance.now()-start)
      }
      durations.sort((a,b)=>a-b)
      rates[hz].medianMsPer2400=durations[durations.length>>1]
    }
    return {snapshots,rates}
  }finally{Object.assign(run,before);standings.render(race)}
}
`})
          })
          await context.addInitScript(mode=>{
            Object.defineProperty(navigator,'onLine',{value:false})
            Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
            localStorage.setItem('highway.city.explore1','ridge2')
            localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
              control:'touch',meter:true,meterMode:'detail',showLeader:true,leaderFocus:'both',view:'chase',
              graphics:{target:mode==='city'?'30':'60',adaptiveQuality:false}}))
          },mode)
          const page=await context.newPage()
          const errors=[]
          page.setDefaultTimeout(75000)
          page.on('pageerror',err=>errors.push(err.message))
          page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
          const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
          await page.goto(url)
          await page.waitForFunction(()=>window.highwayReport?.().draws>0)
          if(mode==='city'){
            await tap('city')
            await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
            await tap('cityStop');await tap('passView')
            await page.locator('#passList button').filter({hasText:'Foxfire Steps'}).tap()
            await tap('passSummit')
          }else{
            await tap('downhill')
            await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
          }
          await page.waitForFunction(mode=>{
            const r=highwayReport()
            return r.phase==='drive'&&(mode==='city'?r.city?.pass:r.course?.name)==='Foxfire Steps'&&r.descent?.direction===1
          },mode)
          await el('descentChip').waitFor({state:'visible'})
          await page.waitForFunction(()=>/Time|Drift/.test(document.querySelector('#passGhost small')?.textContent??''))
          const ghostBefore=await el('passGhost').getAttribute('aria-pressed')
          await tap('passGhost')
          if(name==='candidate'){
            await page.waitForFunction(()=>document.querySelector('#passGhost').getAttribute('aria-pressed')==='mixed')
            await tap('passGhost')
          }
          await page.waitForFunction(()=>document.querySelector('#passGhost').getAttribute('aria-pressed')==='false')
          await tap('passGhost')
          await page.waitForFunction(()=>document.querySelector('#passGhost').getAttribute('aria-pressed')==='true')
          const touch=await context.newCDPSession(page),gas=await el('gas').boundingBox()
          const ticks=await page.evaluate(()=>highwayReport().ticks)
          await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]})
          try{await page.waitForFunction(start=>highwayReport().speed>4&&highwayReport().ticks>start,ticks)}
          finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
          const r=await page.evaluate(()=>highwayReport())
          assert.equal(r.targetFps,mode==='city'?30:60)
          assert.equal(ghostBefore,'true')
          assert.equal(r.quality,'eco')
          assert(!r.lost)
          const measured=await page.evaluate(()=>window.passHudWork())
          const metrics={name,mode,target:r.targetFps,quality:r.quality,resolution:r.resolution,errors,...measured}
          assert.deepEqual(errors,[])
          if(name==='candidate'&&baseline){
            const old=results.baseline[mode]
            assert.deepEqual(Object.entries(metrics.snapshots).map(([k,{title,...v}])=>[k,v]),
              Object.entries(old.snapshots).map(([k,{title,...v}])=>[k,v]),'score HUD values or state changed')
            assert.deepEqual(metrics.resolution,old.resolution)
            for(const hz of [30,60]){
              const a=old.rates[hz],b=metrics.rates[hz]
              for(const k of ['textReads','attrReads','classReads'])assert(b[k]<a[k],k+' unoptimized')
              assert.equal(b.textWrites,a.textWrites)
            }
          }
          results[name][mode]=metrics
          console.log(JSON.stringify(metrics))
        }finally{await context.close()}
      }
    }finally{await server.close()}
  }
}finally{await browser.close()}
