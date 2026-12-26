// Fixed gameplay poses, full native surface. Run inside a full Git checkout with Chromium.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const old=execFileSync('git',['cat-file','blob','b951ffba34cf653b31994a5384fd04149f680abf'],{cwd:root,encoding:'utf8'})
const oldURL='/src/city/__baseline_paving__.js',oldID=root+oldURL.slice(1)
const cacheDir=await mkdtemp(join(tmpdir(),'highway-paving-'))
const server=await createServer({root,configFile:false,logLevel:'error',cacheDir,optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js','three/addons/shaders/FXAAShader.js','jsqr','peerjs','qrcode']},plugins:[
  {name:'original-paving',resolveId(id){if(id===oldURL)return oldID},load(id){if(id===oldID)return old+'\nexport {vertex,fragment}'}}
],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,fileURLToPath(new URL('../../../',import.meta.resolve('three')))]}}})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const c=await browser.newContext({viewport:{width:1194,height:552},deviceScaleFactor:3,serviceWorkers:'block'})
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await c.route('**/pose',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="world"></canvas><div id="dash"></div>'}))
  const page=await c.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|CONTEXT_LOST/i.test(m.text()))errors.push(m.text()); if(m.text().startsWith('paving:'))console.log(m.text())})
  await page.goto(origin+'/pose')
  const rows=await page.evaluate(async benchmark=>{
    let seed=42772; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [{makeWorld},{City},{normalizeGraphics},old]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),import('/src/city/__baseline_paving__.js')])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
    let state,deadline=Date.now()+120000
    while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,20))}
    const g=new City(23223),r=w.renderer,gl=r.getContext(),draw=r.render.bind(r)
    const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
    const frames=[],rows=[],materials=new Map(),assign=variant=>{for(const [mesh,m] of materials)mesh.material=m[variant]}
    let capture=false
    r.render=(scene,camera)=>{
      if(capture){
        frames.push({scene,camera,target:r.getRenderTarget(),passMaterial:scene.material,clear:r.autoClear})
        scene.traverse(o=>{
          const m=o.material
          if(!m?.vertexShader?.includes('hasDistrictFinish')||materials.has(o))return
          let shared=[...materials.values()].find(ms=>ms[0]===m)
          if(!shared){
            const baseline=m.clone(),marker=m.clone()
            baseline.uniforms=marker.uniforms=m.uniforms
            // This archived shader accepts the old translation matrix. Feed it
            // the same transform from the current two-component tile format.
            baseline.vertexShader='attribute vec2 tileOrigin;\n'+old.vertex.replace('void main(){',
              'void main(){ mat4 instanceMatrix=mat4(1.); instanceMatrix[3].xz=tileOrigin;')
            baseline.fragmentShader=old.fragment
            marker.fragmentShader=m.fragmentShader.replace('gl_FragColor=sRGBTransferEOTF(vec4(veil(fogCity(color,dist),dist,v),1.));',
              'gl_FragColor=hasDistrictFinish==0?vec4(1.,0.,1.,1.):sRGBTransferEOTF(vec4(veil(fogCity(color,dist),dist,v),1.));')
            if(marker.fragmentShader===m.fragmentShader)throw Error('Missing ground marker')
            shared=[m,baseline,marker]
          }
          materials.set(o,shared)
        })
      }
      return draw(scene,camera)
    }
    async function timePaving(){
      // Same production camera, frustum, terrain, and shaders. Only this
      // optional software-GPU microbenchmark isolates the road and uses a
      // 640px-wide target. Readback forces completion; alternate to limit drift.
      const T=await import('/node_modules/three/build/three.module.js')
      const target=new T.WebGLRenderTarget(640,296),pixel=new Uint8Array(4)
      const [{scene,camera}]=frames,hidden=[]
      scene.traverse(o=>{if(o.isMesh&&o.visible&&!materials.has(o)){hidden.push(o);o.visible=false}})
      const samples=[[],[]]
      try{
        for(let round=-1;round<6;round++)for(const i of round%2===0?[0,1]:[1,0]){
          assign(i);r.setRenderTarget(target)
          const start=performance.now();draw(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          if(round>=0)samples[i].push(+(performance.now()-start).toFixed(2))
        }
      }finally{assign(0);for(const o of hidden)o.visible=true;r.setRenderTarget(null);target.dispose()}
      return {surface:[640,296],beforeMs:samples[1],afterMs:samples[0]}
    }
    const outputs=Array.from({length:4},()=>new Uint8Array(W*H*4))
    const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])n++;return n}
    for(const [name,spot,x,z,azimuth,rain,wet,fog] of [
      ['glass-dry','glass',685.65,-963.82,0,0,0,0],['copper-rain','giant',837,256,Math.PI,.72,.91,.26],
      ['temple-border','temple',-480+18,245,Math.PI,0,0,0],['drowned-court','astral',480+8,480+126,0,0,.62,.48]]){
      if(!g.travel(spot,0,{x,z,azimuth}))throw Error('Travel: '+name)
      g.time=20;g.weather={rain,wet,fog,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
      w.draw(g,false,'bonnet',0,0,false)
      frames.length=0;capture=true;w.draw(g,false,'bonnet',0,0,false);capture=false
      if(materials.size!==8||frames.length<2)throw Error('Failed to identify terrain/lens: '+materials.size+'/'+frames.length)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,outputs[3])
      let nativeMask=0
      for(let i=0;i<3;i++){
        assign(i)
        for(const {scene,camera,target,passMaterial,clear} of frames){
          if(passMaterial)scene.material=passMaterial
          r.autoClear=clear;r.setRenderTarget(target);draw(scene,camera)
        }
        if(i===2){
          // Count exact opaque ground markers before lens/bloom spreads them.
          r.readRenderTargetPixels(frames[0].target,0,0,W,H,outputs[i])
          const b=outputs[i]
          for(let j=0;j<b.length;j+=4)if(b[j]===255&&b[j+1]===0&&b[j+2]===255)nativeMask++
        }
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,outputs[i])
      }
      assign(0)
      let min=255,max=0;for(let i=0;i<outputs[0].length;i+=172){min=Math.min(min,outputs[0][i]);max=Math.max(max,outputs[0][i])}
      const {quality,adaptiveQuality,resolution}=w.report()
      rows.push({name,quality,adaptiveQuality,resolution,native:[W,H],nativeMask,repeat:diff(outputs[0],outputs[3]),changed:diff(outputs[0],outputs[1]),shortcutAffected:diff(outputs[0],outputs[2]),contrast:max-min,error:gl.getError()})
      if(benchmark&&rows.length<=2)rows.at(-1).isolatedSwiftShader=await timePaving()
      console.log('paving: '+JSON.stringify(rows.at(-1)))
    }
    w.dispose?.()
    return rows
  },process.argv.includes('--bench'))
  assert.deepEqual(errors,[])
  for(const row of rows){assert.deepEqual(row.native,[3014,1393]);assert.deepEqual(row.resolution,row.native);assert.equal(row.error,0);assert.equal(row.changed,0,row.name);assert.equal(row.repeat,0,row.name+' replay');assert.equal(row.quality,'ultra');assert.equal(row.adaptiveQuality,false);assert(row.contrast>50)}
  assert(rows[0].nativeMask>100000&&rows[1].nativeMask>100000,'Control must expose real visible road in dry and rainy neighbourhoods')
}finally{await browser?.close();await server.close();await rm(cacheDir,{recursive:true,force:true})}
