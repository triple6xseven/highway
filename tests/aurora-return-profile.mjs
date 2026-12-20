import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {build,preview} from 'vite'
import {chromium,devices} from 'playwright'
import {climbs} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {angle} from '../src/city/atlas.js'

// Test-only production bundle variant. `--plain` uses the ordinary optimized
// bundle, with no internal instrumentation or budget pin. Neither variant
// uses artificial RAF time or changes physics. Non-native modes inject one
// real busy wait in a named callback stage or outside the callback at the same
// ridge approach. These are attribution controls, never an iPhone reproduction.
const root=fileURLToPath(new URL('../',import.meta.url))
const flag=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const plain=process.argv.includes('--plain')
const runs=(flag('cases')??(plain?'native':'native,adapt,outside')).split(',')
assert(runs.every(x=>['native','adapt','outside','trace-open','cockpit','gpu-begin','trace-close','city-tasks'].includes(x)))
assert(!plain||runs.every(x=>x==='native'))
const out=resolve(flag('out')??join(root,'.local/aurora-return'))
await mkdir(out,{recursive:true})
const prebuilt=flag('dist')
assert(!prebuilt||plain,'A prebuilt stock package is useful only with --plain')
const dist=resolve(prebuilt??join(out,plain?'stock-dist':'profile-dist'))
const expected=(flag('build')??execFileSync('git',['rev-parse','--short=10','HEAD'],{cwd:root,encoding:'utf8'})).trim()
process.env.GITHUB_SHA??=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
if(!prebuilt)await build({root,logLevel:'warn',plugins:plain?[]:[probe()],build:{outDir:dist,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,open:false}})
const gate=climbs.find(g=>g.name==='Last Aurora')
assert(gate)
const park=ridgePoint(gate,Number(flag('start')??179),0)
park.azimuth=angle(park.azimuth+Math.PI)
park.spot=gate.id
const camera=flag('view')??'chase'
assert(['chase','driver','cockpit'].includes(camera))
const injectMs=Number(flag('delay')??650)
assert(Number.isFinite(injectMs)&&injectMs>=40&&injectMs<=850)
const variants=[]
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:{args:[...args,'--enable-unsafe-swiftshader']})
  for(const injection of runs){
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
    // With DPR3, Ultra 120, L4/reserve1, existing renderCeiling and FrameBudget
    // give a 1182×546 diagnostic attachment at this aspect ratio.
    const viewport=plain?{width:896,height:414}:{width:1005,height:464}
    const context=await browser.newContext({...phone,viewport,deviceScaleFactor:plain?1:3,serviceWorkers:'block'})
    let page
    const errors=[],bad=[]
    try{
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
      await context.routeWebSocket('**/*',s=>s.close())
      await context.addInitScript(({plain,park,injection,injectMs,camera})=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        Object.defineProperty(navigator,'standalone',{value:true})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:plain?'eco':'ultra',muted:true,
          control:'touch',handling:'sport',weather:'clear',variant:29,view:camera,cityPark:park,passCamera:false,
          smooth:false,backgroundMusic:false,showLeader:false,graphics:plain?{target:'30',adaptiveQuality:false}:{target:'120'}}))
        localStorage.setItem('highway.city.explore1','ridge7')
        localStorage.setItem('highway.afterglow.ride-tools.v1','1')
        if(plain)return
        let live,lastEnter=0,lastExit=0,drawAt=0
        const rows=[]
        const milliseconds=()=>performance.now()
        const round=n=>Math.round(n*100)/100
        const wait=()=>{
          const start=milliseconds()
          while(milliseconds()-start<injectMs){}
          return round(milliseconds()-start)
        }
        const probe=window.__aurora={rows,lock:true,active:false,injected:null,
          enter(now,g,inDrive,view,world){
            if(!this.active||!inDrive||!g.city)return
            const enter=milliseconds(),p=g.player
            live={start:enter,clock:now,game:g,world,stage:'trace-open',stamp:enter,d0:p.ridge?p.climb:null,
              previousCallbackMs:lastEnter?round(enter-lastEnter):null,outsideMs:lastExit?round(enter-lastExit):null,
              phases:{},renderStages:{},gl:{bufferCalls:0,bufferBytes:0,typedBytes:0,bufferMs:0,textureCalls:0,textureMs:0,programLinks:0},nested:null,view,startKmh:round(p.v*3.6),warp:g.warps}
            lastEnter=enter
            this.mark('trace-open')
          },mark(next){
            if(!live)return
            const now=milliseconds(),{stamp,stage,phases,game}=live
            phases[stage]=(phases[stage]||0)+(now-stamp)
            live.stage=next;live.stamp=now
            const p=game.player
            if(!this.injected&&injection===next&&p.ridge&&p.climb<=58&&p.climb>39){
              this.injected={kind:injection,climb:round(p.climb),ms:wait()}
            }
          },render(next){
            if(!live)return
            const now=milliseconds()
            if(live.nested){
              const {stage,stamp}=live.nested
              live.renderStages[stage]=(live.renderStages[stage]||0)+(now-stamp)
            }
            live.nested=next?{stage:next,stamp:now}:null
            const p=live.game.player
            if(!this.injected&&injection===next&&p.ridge&&p.climb<=58&&p.climb>39){
              this.injected={kind:injection,climb:round(p.climb),ms:wait()}
            }
          },finish(ride){
            if(!live)return
            this.mark('end')
            const {start,clock,game,world,d0,phases,renderStages,previousCallbackMs,outsideMs,view,startKmh,warp}=live
            const p=game.player,trace=ride?.auroraTrace?.()
            const drawn=Object.hasOwn(phases,'render')
            const drawGap=drawn&&drawAt?round(clock-drawAt):null
            if(drawn)drawAt=clock
            const w=world.report(),wall=milliseconds()-start
            const known=Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,round(v)]))
            const residual=wall-(phases.simulation||0)-(phases.render||0)-(phases.hud||0)
            rows.push({view,d0:d0===null?null:round(d0),d:p.ridge?round(p.climb):null,warp,nextWarp:game.warps,
              priorKmh:startKmh,kmh:round(p.v*3.6),hits:game.hits,calls:w.draws,tris:w.triangles,
              load:w.loadLevel,reserve:w.relief,target:w.targetFps,requested:w.requestedFps,pixels:w.resolution,samples:w.samples,lowFX:w.lightFx,reflections:w.reflections,shadows:w.shadows,
              built:w.passStream?.built,resident:w.passStream?.resident,cityCold:w.cityStream?.cold,cityKiB:round((w.cityStream?.uploadedBytes||0)/1024),
              callbackMs:round(wall),residualMs:round(residual),previousCallbackMs,outsideMs,drawGap,phases:known,
              gl:{...live.gl,bufferMs:round(live.gl.bufferMs),textureMs:round(live.gl.textureMs)},programs:w.shaders,
              renderStages:Object.fromEntries(Object.entries(renderStages).map(([k,v])=>[k,round(v)])),
              ledger:trace?{previousWork:round(trace.priorWork),currentSim:round(trace.currentSim),peakGap:trace.times.peak,
                peakResidualMs:round((trace.worst[26]-trace.worst[6]-trace.worst[7]-trace.worst[8])*.1),
                peakOutsideMs:round(trace.worst[27]*.1)}:null})
            if(rows.length>1500)rows.shift()
            live=null
            lastExit=milliseconds()
            if(!this.injected&&injection==='outside'&&p.ridge&&p.climb<=58&&p.climb>39){
              const d=p.climb
              queueMicrotask(()=>{this.injected={kind:injection,climb:round(d),ms:wait()}})
            }
          }
        }
        const gl=window.WebGL2RenderingContext?.prototype
        for(const key of ['bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D','linkProgram']){
          const original=gl?.[key]
          if(!original)continue
          gl[key]=function(...args){
            const r=live?.gl
            if(!r)return original.apply(this,args)
            const start=milliseconds()
            try {return original.apply(this,args)} finally {
              if(key.startsWith('buffer')){
                const data=args[key==='bufferData'?1:2],n=typeof data==='number'?data:data?.byteLength||0
                const stride=data?.BYTES_PER_ELEMENT??1,offset=args[3]??0,count=args[4]??0
                r.bufferCalls++
                if(typeof data==='number')r.bufferBytes+=data
                else{
                  const bytes=count?stride*count:Math.max(0,n-offset*stride)
                  r.bufferBytes+=bytes
                  r.typedBytes+=bytes
                }
                r.bufferMs+=milliseconds()-start
              }else if(key.startsWith('tex')){
                r.textureCalls++;r.textureMs+=milliseconds()-start
              }else r.programLinks++
            }
          }
        }
      },{plain,park,injection,injectMs,camera})
      page=await context.newPage()
      page.setDefaultTimeout(75000)
      page.on('pageerror',err=>errors.push(err.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
      console.error('LOAD',expected,injection,camera)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>window.highwayReport?.().draws>0)
      assert.equal((await page.locator('#buildRevision').innerText()).trim(),expected)
      console.error('Enter City from stock menu',injection)
      await page.locator('#city').tap()
      await page.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&r.city?.pass==='Last Aurora'&&r.draws>0})
      await page.waitForFunction(v=>highwayReport().view===v,camera)
      const get=()=>page.evaluate(()=>{
        const r=highwayReport()
        return {pass:r.city?.pass??null,climb:r.city?.pass?r.city.climb:null,speedKmh:r.speed*3.6,view:r.view,hits:r.hits,
          resolution:r.resolution,target:r.targetFps,load:r.loadLevel,reserve:r.relief,ticks:r.ticks,warps:r.warps,draws:r.draws,triangles:r.triangles,
          lost:r.lost,area:document.querySelector('#cityStop span')?.textContent}
      })
      const before=await get()
      if(!plain){
        await page.evaluate(()=>{
          document.getElementById('serverRecord').click() // record locally, never send
          __aurora.active=true
        })
      }
      const touch=await context.newCDPSession(page),box=await page.locator('#gas').boundingBox()
      assert(box)
      const x=box.x+box.width*.5,y=box.y+box.height*.5
      assert(await page.evaluate(([x,y])=>document.querySelector('#gas').contains(document.elementFromPoint(x,y)),[x,y]),'Gas target is obscured')
      console.error('Descending',injection,JSON.stringify(before))
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      let phases
      try{
        await page.waitForFunction(()=>window.highwayReport?.().city?.climb<=58,undefined,{timeout:100000})
        const atWall=await get()
        await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city&&!highwayReport().city.pass)
        const atReturn=await get()
        assert(!atReturn.lost&&atReturn.hits===before.hits,'Return lost context or hit a rail')
        assert.equal(atReturn.warps,before.warps,'Natural return should not change warp count')
        await page.waitForFunction(prior=>highwayReport().ticks>=prior+25,atReturn.ticks)
        phases={atWall,atReturn,after:await get()}
      }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
      const material=plain?null:await page.evaluate(()=>({rows:__aurora.rows,injected:__aurora.injected}))
      const summary=material?brief(material):null
      assert.deepEqual(errors,[]);assert.deepEqual(bad,[])
      if(material){
        assert(summary.handoff,'Missing distinct mountain 58 m renderer handoff')
        assert(summary.city,'Missing physical ridge exit')
        assert.equal(summary.handoff.nextWarp,before.warps)
        assert.deepEqual(summary.handoff.pixels,[1182,546])
        assert.deepEqual([summary.handoff.load,summary.handoff.reserve,summary.handoff.target,summary.handoff.samples,
          summary.handoff.lowFX,summary.handoff.reflections,summary.handoff.shadows],[4,1,30,0,true,false,38])
        if(injection!=='native'){
          assert(material.injected?.ms>=injectMs-1, 'Expected one labelled injected control')
          assert(material.injected.climb<=58&&material.injected.climb>39)
          if(injection==='outside'){
            assert(summary.outside.outsideMs>=injectMs-2)
            assert(summary.peak.residualMs<injectMs*.7,'Outside controls must not be assigned to app residual')
          }else if(injection!=='city-tasks'){
            assert(summary.peak.phases[injection]>=injectMs-2)
            assert(summary.peak.residualMs>=injectMs-2)
          }else assert(summary.peakRender.renderStages[injection]>=injectMs-2)
        }
        await writeFile(join(out,injection+'-trace.json'),JSON.stringify(material,null,2))
      }
      const report={build:expected,plain,injection,before,...phases,summary}
      variants.push(report)
      await writeFile(join(out,'report.json'),JSON.stringify(variants,null,2))
      console.log(JSON.stringify(report))
    }catch(e){
      if(page)console.error('At failure',errors,bad,await page.evaluate(()=>{const r=window.highwayReport?.();return {phase:r?.phase,city:r?.city,view:r?.view,notice:document.querySelector('#notice')?.textContent,tail:window.__aurora?.rows.slice(-3)}}).catch(()=>null))
      throw e
    }finally{await context.close()}
  }
}finally{
  await browser?.close()
  await new Promise((yes,no)=>server.httpServer.close(e=>e?no(e):yes()))
}
function brief({rows,injected}){
  const handoff=rows.find(f=>f.d!==null&&f.d<=58&&Object.hasOwn(f.renderStages,'city-tasks'))
  const city=rows.find(f=>f.d0!==null&&f.d===null)
  const focus=rows.filter(f=>f.d===null||f.d<154)
  const peak=k=>focus.reduce((a,b)=>(b[k]??-1)>(a?.[k]??-1)?b:a,null)
  return {frames:rows.length,handoff,city,injected,peak:peak('residualMs'),peakRender:focus.reduce((a,b)=>
    (b.phases.render??-1)>(a?.phases.render??-1)?b:a,null),outside:peak('outsideMs'),drawGap:peak('drawGap')}
}

function probe(){
  const rep=(s,a,b)=>{
    assert(s.includes(a),'Missing instrumentation anchor: '+a)
    return s.replace(a,b)
  }
  return {name:'aurora-return-test-only',enforce:'pre',transform(s,id){
    const path=id.split('?')[0]
    if(path.endsWith('/src/ride-log.js'))
      return rep(s,'  return frame\n','  frame.auroraTrace=()=>server.current\n  return frame\n')
    if(path.endsWith('/src/world.js')){
      s=rep(s,'  budget.reset(plan.target,minimum(),plan.adaptiveQuality)',
        '  budget.reset(plan.target,minimum(),plan.adaptiveQuality)\n  if(window.__aurora?.lock){budget.level=4;budget.reserve=1;budget.capped=true}')
      return rep(s,'  function adaptResolution(dt,driving,mountain){',
        '  function adaptResolution(dt,driving,mountain){\n    if(window.__aurora?.lock)return')
    }
    if(path.endsWith('/src/city/view.js')){
      for(const [a,stage] of [['    town.visible=!ridge(g,camera,visibility,reduced,summit)','ridge-view'],
        ['    if(town.visible){\n      blocks(', 'city-tasks'],['    skid(p,dt,u.submerged.value','vehicle-effects'],
        ['    lens.draw(scene,camera,','lens-submit'],['    ridge.finish()','scene-cleanup']]){
        s=rep(s,a,`    window.__aurora?.render('${stage}')\n`+a)
      }
      return rep(s,'    return visible','    window.__aurora?.render(null)\n    return visible')
    }
    if(!path.endsWith('/src/main.js'))return
    const ix=s.indexOf('function animate(now){'),end=s.indexOf('\nfunction setTeam(next){',ix)
    assert(ix>=0&&end>ix)
    let a=s.slice(ix,end)
    a=rep(a,'function animate(now){','function animate(now){\n  const audit=window.__aurora\n  audit?.enter(now,race,playing(),visibleView(),world)\n  try{')
    for(const [point,stage] of [['  if(lost||document.hidden)','pre-sim'],
      ['    const before=performance.now(),ticks=clock.ticks','simulation'],
      ['    stats.simulation(simMs,clock.ticks-ticks)','sim-close'],
      ['  const resized=world.adapt','adapt'],
      ['  if(phase!==\'garage\'&&driverPending()','cockpit'],
      ['  const turning=phase===','post-warm'],
      ['  const timed=(!driveStats.hidden','gpu-begin'],
      ['  const submit=performance.now()','render'],
      ['    stats.record(now,submitMs)','render-close'],
      ['    const stamp=recordRide.active?performance.now():0','hud'],
      ['    if(stamp)recordRide.hud','trace-close']]){
      a=rep(a,point,`  audit?.mark('${stage}')\n`+point)
    }
    a=rep(a,'  if(playing())fps.draw(now)\n}','  if(playing())fps.draw(now)\n  }finally{audit?.finish(recordRide)}\n}')
    return s.slice(0,ix)+a+s.slice(end)
  }}
}
