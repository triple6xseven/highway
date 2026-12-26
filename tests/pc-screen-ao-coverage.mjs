import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Re-resolve the exact same live depth, AO and HDR colour once unconstrained
// and once with the production fast path. No frame advances between images.
// A third diagnostic resolve counts *shader samples requested*, not GPU time.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:641,height:373},serviceWorkers:'block'})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'ao-coverage'?
    r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  await ctx.routeWebSocket('**/*',s=>s.close())
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await p.goto(url+'ao-coverage')
  const rows=await p.evaluate(async()=>{
    const [{makeWorld},{Drift},{startPass},{City},{normalizeGraphics}]=await Promise.all([
      import('/src/world.js'),import('/src/drift.js'),import('/src/touge-run.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:80,shadows:'auto',reflections:'full',pc:true})
    gfx.experimental.ssao=true
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
    const r=w.renderer,gl=r.getContext(),render=r.render.bind(r)
    const read=()=>{const out=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,out);return out}
    let measure='',rows=[]
    const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing AO probe anchor: '+a);return s.replace(a,b)}
    r.render=(mesh,camera)=>{
      const m=mesh.material,s=m?.fragmentShader
      if(!measure||r.getRenderTarget()!==null||!m?.defines?.PC_AO||!s?.includes('resolveSceneAO'))return render(mesh,camera)
      const live=m.uniforms.aoLive.value
      if(!live)throw Error('Disabled AO: '+measure)
      const calls=r.info.render.calls
      render(mesh,camera)
      const active=read(),draws=r.info.render.calls-calls
      const gate='if(textureLod(aoMap,(vec2(base)+1.)/vec2(size),0.).a<.15)return rgb;'
      const change=shader=>{m.fragmentShader=shader;m.needsUpdate=true}
      try{
        change(replace(s,gate,''))
        render(mesh,camera)
        const reference=read()
        let mismatch=0
        for(let i=0;i<reference.length;i+=4)if(active[i]!==reference[i]||active[i+1]!==reference[i+1]||active[i+2]!==reference[i+2]||active[i+3]!==reference[i+3])mismatch++
        let count=s
        count=replace(count,'vec3 resolveSceneAO(', 'float oldReads=0.,newReads=0.;vec3 resolveSceneAO(')
        count=replace(count,gate,'bool possible=textureLod(aoMap,(vec2(base)+1.)/vec2(size),0.).a>=.15;oldReads=1.;newReads=1.+float(possible);')
        count=replace(count,'float total=0.,weight=0.;','oldReads+=4.;newReads+=4.*float(possible);float total=0.,weight=0.;')
        count=replace(count,'gl_FragColor=sRGBTransferOETF(image);','gl_FragColor=vec4(oldReads/255.,newReads/255.,0.,1.);')
        change(count);render(mesh,camera)
        const work=read()
        let oldReads=0,newReads=0,contacts=0
        for(let i=0;i<work.length;i+=4){oldReads+=work[i];newReads+=work[i+1];contacts+=work[i+1]===6}
        rows.push({scene:measure,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,draws,contacts,mismatch,oldReads,newReads,error:gl.getError()})
      }finally{change(s);render(mesh,camera);measure=''}
    }
    function check(g,label){
      for(let i=0;i<8;i++){g.time+=.05;w.draw(g,false,'chase',.05,0,false)}
      measure=label;w.draw(g,false,'chase',0,0,false)
      if(measure)throw Error('No measured resolve: '+label)
    }
    try{
      w.customize(31,0xc9c9de,false,0xffffff,'',0)
      for(const [index,s] of [[2,385],[4,900]]){
        const g=new Drift(23223,31)
        if(!startPass(g,'practice',1,{index}))throw Error('Route fixture')
        g.player.s=s;g.time=21;check(g,'Downhill '+index)
      }
      let state,deadline=Date.now()+100000
      while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
      const g=new City(23223,31,'sport')
      g.travel('solstice',0,{x:846,z:-921,azimuth:0});g.time=21
      check(g,'City')
      return rows
    }finally{r.render=render;w.dispose()}
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[]);assert.equal(rows.length,3)
  for(const a of rows){assert.equal(a.error,0);assert.equal(a.draws,1);assert.equal(a.mismatch,0);assert(a.contacts>0);assert(a.newReads<a.oldReads)}
}finally{await browser?.close();await server.close()}
