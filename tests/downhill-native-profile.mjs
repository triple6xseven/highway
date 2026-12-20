import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {build,preview,normalizePath} from 'vite'
import {chromium,devices} from 'playwright'
import {angle} from '../src/city/atlas.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {passes} from '../src/touge-track.js'

// Vite-only probe around actual packaged menu and driving callbacks. Use byte
// sizes/call counts for before→after; software RAF cadence and JS timings
// are diagnostics, not a physical iPhone measurement. Native inputs begin
// with a trusted touch; afterwards the test driver can only send controls.
const root=fileURLToPath(new URL('../',import.meta.url))
const flag=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const names=(flag('routes')??'Foxfire Steps,Ember Circuit,Last Aurora').split(',')
const modes=(flag('modes')??'connected').split(',')
assert(modes.every(m=>m==='connected'||m==='standalone'),'Unknown drive mode')
for(const mode of modes)for(const name of names)assert(mode==='connected'?
  climbs.some(g=>g.name===name):passes.some(([label])=>label===name),
  name+' is not in the '+mode+' route catalog')
const from=Number(flag('station')??1740),distM=Number(flag('metres')??72),target=Number(flag('speed')??14)
assert(Number.isFinite(from)&&Number.isFinite(distM)&&Number.isFinite(target)&&from>=0&&from+distM<2400&&distM>=12&&target>=7&&target<=30)
const dpr=Number(flag('dpr')??2),width=Number(flag('width')??896),height=Number(flag('height')??414)
assert(dpr>=1&&dpr<=3&&width>=400&&height>=240)
const out=resolve(flag('out')??join(root,'.local/downhill-native')),dist=join(out,'dist')
const rev=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
process.env.GITHUB_SHA??=rev
const expected=(flag('build')??process.env.GITHUB_SHA).slice(0,10)
await mkdir(out,{recursive:true})
await build({root,logLevel:'warn',plugins:[probe()],build:{outDir:dist,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,open:false}})
const reports=[]
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  const dns='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium',args:[dns,'--enable-gpu','--use-angle=d3d11']}
    :{args:[dns,'--enable-unsafe-swiftshader']})
  for(const name of names)for(const mode of modes){
    const connected=mode==='connected',gate=climbs.find(g=>g.name===name)
    const routeIndex=connected?gate.index:passes.findIndex(([label])=>label===name)
    const park=connected?ridgePoint(gate,crest-from,-2.15):null
    if(park){park.azimuth=angle(park.azimuth+Math.PI);park.spot=gate.id;park.layout=gate.layout}
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
    // Actual app, fixed budget/resolution, real clock. Each case starts with a
    // fresh context; no personal logs, service-worker cache, or real network.
    const ctx=await browser.newContext({...phone,viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'})
    let page
    const errors=[],bad=[]
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
      await ctx.routeWebSocket('**/*',s=>s.close())
      await ctx.addInitScript(({park,target,crest,gate})=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        Object.defineProperty(navigator,'standalone',{value:true})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'ultra',
          muted:true,control:'touch',handling:'sport',weather:'clear',variant:29,view:'chase',cityPark:park,
          passCamera:false,smooth:false,backgroundMusic:false,showLeader:false,graphics:{target:'120'}}))
        if(park)localStorage.setItem('highway.city.explore1',gate)
        let active=null,last,oldStart
        const rows=[]
        const zero=()=>({staticBytes:0,dynamicInit:0,subBytes:0,allocBytes:0,glCalls:0,links:0})
        const at=g=>park?(g.player.ridge?crest-g.player.climb:null):g.player.s
        const round=n=>Math.round(n*100)/100
        const lab=window.__downhillLab={capture:false,armed:false,driven:false,target,rows,lock:true,
          start(now,g,w){
            if(!this.capture)return
            active={now,start:performance.now(),g,w,at0:at(g),beforeGas:!this.armed,gl:zero()}
          },submit(){
            if(active)active.submit=performance.now()
          },submitted(){
            if(active){active.didSubmit=true;active.drawMs=performance.now()-active.submit}
          },finish(){
            if(!active)return
            const f=active
            active=null
            const old=performance.now()
            if(!f.didSubmit)return
            const r=f.w.report(),g=f.g,p=g.player
            rows.push({s:at(g),oldS:f.at0,beforeGas:f.beforeGas,kmh:round(p.v*3.6),calls:r.draws,tris:r.triangles,
              resident:r.passStream?.resident,built:r.passStream?.built,pixels:r.resolution,
              level:r.loadLevel,reserve:r.relief,fps:r.targetFps,ms:round(f.drawMs||0),
              actualGap:last==null?null:round(f.now-last),
              submitGap:oldStart==null?null:round(f.start-oldStart),
              callbackMs:round(old-f.start),...f.gl})
            last=f.now;oldStart=f.start
          }}
        const gl=window.WebGL2RenderingContext?.prototype
        for(const key of ['bufferData','bufferSubData','linkProgram']){
          const original=gl?.[key]
          if(!original)continue
          gl[key]=function(...args){
            const r=active?.gl
            if(r){
              if(key==='linkProgram')r.links++
              else{
                r.glCalls++
                const data=args[key==='bufferData'?1:2]
                if(typeof data==='number')r.allocBytes+=data
                else{
                  const stride=data?.BYTES_PER_ELEMENT??1,offset=args[3]??0,count=args[4]??0
                  const byt=count?count*stride:Math.max(0,(data?.byteLength||0)-offset*stride)
                  if(key==='bufferSubData')r.subBytes+=byt
                  else if(args[2]===this.STATIC_DRAW)r.staticBytes+=byt
                  else r.dynamicInit+=byt
                }
              }
            }
            return original.apply(this,args)
          }
        }
      },{park,target,crest,gate:gate?.id??''})
      page=await ctx.newPage()
      page.setDefaultTimeout(75000)
      page.on('pageerror',err=>errors.push(err.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
      console.error('LOAD',expected,mode,name)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>window.highwayReport?.().draws>0)
      assert.equal(await page.evaluate(()=>highwayReport().build),expected)
      await page.evaluate(()=>{__downhillLab.capture=true})
      if(connected)await page.locator('#city').tap()
      else{
        await page.locator('#downhill').tap()
        await page.locator('#summits nav button[data-side="1"]').tap()
        await page.locator('#summits div button').filter({hasText:name}).tap()
      }
      await page.waitForFunction(({name,connected})=>{const r=highwayReport()
        return r.phase==='drive'&&(connected?r.city?.pass===name:r.course?.name===name&&r.course.direction===1)&&r.draws>0
      },{name,connected})
      const snap=()=>page.evaluate(({connected,crest})=>{
        const r=highwayReport()
        return {s:connected?crest-r.city.climb:r.metres,hits:r.hits,warps:r.warps,ticks:r.ticks,view:r.view,lost:r.lost,
          kmh:r.speed*3.6,resident:r.passStream.resident,built:r.passStream.built,pixels:r.resolution,
          gfx:[r.loadLevel,r.relief,r.targetFps,r.samples,r.aa,r.shadows,r.reflections]}
      },{connected,crest})
      const before=await snap(),min=connected?from:0,max=min+distM
      assert.equal(before.view,'chase')
      console.error('DRIVE',expected,mode,name,before.s,before.pixels)
      const touch=await ctx.newCDPSession(page),box=await page.locator('#gas').boundingBox()
      assert(box)
      const x=box.x+box.width*.5,y=box.y+box.height*.5
      assert(await page.evaluate(([x,y])=>document.querySelector('#gas').contains(document.elementFromPoint(x,y)),[x,y]),'Gas target is obscured')
      await page.evaluate(()=>{__downhillLab.armed=true})
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      try{
        await page.waitForFunction(({connected,max,crest})=>{const r=highwayReport()
          return __downhillLab.driven&&(connected?r.city?.pass&&crest-r.city.climb>=max:r.metres>=max)
        },{connected,max,crest},{timeout:100000})
      }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
      const after=await snap()
      const rows=await page.evaluate(()=>__downhillLab.rows)
      assert(after.ticks>before.ticks&&after.s>=max&&!after.lost)
      assert.equal(after.hits,before.hits)
      assert.equal(after.warps,before.warps)
      assert.deepEqual(after.gfx,before.gfx,'Render settings moved in the pinned profile')
      assert.deepEqual(after.pixels,before.pixels,'A resize invalidates the upload comparison')
      assert.deepEqual(errors,[]);assert.deepEqual(bad,[])
      const marked=rows.filter(r=>!r.beforeGas&&r.s>=min&&r.s<=max)
      assert(marked.length>=8,'Too few native draw submissions')
      assert(marked.every(r=>r.calls>0&&r.tris>0&&r.level===4&&r.reserve===1&&r.fps===30))
      const report={expected,name,mode,rangeM:[min,max],before,after,draws:marked.length,
        entry:brief(rows.filter(r=>r.beforeGas)),work:brief(marked),first20m:brief(marked.filter(r=>r.s<min+20)),last30m:brief(marked.filter(r=>r.s>=max-30))}
      reports.push(report)
      await writeFile(join(out,mode+'-'+routeIndex+'.json'),JSON.stringify(rows,null,2))
      await writeFile(join(out,'report.json'),JSON.stringify(reports,null,2))
      console.log(JSON.stringify(report))
    }catch(error){
      if(page)console.error('At failure',errors,bad,await page.evaluate(()=>{const r=window.highwayReport?.()
        return {phase:r?.phase,city:r?.city?.pass,course:r?.course?.name,metres:r?.metres,climb:r?.city?.climb,
          speed:r?.speed,notice:document.querySelector('#notice')?.textContent,capture:__downhillLab?.rows?.slice(-2)}
      }).catch(()=>null))
      throw error
    }finally{await ctx.close()}
  }
}finally{
  await browser?.close()
  await new Promise((yes,no)=>server.httpServer.close(e=>e?no(e):yes()))
}
function brief(rows){
  if(!rows.length)return null
  const max=k=>Math.max(...rows.map(r=>r[k]??0)),sum=k=>rows.reduce((n,r)=>n+(r[k]??0),0)
  const median=k=>rows.map(r=>r[k]??0).sort((a,b)=>a-b)[Math.floor(rows.length/2)]
  return {frames:rows.length,callsRange:[Math.min(...rows.map(r=>r.calls)),max('calls')],maxTris:max('tris'),
    appMaxMs:max('ms'),nativeMaxGapMs:max('actualGap'),bufferCalls:sum('glCalls'),staticBytes:sum('staticBytes'),
    peakStaticBytes:max('staticBytes'),subBytes:sum('subBytes'),medianSubBytes:median('subBytes'),dynamicInit:sum('dynamicInit'),
    allocBytes:sum('allocBytes'),shaderLinks:sum('links'),builtDelta:rows.at(-1).built-rows[0].built}
}
function probe(){
  const rep=(s,a,b)=>{
    assert(s.includes(a),'Missing instrumentation anchor: '+a)
    return s.replace(a,b)
  }
  return {name:'downhill-native-test-only',enforce:'pre',transform(s,id){
    const path=id.split('?')[0]
    if(path.endsWith('/src/world.js')){
      s=rep(s,'  budget.reset(plan.target,minimum(),plan.adaptiveQuality)',
        '  budget.reset(plan.target,minimum(),plan.adaptiveQuality)\n  if(window.__downhillLab?.lock){budget.level=4;budget.reserve=1;budget.capped=true}')
      return rep(s,'  function adaptResolution(dt,driving,mountain){',
        '  function adaptResolution(dt,driving,mountain){\n    if(window.__downhillLab?.lock)return')
    }
    const city=path.endsWith('/src/city/drive.js')
    if(city||path.endsWith('/src/drift.js')){
      const arg=city?'command':'input',a=city?'  step(dt,command=still){':'  step(dt, input = idle) {'
      return 'import {downhillPilot} from '+JSON.stringify(normalizePath(join(root,'tests/downhill-pilot.js')))+'\n'+
        rep(s,a,a+`\n    const lab=window.__downhillLab
      if(lab?.armed&&(${city?'this.player.ridge':'this.course'})&&(${arg}.throttle>.02||lab.driven)){
        lab.driven=true
        ${arg}=downhillPilot(this,lab.target)
      }`)
    }
    if(!path.endsWith('/src/main.js'))return
    const ix=s.indexOf('function animate(now){'),end=s.indexOf('\nfunction setTeam(next){',ix)
    assert(ix>=0&&end>ix)
    let a=s.slice(ix,end)
    a=rep(a,'function animate(now){','function animate(now){\n  const lab=window.__downhillLab\n  lab?.start(now,race,world)')
    a=rep(a,'    const submit=performance.now()','    lab?.submit()\n    const submit=performance.now()')
    a=rep(a,'      const submitMs=performance.now()-submit','      const submitMs=performance.now()-submit\n      lab?.submitted()')
    const finish=/^(    timing\?\.end\([^\n]*\))$/m
    assert(finish.test(a),'Missing final timing checkpoint in animation callback')
    a=a.replace(finish,'$1\n    lab?.finish()')
    return s.slice(0,ix)+a+s.slice(end)
  }}
}
