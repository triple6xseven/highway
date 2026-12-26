import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Actual World, shipped road.wasm, model and texture. Fixed camera, simulation
// inputs, clocks and quality; no HUD/network/service worker or adaptive scaling.
// Add --count-transforms on both captures to count native matrix walks and actual Matrix4.compose calls;
// --expect-transform-savings on the second also requires identical image digests plus lower totals.
// Add --wet-downhill to both captures for 16 wet City/standalone samples on Violet Fang and Vesper Relay.
// Compare independent browser contexts, including a same-checkout A/A control.
// node tests/architecture-frame-parity.mjs --root=. --out=base.json
// node tests/architecture-frame-parity.mjs --root=../candidate --compare=base.json --expect-savings --out=after.json
const opt=(key)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.slice(key.length+3)
const root=resolve(opt('root')||fileURLToPath(new URL('../',import.meta.url)))
const cache=await mkdtemp(join(tmpdir(),'highway-frame-vite-'))
const modules=dirname(dirname(fileURLToPath(import.meta.resolve('vite/package.json'))))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}},
  plugins:[{name:'frame-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/frame-parity')return next()
    res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8><title>Frame parity</title><canvas id=world></canvas><canvas id=dash></canvas>')
  })}}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  const dns='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    dns,'--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[]
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const p=await ctx.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await p.goto(origin+'/frame-parity')
  console.error('Loading production World on loopback')
  const wetPass=process.argv.includes('--wet-downhill')
  const expectTransforms=process.argv.includes('--expect-transform-savings')
  const countTransforms=expectTransforms||process.argv.includes('--count-transforms')
  const result=await p.evaluate(async({wetPass,countTransforms})=>{
    let seed=42772
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{Race},{Arcade},{Drift},{tougeCourse,selectPass},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/race.js'),import('/src/arcade.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'auto',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,
      {ios:false,android:false,tier:'standard'},gfx,'ultra')
    w.setRange('far')
    const gl=w.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    let counts
    // Test realm only. Wrap Three's pinned primitive, not an app root that
    // can now skip the call entirely. The compose counter includes every
    // Matrix4.compose during the sampled draw, including car/instance work.
    if(countTransforms){
      const renderer=w.renderer,render=renderer.render
      renderer.render=function(scene,view){
        let proto=Object.getPrototypeOf(scene)
        while(proto&&!Object.hasOwn(proto,'updateWorldMatrix'))proto=Object.getPrototypeOf(proto)
        if(!proto)throw Error('Missing Object3D transform method')
        const visit=proto.updateMatrixWorld,matrix=Object.getPrototypeOf(scene.matrix),compose=matrix.compose
        proto.updateMatrixWorld=function(force){if(counts)counts.transformVisits++;return visit.call(this,force)}
        matrix.compose=function(p,q,s){if(counts)counts.matrixComposes++;return compose.call(this,p,q,s)}
        renderer.render=render
        return render.call(renderer,scene,view)
      }
    }
    for(const name of ['bufferData','bufferSubData']){
      const original=gl[name].bind(gl)
      gl[name]=function(...args){
        if(counts){
          const data=args[name==='bufferData'?1:2]
          const units=data?.BYTES_PER_ELEMENT??1,offset=args[3]??0,length=args[4]??0
          const bytes=typeof data==='number'?data:length?length*units:Math.max(0,(data?.byteLength??0)-offset*units)
          counts[name+'Calls']++;counts[name+'Bytes']+=bytes
        }
        return original(...args)
      }
    }
    const race=new Race(547),arcade=new Arcade(982),drift=new Drift(37),pass=new Drift(19)
    const cases=[]
    const init=()=>({bufferDataCalls:0,bufferDataBytes:0,bufferSubDataCalls:0,bufferSubDataBytes:0,...(countTransforms?{transformVisits:0,matrixComposes:0}:{})})
    async function run(label,g,config){
      const {menu=false,view='chase',s=0,moving=false,behind=false,world=false,rain=false,keepWeather=false,advance=null}=config
      if(rain)g.weather={rain:.7,wet:.9,fog:.25,dusk:.2,snow:0,flash:0,direction:.2,thunder:0}
      else if(!keepWeather)delete g.weather
      const draw=(dt)=>w.draw(g,menu,view,dt,0,false,world,false,behind)
      g.time=20;g.player.s=s;g.player.v=moving?30:0
      // Only deterministic elapsed time or the explicit pose changes between frames.
      for(let j=0;j<3;j++)draw(0)
      for(let j=0;j<2;j++){
        counts=init()
        if(moving){g.player.s=s+.5*(j+1);g.time+=1/60;advance?.(g.player.s)}
        draw(moving?1/60:0)
        const work=counts;counts=null
        const {draws,triangles,quality,samples,resolution,aa,reflections,shadows,lightFx,adaptiveQuality}=w.report()
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        // Reject uninitialized/near-constant captures before digesting them.
        let sum=0,sq=0,n=0
        for(let i=0;i<bytes.length;i+=4*43){const x=bytes[i];sum+=x;sq+=x*x;n++}
        const contrast=Math.sqrt(sq/n-(sum/n)**2)
        const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')
        cases.push({label:label+'-'+(j+1),sha256,draws,triangles,samples,quality,resolution,aa,reflections,shadows,lightFx,adaptiveQuality,
          contrast:Math.round(contrast*100)/100,work,glError:gl.getError()})
      }
    }
    if(wetPass){
      const [{City},{climbs,crest},{ridgePoint},{setWeather}]=await Promise.all([
        import('/src/city/drive.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/conditions.js')])
      const city=new City(23,0,'sport')
      const ready=performance.now()+60000
      for(let state; (state=w.requestCityVisuals())!=='ready';){
        if(state==='failed'||performance.now()>ready)throw Error('Could not load City renderer: '+state)
        await new Promise(resolve=>setTimeout(resolve,15))
      }
      for(const index of [4,10])for(const mode of ['standalone','city']){
        const gate=climbs[index],g=mode==='city'?city:pass
        selectPass(index)
        if(mode==='standalone')pass.course=tougeCourse(1,index)
        for(const [pose,s] of [[0,668],[1,1522]]){
          if(mode==='city'){
            const lane=ridgePoint(gate,crest-s);lane.azimuth+=Math.PI
            if(!city.travel(gate.id,0,lane))throw Error('Invalid City route pose')
          }
          setWeather(g,'rain')
          if(g.weather.rain!==1||g.weather.wet!==1||g.weather.dusk<.8)throw Error('Wrong rain fixture')
          // Replace the time-varying input with the real game forecast during this case.
          await run(mode+'-'+gate.id+'-wet-'+pose,g,{s,moving:true,keepWeather:true,
            advance:mode==='city'?(station)=>{
              // Reposition along the authored world-space descent, preserving
              // history on the second frame (unlike another travel/warp).
              const lane=ridgePoint(gate,crest-station)
              Object.assign(city.player,{x:lane.x,z:lane.z,climb:lane.climb,
                altitude:lane.altitude,azimuth:lane.azimuth+Math.PI,heading:lane.azimuth+Math.PI})
            }:null})
        }
      }
    }else{
      await run('menu-parked',race,{menu:true})
      await run('highway-sunset-forward',race,{s:85,moving:true})
      await run('highway-deep-rear',race,{s:760,moving:true,behind:true,rain:true})
      await run('highway-moonfall-bonnet',race,{s:1470,moving:true,view:'bonnet'})
      await run('arcade-plaza',arcade,{s:12})
      await run('drift-driver',drift,{s:144,moving:true,view:'driver'})
      selectPass(1);pass.course=tougeCourse(1,1)
      await run('pass-downhill',pass,{s:668,moving:true})
      selectPass(5);pass.course=tougeCourse(-1,5)
      await run('pass-uphill-rear',pass,{s:1260,moving:true,behind:true})
    }
    return {gpu,cases}
  },{wetPass,countTransforms})
  assert.deepEqual(errors,[])
  assert.equal(result.cases.length,16)
  for(const f of result.cases){
    assert(f.draws>0&&f.triangles>0&&f.contrast>8&&f.glError===0,JSON.stringify(f))
    assert.equal(f.quality,'ultra');assert.equal(f.adaptiveQuality,false);assert.equal(f.lightFx,false)
    assert.equal(f.reflections,true);assert.equal(f.shadows,116);assert.equal(f.aa,'auto')
    assert.deepEqual(f.resolution,[864,480])
  }
  assert(new Set(result.cases.map(f=>f.sha256)).size>=(wetPass?16:8),'Scene-change negative control')
  if(opt('out'))await writeFile(opt('out'),JSON.stringify(result,null,2)+'\n')
  const savings=process.argv.includes('--expect-savings')
  assert(!savings||!wetPass,'Wet Downhill is a visual control, not an expected transfer saving')
  assert(!savings||opt('compare'),'--expect-savings needs --compare=base.json')
  assert(!expectTransforms||opt('compare'),'--expect-transform-savings needs --compare=base.json')
  if(opt('compare')){
    const prior=JSON.parse(await readFile(opt('compare'),'utf8'))
    assert.equal(result.gpu,prior.gpu)
    const contract=({work,...frame})=>frame
    assert.deepEqual(result.cases.map(contract),prior.cases.map(contract),'Framebuffer or rendering contract differs')
    if(expectTransforms){
      for(const field of ['transformVisits','matrixComposes']){
        const sum=doc=>doc.cases.reduce((count,row)=>count+row.work[field],0)
        const before=sum(prior),after=sum(result)
        assert(Number.isFinite(before)&&before>after,field+': expected a measured A/B saving')
        assert(result.cases.every((row,i)=>row.work[field]<=prior.cases[i].work[field]),field+': per-frame regression')
        console.log(field+': '+before+' -> '+after)
      }
    }
    if(savings){
      assert(result.cases.every((f,i)=>f.work.bufferSubDataBytes<=prior.cases[i].work.bufferSubDataBytes),'Subdata regression')
      for(const name of ['menu-parked-1','arcade-plaza-1','highway-sunset-forward-1']){
        const field=doc=>doc.cases.find(f=>f.label===name).work.bufferSubDataBytes
        assert(field(result)<field(prior),'Expected reduced upload traffic: '+name)
      }
    }
  }
  const bytes=result.cases.reduce((n,f)=>n+f.work.bufferSubDataBytes,0)
  console.log(result.gpu+' | '+result.cases.length+' frames sampled; scene-wide subdata '+bytes+' bytes'+(opt('compare')?'; all frame digests and draw contracts match':''))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
