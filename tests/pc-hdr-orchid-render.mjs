// Fixed Orchid City pose. This is a synthetic Chromium/WebGL test of the
// actual scene attachment (before FXAA/ACES/bloom), not an iPhone benchmark.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  for(const mobile of [true,false]){
    const context=await browser.newContext({...mobile?devices['iPhone 11 Pro Max landscape']:{},
      viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
      await context.routeWebSocket('**/*',s=>s.close())
      await context.route('**/hdr-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><canvas id="dash"></canvas>'}))
      const page=await context.newPage(),errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(origin+'/hdr-fixture')
      const rows=await page.evaluate(async mobile=>{
        let seed=42772; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
        const [T,{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
        const gfx=normalizeGraphics({adaptiveQuality:false,aa:'auto',effects:'full',resolution:80,reflections:'full',pc:true,shadows:'auto'})
        const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:mobile,android:false,tier:'standard'},gfx,'ultra')
        let state,deadline=Date.now()+120000
        while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
        const r=w.renderer,gl=r.getContext(),draw=r.render.bind(r)
        const g=new City(23223,31,'sport');w.customize(31,0xffffff,false,0xffffff,'',0)
        if(!g.travel('glass',0,{x:-420,z:-495,azimuth:0}))throw Error('Fixture travel failed')
        g.time=21;g.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
        const rows=[];let capture=false,mode
        r.render=(scene,camera)=>{
          const result=draw(scene,camera),target=r.getRenderTarget()
          if(!capture||!target||!scene.isScene||target.width!==r.domElement.width||target.height!==r.domElement.height)return result
          const {width:W,height:H}=target,fb=r.properties.get(target).__webglFramebuffer
          const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
          try{
            const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE),isFloat=type===gl.FLOAT,isHalf=type===gl.HALF_FLOAT
            const pixels=isFloat?new Float32Array(W*H*4):isHalf?new Uint16Array(W*H*4):new Uint8Array(W*H*4)
            gl.readPixels(0,0,W,H,gl.RGBA,type,pixels)
            let nonfinite=0,above32=0,max=-Infinity,painted=0
            for(let i=0;i<pixels.length;i+=4){
              let visible=false
              for(let k=0;k<3;k++){
                const v=isHalf?T.DataUtils.fromHalfFloat(pixels[i+k]):isFloat?pixels[i+k]:pixels[i+k]/255
                if(!Number.isFinite(v)){nonfinite++;continue}
                above32+=v>32;max=Math.max(max,v);visible||=v>.002
              }
              painted+=visible
            }
            rows.push({mode,target:[W,H],samples:target.samples,hdr:target.texture.type===T.HalfFloatType,
              nonfinite,above32,max,painted,error:gl.getError()})
          }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev)}
          return result
        }
        try{
          for(const aa of ['auto','fxaa','auto']){
            gfx.aa=aa;w.setQuality('ultra',true)
            w.draw(g,false,'chase',0,0,false);mode=aa;capture=true;w.draw(g,false,'chase',0,0,false);capture=false
          }
          return rows
        }finally{w.dispose()}
      },mobile)
      console.log(JSON.stringify({mobile,rows}))
      assert.deepEqual(errors,[])
      assert.equal(rows.length,3,'Expected one primary scene attachment per draw')
      for(const row of rows){
        assert.equal(row.nonfinite,0);assert.equal(row.above32,0);assert.equal(row.error,0)
        assert(row.max>.1&&row.painted>1000,'Must actually render City')
        assert.equal(row.samples,0,'PC must never use a multisampled attachment')
        if(mobile)assert.equal(row.hdr,false,'iOS PC uses a normalized color attachment')
      }
    }finally{await context.close()}
  }
}finally{await browser?.close();await server.close()}
