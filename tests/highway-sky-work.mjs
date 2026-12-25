// Real Menu → Solo Highway, in forced rain. Compare exact scene pixels and
// isolate the sky blend on its actual camera. Counts are source texture taps
// removed for visible sky pixels, not GPU counters, phone FPS or temperature.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Scene} from 'three'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),outDir=root+'.local/highway-sky-work'
const old=execFileSync('git',['show','7565fd6:src/horizon.js'],{cwd:root,encoding:'utf8'})
const module=await import('data:text/javascript;base64,'+Buffer.from(old.replace("'three'",JSON.stringify(import.meta.resolve('three')))).toString('base64'))
const scene=new Scene();module.makeHorizon(scene,{})
const before=scene.children.find(o=>o.renderOrder===90).material.fragmentShader
// Capture existing objects only. No replacements to game input, timing,
// weather, camera, shaders, AI, simulation or launch sequencing.
const edits=new Set()
await build({root,base:'./',logLevel:'error',build:{outDir},plugins:[{name:'observe-highway-sky',transform(code,id){
  if(id===root+'src/world.js'){
    const at='const lens=makeLens(renderer,{mobileSafePc:device.ios===true})';assert(code.includes(at));edits.add('renderer')
    return code.replace(at,at+';window.horizonProof={renderer,camera,Scene:T.Scene,Target:T.WebGLRenderTarget}')
  }
  if(id===root+'src/horizon.js'){
    const at='scene.add(sky,sun,sea)';assert(code.includes(at));edits.add('sky')
    return code.replace(at,at+';Object.assign(window.horizonProof,{sky,scene})')
  }
}}]});assert.equal(edits.size,2)
const server=await preview({root,base:'./',configFile:false,build:{outDir},logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:31,quality:'eco',handling:'pro',control:'touch',muted:true,weather:'rain',graphics:{adaptiveQuality:false,target:'30'}}))})
  const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())})
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await p.locator('#arcade').click();await p.waitForFunction(()=>{const r=highwayReport();return r.arcade&&r.phase==='drive'&&r.weather?.rain===1&&r.weatherDraw.curtain>0})
  const facts=await p.evaluate(before=>{
    const {renderer:r,camera,Scene,Target,sky,scene}=window.horizonProof,gl=r.getContext()
    const live=sky.material,old=live.clone(),tag=live.clone(),u=live.uniforms
    old.uniforms=tag.uniforms=u;old.fragmentShader=before
    // Mark only sky that survives depth tests. All buildings, road, cars,
    // rain and the rest of the real scene are the same in both submissions.
    tag.fragmentShader='void main(){gl_FragColor=vec4(.924,.019,.891,1.);}'
    const w=448,h=207,t=new Target(w,h),prev=r.getRenderTarget(),mini=new Scene()
    const proxy=sky.clone();mini.add(proxy);proxy.updateMatrixWorld(true)
    function draw(mat,whole){(whole?sky:proxy).material=mat;r.setRenderTarget(t);r.render(whole?scene:mini,camera)
      const a=new Uint8Array(w*h*4);r.readRenderTargetPixels(t,0,0,w,h,a);return a}
    const diff=(a,b)=>{let pixels=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d){pixels++;max=Math.max(max,d)}}return {pixels,max}}
    const ride=highwayReport(),entry={variant:ride.variant,phase:ride.phase,rain:ride.weather.rain,curtain:ride.weatherDraw.curtain,css:[innerWidth,innerHeight],buffer:ride.resolution,driver:'ZXC mobile'},rows=[]
    const prior=[u.submerged.value,u.magic.value,u.detail.value,u.resolution.value.clone()]
    try{
      u.resolution.value.set(w,h)
      for(const [name,deep,magic,detail,whole,skipped] of [
        ['live rain',prior[0],prior[1],prior[2],true,4],['air full detail',0,0,2,false,4],['first shore sample',.00001,0,1,false,0],['shore',.37,0,1,false,0],['last shore sample',.99999,0,1,false,0],['shore into moon',.92,.74,2,false,0],['sea',1,0,0,false,3],['sea high',1,0,2,false,6],['moon',1,1,2,false,8]
      ]){
        u.submerged.value=deep;u.magic.value=magic;u.detail.value=detail
        const a=draw(old,whole),b=draw(live,whole),c=draw(old,whole),marker=draw(tag,whole),changed=diff(a,b),count=diff(b,marker).pixels
        rows.push({name,deep,magic,detail,changed,repeat:diff(a,c),visible:count,omittedTaps:count*skipped,glError:gl.getError()})
      }
    }finally{sky.material=live;[u.submerged.value,u.magic.value,u.detail.value]=prior;u.resolution.value.copy(prior[3]);r.setRenderTarget(prev);old.dispose();tag.dispose();t.dispose()}
    return {entry,viewport:[w,h],rows}
  },before)
  console.log(JSON.stringify(facts));assert.deepEqual(errors,[])
  assert.equal(facts.entry.variant,31);assert.equal(facts.rows[0].deep,0)
  for(const row of facts.rows){assert.equal(row.glError,0,row.name);assert.equal(row.repeat.pixels,0,row.name);assert.ok(row.changed.max<=(row.deep===1?1:0)&&row.changed.pixels<=Math.ceil(row.visible*.0001),row.name+' byte parity');assert.ok(row.visible>1000,row.name)}
}finally{await browser?.close();await server.close()}
