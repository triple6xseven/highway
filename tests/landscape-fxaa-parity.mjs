// A/B actual course renders at 1194×552 CSS, DPR 3, Ultra + FXAA.
// Pass --msaa for the native iOS report’s 2× MSAA + FXAA configuration.
// Compare the two real resolve programs on the same captured scene/bloom
// textures. One synthetic station per route, not a mobile FPS benchmark.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const msaa=process.argv.includes('--msaa')
const root=fileURLToPath(new URL('../',import.meta.url))
const dependencies=await realpath(root+'node_modules')
const old=execFileSync('git',['show','f0bc1987fe:src/lens.js'],{cwd:root,encoding:'utf8'})
const oldModule=root+'src/__fxaa_before__.js'
const server=await createServer({root,configFile:false,logLevel:'error',plugins:[{
  name:'previous-fxaa',resolveId(id){if(id==='/src/__fxaa_before__.js')return oldModule},
  load(id){if(id===oldModule)return old}
}],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dependencies]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:1194,height:552},deviceScaleFactor:3,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.route('**/fxaa-fixture',r=>r.fulfill({contentType:'text/html',body:
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="world"></canvas><div id="dash"></div>'}))
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(e.text()))errors.push(e.text())
    if(e.text().startsWith('fixture:'))console.error(e.text())
  })
  await page.goto(url+'fxaa-fixture')
  const data=await page.evaluate(async msaa=>{
    let seed=42772
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{makeLens:oldLens},{Drift},{City},{climbs,crest},{ridgePoint},
      {tougeCourse,selectPass},{normalizeGraphics},{setWeather}]=await Promise.all([
      import('/src/world.js'),import('/src/__fxaa_before__.js'),import('/src/drift.js'),import('/src/city/drive.js'),
      import('/src/city/climbs.js'),import('/src/city/ridge-road.js'),import('/src/touge-track.js'),
      import('/src/graphics.js'),import('/src/conditions.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:msaa?'msaa':'fxaa',effects:'full'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,
      {ios:true,android:false,tier:'standard'},gfx,'ultra')
    const r=w.renderer,gl=r.getContext(),draw=r.render.bind(r)
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
    const output=()=>{
      const rgba=new Uint8Array(width*height*4)
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      return rgba
    }
    let mesh,camera,before
    // Capture the previous compiled fragment source without allocating a
    // second live scene or duplicating the current renderer's framebuffers.
    const thin={getContext:()=>({DRAW_FRAMEBUFFER:0,DEPTH_ATTACHMENT:0,invalidateFramebuffer(){}}),
      capabilities:r.capabilities,setRenderTarget(){},
      info:{reset(){}},render(node){if(node?.material?.fragmentShader?.includes('vec4 ApplyFXAA('))before=node.material.fragmentShader}}
    const previous=oldLens(thin)
    previous.draw(null,null)
    previous.releaseGPU()
    if(!before)throw Error('Missing previous lens program')
    r.render=(node,view)=>{
      if(node?.material?.fragmentShader?.includes('vec4 ApplyFXAA(')){mesh=node;camera=view}
      return draw(node,view)
    }
    const rows=[]
    function compare(name,g){
      let shader
      w.draw(g,false,'chase',0,0,false)
      if(!mesh||!camera)throw Error('Missing resolve for '+name)
      const live=mesh.material,old=live.clone(),tagged=live.clone()
      old.uniforms=tagged.uniforms=live.uniforms
      old.fragmentShader=before
      tagged.fragmentShader='bool fxaaFlat = false;\n'+live.fragmentShader
        .replace('} return color;','} else { fxaaFlat = true; } return color;')
        .replace('gl_FragColor=sRGBTransferOETF(image);','gl_FragColor=vec4(float(fxaaFlat),texelFetch(region,ivec2(vUv*vec2(textureSize(bloom,0))*.5),0).r,0.,1.);')
      if(!tagged.fragmentShader.includes('fxaaFlat = true;'))throw Error('Missing low-contrast marker')
      const render=mat=>{
        mesh.material=mat
        draw(mesh,camera)
        return output()
      }
      try{
        const native=render(live),baseline=render(old),mask=render(tagged)
        let different=0,flat=0,empty=0,min=255,max=0
        for(let i=0;i<native.length;i+=4){
          for(let channel=0;channel<4;channel++)if(native[i+channel]!==baseline[i+channel]){different++;break}
          if(mask[i]===255)flat++
          if(mask[i+1]===0)empty++
          min=Math.min(min,native[i]);max=Math.max(max,native[i])
        }
        const {quality,aa,samples,adaptiveQuality,lightFx}=w.report()
        rows.push({name,buffer:[width,height],quality,aa,samples,adaptiveQuality,lightFx,different,flat,
          pixels:width*height,empty,regionBytes:live.uniforms.region.value.image.width*live.uniforms.region.value.image.height,
          contrast:max-min,error:gl.getError()})
      }finally{mesh.material=live;old.dispose();tagged.dispose()}
      console.log('fixture: '+JSON.stringify(rows.at(-1)))
    }
    try{
      console.log('fixture: direct fixed Ultra render '+width+'×'+height)
      const sunline=new Drift(519,29)
      selectPass(11);sunline.course=tougeCourse(1,11)
      sunline.player.s=1460;sunline.player.v=31;sunline.time=22;setWeather(sunline,'clear')
      compare('Sunline FM · clear',sunline)
      const city=new City(23,29,'sport'),last=climbs[7],lane=ridgePoint(last,crest-1510)
      lane.azimuth+=Math.PI
      if(!city.travel(last.id,0,lane))throw Error('Invalid City route pose')
      city.player.v=26;city.time=22;setWeather(city,'clear')
      const deadline=performance.now()+90000
      for(let state;(state=w.requestCityVisuals())!=='ready';){
        if(state==='failed'||performance.now()>deadline)throw Error('City preparation: '+state)
        await new Promise(resolve=>setTimeout(resolve,15))
      }
      compare('Last Aurora / City · clear',city)
      setWeather(city,'rain')
      compare('Last Aurora / City · rain',city)
      return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,rows}
    }finally{w.dispose()}
  },msaa)
  assert.deepEqual(errors,[])
  assert.deepEqual(data.viewport,[1194,552]);assert.equal(data.dpr,3);assert.equal(data.rows.length,3)
  for(const row of data.rows){
    assert.deepEqual(row.buffer,[3014,1393]);assert.equal(row.quality,'ultra');assert.equal(row.aa,msaa?'msaa':'fxaa')
    assert.equal(row.samples,msaa?2:0);assert.equal(row.adaptiveQuality,false);assert.equal(row.lightFx,false)
    assert.equal(row.error,0);assert.equal(row.different,0,row.name)
    assert(row.contrast>100&&row.flat>10000&&row.flat<row.pixels,row.name)
    // A skip saves five bloom samples; the R8 lookup and nine small-pass
    // fetches per block must not be hidden from the work estimate.
    assert(row.regionBytes===302*140&&row.empty<row.pixels&&5*row.empty>row.pixels+9*row.regionBytes,row.name)
    console.log(JSON.stringify(row))
  }
}finally{await browser?.close();await server.close()}
