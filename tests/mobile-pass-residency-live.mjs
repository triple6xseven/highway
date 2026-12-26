// Test-only seeded positions in the real local game. Measure actual GL
// buffer deletions during the far-section retirement, not device-wide RAM.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {climbs} from '../src/city/climbs.js'

const root=fileURLToPath(new URL('../',import.meta.url)),dist=await mkdtemp(join(tmpdir(),'pass-residency-'))
const route=climbs.find(g=>g.index===5)
let server,browser
try{
  await build({root,logLevel:'warn',plugins:[fixture()],build:{outDir:dist,emptyOutDir:true}})
  server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  for(const mode of ['city','standalone']){
    const ctx=await browser.newContext({...phone,viewport:{width:667,height:308},deviceScaleFactor:1,serviceWorkers:'block'})
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&['GET','HEAD'].includes(r.request().method())&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    await ctx.addInitScript(found=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      Object.defineProperty(navigator,'standalone',{value:true})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'ultra',muted:true,
        variant:29,view:'chase',control:'touch',handling:'sport',weather:'clear',smooth:false,showLeader:false,cityChallenges:false,passCamera:false,
        graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'fxaa'}}))
      localStorage.setItem('highway.city.explore1',found)
      const f=window.passMemory={retiring:false,deleted:0,bytes:0,sections:0}
      const sizes=new WeakMap(),glp=WebGL2RenderingContext.prototype,alloc=glp.bufferData,drop=glp.deleteBuffer
      glp.bufferData=function(target,data,usage,offset=0,length=0){
        const result=alloc.apply(this,arguments)
        const binding=target===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:target===this.ELEMENT_ARRAY_BUFFER?this.ELEMENT_ARRAY_BUFFER_BINDING:null
        if(binding!==null){
          const b=this.getParameter(binding),unit=data?.BYTES_PER_ELEMENT??1
          if(b)sizes.set(b,typeof data==='number'?data:length?length*unit:(data?.byteLength??0)-offset*unit)
        }
        return result
      }
      glp.deleteBuffer=function(buffer){
        const result=drop.apply(this,arguments)
        if(f.retiring&&sizes.has(buffer)){f.deleted++;f.bytes+=sizes.get(buffer)}
        sizes.delete(buffer)
        return result
      }
    },climbs.map(g=>g.id).join('|'))
    const p=await ctx.newPage(),errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
    p.setDefaultTimeout(180000)
    const el=id=>p.locator('#'+id),wait=async(fn,arg)=>{try{return await p.waitForFunction(fn,arg,{polling:100})}catch(e){console.error({mode,report:await p.evaluate(()=>window.highwayReport?.()).catch(()=>null),errors});throw e}}
    await p.goto(addr);await wait(()=>window.highwayReport?.().draws>0);console.error(mode,'menu')
    if(mode==='city'){
      await el('city').tap();await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city);console.error(mode,'city ready')
      await el('cityStop').tap();await el('passView').tap()
      await p.locator('#passList button[data-pass="'+route.id+'"]').tap()
      await el('passSummit').tap()
    }else{
      await el('downhill').tap()
      await p.locator('#summits nav button[data-side="1"]').tap()
      await p.locator('#summits div button').filter({hasText:route.name}).tap()
    }
    await wait(({mode,name})=>{const r=highwayReport();return r.phase==='drive'&&r.draws>0&&(mode==='city'?r.city?.pass===name:r.course?.name===name)},{mode,name:route.name})
    console.error(mode,'pass ready')
    const frames=[220,360,520,720,920,1120,1320,1520,1720,1920,2120,2250]
    for(const station of frames){
      const f=await p.evaluate(station=>window.__passFixture.place(station),station)
      await wait(f=>window.__passFixture.frame()>f+3,f)
    }
    const before=await p.evaluate(()=>({memory:{...passMemory},report:highwayReport()}))
    assert.ok(before.memory.sections>0&&before.memory.deleted>0&&before.memory.bytes>0,mode+' did not retire real WebGL buffers')
    assert.equal(before.report.quality,'ultra');assert.equal(before.report.loadLevel,0);assert.equal(before.report.lost,false)
    const built=before.report.passStream.built
    for(const station of [1120,220,2250]){
      const f=await p.evaluate(station=>window.__passFixture.place(station),station)
      await wait(f=>window.__passFixture.frame()>f+3,f)
      const r=await p.evaluate(()=>highwayReport())
      assert.equal(r.passStream.built,built,'Returning to a retired section rebuilt its CPU geometry')
      assert.equal(r.lost,false)
    }
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({mode,route:route.name,sectionRetirements:before.memory.sections,deletedBuffers:before.memory.deleted,
      releasedBytes:before.memory.bytes,built,resolution:before.report.resolution}))
    await ctx.close()
  }
}finally{await browser?.close();await server?.close();await rm(dist,{recursive:true,force:true})}

function fixture(){return {name:'pass-gpu-residency-fixture',enforce:'pre',transform(code,id){
  const path=id.split('?')[0]
  if(path.endsWith('/src/touge-scenery.js')){
    const needle='for(const mesh of chunk.children)mesh.geometry.dispose()'
    assert.equal(code.split(needle).length,2)
    return code.replace(needle,'window.passMemory.sections++;window.passMemory.retiring=true;try{'+needle+'}finally{window.passMemory.retiring=false}')
  }
  if(!path.endsWith('/src/main.js'))return
  return "import {ridgePoint as sectorRidgePoint} from './city/ridge-road.js'\n"+code+`
window.__passFixture={frame:()=>world.renderer.info.render.frame,place(station){
  if(!(station>200&&station<2300)||phase!=='drive'||saved.quickMode!=='solo'||race.match||race.openLAN)throw Error('Local practice only')
  const gate=race.city?ridgeOf(race.player):null
  if(gate){const lane=sectorRidgePoint(gate,crest-station,0);lane.azimuth+=Math.PI;if(!race.travel(gate.id,0,lane))throw Error('Invalid City sector')}
  else if(race.course?.direction===1&&race.pass?.event==='practice'){resetPassCar(race,true,0);race.player.s=station;race.curvature=race.course.curvature(station)}
  else throw Error('Native practice only')
  input.clear();clock.reset();stats.reset();standings.tick(race);dirtyFrame=true
  return world.renderer.info.render.frame
}}`
}}}
