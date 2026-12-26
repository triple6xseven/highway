// Actual City / PC mobile renderer. Compare the old shader body on the
// identical scene, camera, textures and draw calls, not a mock GPU timer.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'asphalt-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'asphalt-fixture')
  const result=await page.evaluate(async()=>{
    const check=(v,m)=>{if(!v)throw Error(m)}
    let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({pc:true,adaptiveQuality:false,aa:'none',effects:'full',resolution:80,reflections:'full',shadows:'off'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
    let status;const deadline=Date.now()+90000
    while((status=w.requestCityVisuals())!=='ready'){if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status);await new Promise(r=>setTimeout(r,20))}
    const g=new City(23223),gl=w.renderer.getContext()
    if(!g.travel('solstice',0,{x:846,z:-921,azimuth:Math.atan2(12,16)}))throw Error('Invalid City parking')
    g.time=20;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
    // Recover the exact old expressions. All unrelated material code stays
    // byte-identical; verify each substitution before using it as a control.
    const originals=new Map(),choose=(s,a,b)=>{check(s.includes(a),'Missing control anchor: '+a);return s.replace(a,b)}
    function old(s){
      s=choose(s,'if(dist>=62.||max(col.r,max(col.g,col.b))>=.85)return col;','if(dist>62.)return col;')
      s=choose(s,'if(maps&&pcParallaxFx>.5&&close>.001){','if(pcParallaxFx>.5&&close>.001){')
      s=choose(s,'vec4 mat=maps?textureGrad(pcAsphalt,uv,duX,duY):vec4(.5,.5,.65,1.);','vec4 mat=textureGrad(pcAsphalt,uv,duX,duY);')
      return choose(s,'if(pcSurfaceDetail>.5&&relief>.001)','if(relief>.001)')
    }
    let mode='new'
    const render=w.renderer.render.bind(w.renderer)
    w.renderer.render=(scene,cam)=>{
      scene.traverse?.(o=>{
        const m=o.material
        if(!m?.fragmentShader?.includes('cityAsphalt(asphalt'))return
        if(!originals.has(m))originals.set(m,m.fragmentShader)
        const current=originals.get(m)
        let source=current
        if(mode==='old')source=old(current)
        else if(mode==='noRelief')source=choose(current,'if(pcSurfaceDetail>.5&&relief>.001)','if(false)')
        if(m.fragmentShader!==source){m.fragmentShader=source;m.needsUpdate=true}
      })
      render(scene,cam)
    }
    function draw(which){
      mode=which
      for(let i=0;i<4;i++)w.draw(g,false,'bonnet',0,0,false)
      const p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
      const r=w.report()
      return {p,draw:r.draws,triangles:r.triangles,error:gl.getError(),resolution:r.resolution}
    }
    function diff(a,b){let pixels=0,max=0;for(let i=0;i<a.p.length;i+=4){let d=0;for(let k=0;k<4;k++)d=Math.max(d,Math.abs(a.p[i+k]-b.p[i+k]));pixels+=d>0;max=Math.max(max,d)}return {pixels,max}}
    const rows=[]
    for(const wet of [false,true]){
      g.weather.rain=+wet;g.weather.wet=+wet
      // Reset both controls consistently; render before each shader switch.
      gfx.experimental.surfaceMaps=true;w.setQuality('ultra',true)
      const before=draw('old'),candidate=draw('new')
      gfx.experimental.surfaceMaps=false;w.setQuality('ultra',true)
      const ignoredMaster=draw('old'),fixedMaster=draw('new'),reference=draw('noRelief')
      rows.push({wet,enabled:diff(before,candidate),masterOld:diff(ignoredMaster,reference),masterFixed:diff(fixedMaster,reference),
        drawCalls:[before.draw,candidate.draw,ignoredMaster.draw,fixedMaster.draw,reference.draw],triangles:[before.triangles,candidate.triangles,ignoredMaster.triangles,fixedMaster.triangles,reference.triangles],resolution:reference.resolution,errors:[before.error,candidate.error,ignoredMaster.error,fixedMaster.error,reference.error]})
    }
    const materials=originals.size;w.dispose()
    // Highway's separate shader must obey the same exact zero-contribution
    // and unused-texture rules, including individual material toggles.
    const [T,{surface},{Visibility},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/surface.js'),import('/src/visibility.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const roadScene=new T.Scene(),road=surface(roadScene,new WebAssembly.Instance(binary).exports),u=road.u
    const r=new T.WebGLRenderer({antialias:false}),width=320,height=180,target=new T.WebGLRenderTarget(width,height)
    const cam=new T.PerspectiveCamera(54,width/height,.23,520)
    cam.position.set(.13,2.32,6);cam.lookAt(.12,.91,-9)
    new Visibility(u).update(0,'ultra',0)
    u.storm={value:new T.Vector4()};u.resolution.value.set(width,height);u.aspect.value=width/height
    u.clock.value=13.7;u.detail.value=u.fullMirror.value=1
    road.setPcEffects(true);const material=roadScene.children[0].material,shader=material.fragmentShader
    let oldRoad=choose(shader,'if(eye>=62.||max(col.r,max(col.g,col.b))>=.85)return col;','if(eye>62.)return col;')
    oldRoad=choose(oldRoad,'if(maps&&pcParallaxFx>.5&&close>.001){','if(pcParallaxFx>.5&&close>.001){')
    oldRoad=choose(oldRoad,'vec4 mat=maps?textureGrad(pcAsphalt,uv,duX,duY):vec4(.5,.5,.65,1.);','vec4 mat=textureGrad(pcAsphalt,uv,duX,duY);')
    const roadRows=[];r.setRenderTarget(target)
    for(const controls of [[1,1,1,1],[0,0,0,1],[0,1,0,1],[1,0,1,0]])for(const wet of [0,.9]){
      for(const [i,key] of ['pcNormalMap','pcRoughnessMap','pcMaterialAO','pcParallaxFx'].entries())u[key].value=controls[i]
      u.storm.value.set(wet,wet,0,0);road.update(901,79,false,false,false)
      function snap(source){material.fragmentShader=source;material.needsUpdate=true;r.render(roadScene,cam)
        const p=new Uint8Array(width*height*4);r.readRenderTargetPixels(target,0,0,width,height,p)
        return {p,error:r.getContext().getError()}}
      const a=snap(oldRoad),b=snap(shader);let painted=0
      for(let i=0;i<b.p.length;i+=4)painted+=!!(b.p[i]||b.p[i+1]||b.p[i+2])
      roadRows.push({controls,wet,delta:diff(a,b),painted,errors:[a.error,b.error]})
    }
    target.dispose();r.dispose();return {rows,materials,roadRows}
  })
  console.log(JSON.stringify({result,errors}));assert.deepEqual(errors,[]);assert.ok(result.materials>0)
  for(const row of result.rows){
    assert.deepEqual(row.enabled,{pixels:0,max:0})
    assert.ok(row.masterOld.pixels>0,'the old master still performed unintended visible relief work')
    assert.deepEqual(row.masterFixed,{pixels:0,max:0})
    assert(row.drawCalls.every(k=>k===row.drawCalls[0]));assert(row.triangles.every(k=>k===row.triangles[0]));assert(row.errors.every(k=>k===0))
  }
  for(const row of result.roadRows){assert.deepEqual(row.delta,{pixels:0,max:0});assert(row.painted>1000);assert(row.errors.every(k=>k===0))}
}finally{await browser?.close();await server.close()}
