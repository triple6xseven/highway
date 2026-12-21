import assert from 'node:assert/strict'
import {mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

// Real menu + keyboard and production animate/run/camera/World. The fixture
// sets only the race seed and scheduler timestamps, and skips some final GL
// submissions after recording the world transforms (not the draw decisions).
// node tests/arcade-jump-visual.mjs . /tmp/jump.json [--hz=60,90]
const root=resolve(process.argv[2]??'.'),outfile=process.argv[3]
const hz=(process.argv.find(s=>s.startsWith('--hz='))?.slice(5)??'60,90').split(',').map(Number)
const req=createRequire(join(root,'package.json'))
const {chromium}=req('playwright')
const {build,preview}=await import(pathToFileURL(req.resolve('vite')))
const out=await mkdtemp(join(tmpdir(),'highway-jump-'))
let browser,server
try{
  await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
    name:'arcade-jump-presentation-proof',
    transform(code,id){
      if(id.endsWith('/src/main.js')){
        const clock='world.renderer.setAnimationLoop(animate)'
        const seed='const seed=ghostRun?314159:open?.id??match?.id??crypto.getRandomValues(new Uint32Array(1))[0]'
        const integrator='else race.step(step,command)'
        assert(code.includes(clock)&&code.includes(seed)&&code.includes(integrator),'Missing current production loop hook')
        return code.replace(clock,`if(globalThis.jumpQa){
          globalThis.jumpQa.animate=animate;
          globalThis.jumpQa.state=()=>({phase,playing:playing(),race,p:race.player});
          globalThis.jumpQa.graphics=world.renderer;
        }else `+clock)
          .replace(seed,`const seed=ghostRun?314159:open?.id??match?.id??globalThis.jumpQa?.seed??crypto.getRandomValues(new Uint32Array(1))[0]`)
          .replace(integrator,integrator+`\n    globalThis.jumpQa?.tick(race,p,command);`)
      }
      if(id.endsWith('/src/world.js')){
        const draw='lens.draw(scene,camera,fromSeat?rush*.48:rush,'
        assert(code.includes(draw),'Missing real world render call')
        return code.replace(draw,`if(!globalThis.jumpQa||globalThis.jumpQa.sample(race,hero,camera,w,h,dt,T,menu,air,shock))`+draw)
      }
    }
  }]})
  server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:out},
    preview:{host:'127.0.0.1',port:0,open:false}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const results=[]
  for(const fps of hz){
    const ctx=await browser.newContext({viewport:{width:720,height:405},serviceWorkers:'block'})
    const p=await ctx.newPage(),errors=[]
    p.setDefaultTimeout(45000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    await p.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'high',muted:true,
        view:'chase',handling:'sport',weather:'clear',cityCameraShake:true,thumbDefaultsRevision:20,
        graphics:{adaptiveQuality:false,aa:'none',effects:'full',resolution:75,shadows:'auto',reflections:'full'}}))
      const q=globalThis.jumpQa={seed:321,frames:[],ticks:[],painted:new Set()}
      q.tick=(g,p,command)=>{
        if(g.city||g.course||!q.capture)return
        const d=p.dynamics
        q.ticks.push({n:q.ticks.length,t:g.time,s:p.s,v:p.v,x:p.x,y:p.airY,alt:p.altitude,vy:p.airV,
          airborne:p.airborne,flight:p.flight,land:p.landings,hits:p.hits,pitch:p.pitch,roll:p.roll,
          airPitch:p.airPitch,angle:d?.flightAngle,rate:d?.flightRate,heave:d?.deflection,
          front:d?.frontLoad,rear:d?.rearLoad,throttle:command.throttle,nitro:command.nitro})
      }
      q.sample=(g,m,c,w,h,dt,T,menu,air,shock)=>{
        if(menu||!q.capture)return true
        const p=g.player,d=p.dynamics,body=m.children[0]
        if(!body)return true
        const fixed=new T.PerspectiveCamera(54,w/h,.1,520)
        fixed.position.set(0,3.25,8)
        fixed.lookAt(0,1.08,0)
        c.updateMatrixWorld();fixed.updateMatrixWorld()
        const points=[...[[0,.40,0],[0,.12,-2],[0,.12,2]].map(a=>body.localToWorld(new T.Vector3(...a))),
          new T.Vector3(p.x,0,0)]
        const project=(v,cam)=>v.clone().project(cam).toArray()
        const tag=p.s<1?'rest':p.s<106?'ground':!p.airborne&&p.landings===0?'ramp':
          p.airborne?(p.airV>=0?'rise':'fall'):p.s<153?'land':'settled'
        q.frames.push({tag,k:q.ticks.length,t:g.time,dt,s:p.s,body:m.position.toArray(),bodyAngles:m.rotation.toArray(),
          spring:body.position.toArray(),springAngles:body.rotation.toArray(),point:points.map(v=>v.toArray()),
          camera:c.position.toArray(),camAngles:c.rotation.toArray(),fov:c.fov,air,shock,
          physics:{v:p.v,air:p.airY,vy:p.airV,airborne:p.airborne,land:p.landings,flight:d?.flightAngle,pitch:p.pitch,heave:d?.deflection},
          fixed:points.map(v=>project(v,fixed)),chase:points.map(v=>project(v,c))})
        if(q.painted.has(tag))return false
        q.painted.add(tag);return true
      }
    })
    await p.goto(url);await p.waitForFunction(()=>window.jumpQa.animate&&window.highwayReport?.().draws>0)
    await p.locator('#arcade').click()
    await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().arcade)
    let tickNow=await p.evaluate(()=>{jumpQa.capture=true;return performance.now()+100})
    const frameMs=1000/fps
    async function advance(until,keyOff=false){
      return p.evaluate(({tickNow,frameMs,until,keyOff})=>{
        for(let i=0;i<2000;i++){
          tickNow+=frameMs
          jumpQa.animate(tickNow)
          const {phase,p}=jumpQa.state()
          if(phase!=='drive')throw Error('Unexpected game phase: '+phase)
          if(keyOff?i>=23:p.s>=until)return tickNow
        }
        throw Error('Car did not reach '+until+'m')
      },{tickNow,frameMs,until,keyOff})
    }
    tickNow=await advance(0,true) // Parked negative control.
    await p.keyboard.down('ArrowUp');await p.keyboard.down('ShiftLeft')
    try{tickNow=await advance(177)}finally{await p.keyboard.up('ShiftLeft');await p.keyboard.up('ArrowUp')}
    const receipt=await p.evaluate(()=>{
      const r=highwayReport(),gl=jumpQa.graphics.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
      return {build:r.build,phase:r.phase,arcade:r.arcade,handling:r.handling,hits:r.hits,lost:r.lost,
        glError:gl.getError(),backend:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
        ticks:jumpQa.ticks,frames:jumpQa.frames,painted:[...jumpQa.painted]}
    })
    assert.deepEqual(errors,[])
    assert.equal(receipt.handling,'sport')
    assert.equal(receipt.phase,'drive');assert(receipt.arcade&&!receipt.hits&&!receipt.lost&&!receipt.glError)
    assert.equal(receipt.painted.length,7)
    assert(receipt.ticks.some(t=>t.throttle&&!t.airborne)&&receipt.ticks.some(t=>t.airborne&&t.vy>0)
      &&receipt.ticks.some(t=>t.airborne&&t.vy<0)&&receipt.ticks.some(t=>t.land===1))
    results.push({fps,...receipt})
    console.log(JSON.stringify({fps,ticks:receipt.ticks.length,frames:receipt.frames.length,painted:receipt.painted,
      lift:receipt.ticks.find(t=>t.airborne).s,land:receipt.ticks.find(t=>t.land===1).s,hits:receipt.hits}))
    await ctx.close()
  }
  if(outfile)await writeFile(outfile,JSON.stringify(results)+'\n')
}finally{await browser?.close();await server?.close();await rm(out,{recursive:true,force:true})}
