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
const compound=process.argv.includes('--compound-contact'),end=compound||process.argv.includes('--end'),edge=end||process.argv.includes('--edge')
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
        return code.replace(draw,`if(!globalThis.jumpQa||globalThis.jumpQa.sample(race,hero,camera,w,h,dt,T,menu,air,shock,grade))`+draw)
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
    await p.addInitScript(({edge,end,compound})=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'high',muted:true,
        view:'chase',handling:'sport',weather:'clear',cityCameraShake:true,thumbDefaultsRevision:20,
        graphics:{adaptiveQuality:false,aa:'none',effects:'full',resolution:75,shadows:'auto',reflections:'full'}}))
      const q=globalThis.jumpQa={seed:321,edge,end,compound,frames:[],ticks:[],painted:new Set()}
      q.tick=(g,p,command)=>{
        if(g.city||g.course||!q.capture)return
        const d=p.dynamics
        q.ticks.push({n:q.ticks.length,t:g.time,s:p.s,v:p.v,x:p.x,y:p.airY,alt:p.altitude,vy:p.airV,
          airborne:p.airborne,flight:p.flight,land:p.landings,hits:p.hits,pitch:p.pitch,roll:p.roll,
          tumble:p.tumbleRoll||0,end:p.tumblePitch||0,airPitch:p.airPitch,angle:d?.flightAngle,rate:d?.flightRate,heave:d?.deflection,
          front:d?.frontLoad,rear:d?.rearLoad,throttle:command.throttle,nitro:command.nitro})
      }
      q.sample=(g,m,c,w,h,dt,T,menu,air,shock,grade)=>{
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
        const tag=q.edge?(p.airborne?(Math.abs(p.tumbleRoll)>2.7?'roof-up':Math.abs(p.tumbleRoll)>1?'side':'release'):p.landings?'land':p.s>1?'approach':'rest'):p.s<1?'rest':p.s<106?'ground':!p.airborne&&p.landings===0?'ramp':
          p.airborne?(p.airV>=0?'rise':'fall'):p.s<153?'land':'settled'
        // Probe the visible shell vertices against the local road plane in
        // actual scene coordinates, including the camera-submitted prediction.
        // Test-only, a small sample of frames during edge contact.
        let minMesh=null,minTyre=null
        if(q.edge&&Math.max(Math.abs(p.tumbleRoll||0),Math.abs(p.tumblePitch||0))>.6&&p.airY<1.6&&(q.end||q.frames.length%4===0)){
          const mesh=body.children[0],pos=mesh.geometry.getAttribute('position'),v=new T.Vector3()
          mesh.updateWorldMatrix(true,false)
          minMesh=Infinity
          for(let i=0;i<pos.count;i++){
            v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
            minMesh=Math.min(minMesh,v.y+Math.tan(grade)*v.z)
          }
          if(q.end){
            // Wheels are a single instanced mesh, not children of the sprung
            // body. Check all four current instance transforms separately.
            const tyres=m.children.find(o=>o.isInstancedMesh&&o.count===4)
            if(!tyres)throw Error('Missing equipped wheel instances')
            tyres.updateWorldMatrix(true,false)
            const matrix=new T.Matrix4(),vertices=tyres.geometry.getAttribute('position')
            minTyre=Infinity
            for(let j=0;j<4;j++){
              tyres.getMatrixAt(j,matrix);matrix.premultiply(tyres.matrixWorld)
              for(let i=0;i<vertices.count;i++){
                v.fromBufferAttribute(vertices,i).applyMatrix4(matrix)
                minTyre=Math.min(minTyre,v.y+Math.tan(grade)*v.z)
              }
            }
          }
        }
        q.frames.push({tag,minMesh,minTyre,grade,roll:p.tumbleRoll,end:p.tumblePitch,k:q.ticks.length,t:g.time,dt,s:p.s,body:m.position.toArray(),bodyAngles:m.rotation.toArray(),
          spring:body.position.toArray(),springAngles:body.rotation.toArray(),point:points.map(v=>v.toArray()),
          camera:c.position.toArray(),camAngles:c.rotation.toArray(),fov:c.fov,air,shock,
          physics:{v:p.v,air:p.airY,vy:p.airV,airborne:p.airborne,land:p.landings,flight:d?.flightAngle,pitch:p.pitch,heave:d?.deflection},
          fixed:points.map(v=>project(v,fixed)),chase:points.map(v=>project(v,c))})
        if(q.painted.has(tag))return false
        q.painted.add(tag);return true
      }
    },{edge,end,compound})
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
    if(edge)await p.evaluate(()=>{
      // Set approach position/speed, and yaw on the oblique approach.
      // No pitch, roll, angular rate or impulse is injected.
      const {race,p}=jumpQa.state(),r=race.ramps[0]
      if(jumpQa.compound)Object.assign(p,{x:r.x+.72,s:r.s-.8,v:85,yaw:1.05,airY:r.height*(1-.8/r.length)})
      else if(jumpQa.end)Object.assign(p,{x:r.x+.8,s:r.s-.8,v:85,yaw:.85,airY:r.height*(1-.8/r.length)})
      else Object.assign(p,{x:r.x+1.56,s:r.s-r.length-1,v:85})
      p.dynamics.longitudinal=p.dynamics.frontWheel=p.dynamics.rearWheel=p.v*Math.cos(p.yaw)
    })
    await p.keyboard.down('ArrowUp');await p.keyboard.down('ShiftLeft')
    try{tickNow=await advance(compound?338.85:end?334:edge?175.5:177)}finally{await p.keyboard.up('ShiftLeft');await p.keyboard.up('ArrowUp')}
    const receipt=await p.evaluate(()=>{
      const r=highwayReport(),gl=jumpQa.graphics.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
      return {build:r.build,phase:r.phase,arcade:r.arcade,handling:r.handling,hits:r.hits,lost:r.lost,
        glError:gl.getError(),backend:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
        ticks:jumpQa.ticks,frames:jumpQa.frames,painted:[...jumpQa.painted]}
    })
    if(edge&&outfile)await writeFile(outfile,JSON.stringify([{fps,...receipt}])+'\n')
    assert.deepEqual(errors,[])
    assert.equal(receipt.handling,'sport')
    assert.equal(receipt.phase,'drive');assert(receipt.arcade&&!receipt.hits&&!receipt.lost&&!receipt.glError,JSON.stringify({hits:receipt.hits,lost:receipt.lost,glError:receipt.glError,last:receipt.ticks.at(-1)?.s}))
    if(edge){
      const samples=receipt.frames.filter(f=>f.minMesh!=null)
      const spin=Math.max(...receipt.frames.map(f=>Math.abs(end?f.bodyAngles[0]-f.grade:f.bodyAngles[2])))
      assert(spin>2.65,'the renderer, not just the physics field, must turn over')
      assert(samples.length>=(end?8:3),'sample the real mesh as it approaches the road')
      const clearance=Math.min(...samples.map(f=>f.minMesh))
      assert(clearance>=-.005,'visible shell through deck: '+clearance)
      const tyres=end?Math.min(...samples.map(f=>f.minTyre)):null
      if(end)assert(tyres>=-.005,'visible tyre through deck: '+tyres)
      if(compound){
        const near=samples.filter(f=>f.physics.land&&!f.physics.airborne&&Math.cos(f.roll)<-.94&&Math.cos(f.end)<-.94)
        assert(near.length>=4,'actual dual inversion at touchdown')
        const hover=Math.max(...near.map(f=>Math.min(f.minMesh,f.minTyre)))
        assert(hover<.015,'air gap below the landed chassis: '+hover)
        console.log(JSON.stringify({compound:true,nearGround:near.length,hover}))
      }
      assert(receipt.ticks.some(t=>t.land===1),'land through the production loop')
      console.log(JSON.stringify({edge:true,end,fps,spin,clearance,tyres,samples:samples.length,land:receipt.ticks.find(t=>t.land===1).s}))
    }else{
      assert.equal(receipt.painted.length,7)
      assert(receipt.ticks.some(t=>t.throttle&&!t.airborne)&&receipt.ticks.some(t=>t.airborne&&t.vy>0)
        &&receipt.ticks.some(t=>t.airborne&&t.vy<0)&&receipt.ticks.some(t=>t.land===1))
    }
    results.push({fps,...receipt})
    console.log(JSON.stringify({fps,ticks:receipt.ticks.length,frames:receipt.frames.length,painted:receipt.painted,
      lift:receipt.ticks.find(t=>t.airborne).s,land:receipt.ticks.find(t=>t.land===1).s,hits:receipt.hits}))
    await ctx.close()
  }
  if(outfile)await writeFile(outfile,JSON.stringify(results)+'\n')
}finally{await browser?.close();await server?.close();await rm(out,{recursive:true,force:true})}
