// Expose only moving fittings and render a monochrome mask. Changes here
// can only come from the production vertex program, not brightness or time.
import assert from 'node:assert/strict'
import {mkdtemp,realpath,mkdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const opts=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
const root=resolve(opts.root||fileURLToPath(new URL('../',import.meta.url))),cache=await mkdtemp(join(tmpdir(),'bassline-atelier-'))
const dir=opts.photos; if(dir)await mkdir(dir,{recursive:true})
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/looker',(_q,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:100%;height:100%;position:fixed;inset:0}</style><canvas id="canvas"></canvas><div id="dash"></div>')})
let browser
try {
 await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
 const page=await browser.newPage({viewport:{width:896,height:414}}),errors=[]
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
 await page.goto(origin+'/looker')

 const rows=await page.evaluate(async()=>{
  const [T,{makeBasslineKinetic},{mountainSampler,tougeCourse,tougeLength}]=await Promise.all([
    import('/node_modules/three/build/three.module.js'),import('/src/course-design/bassline-kinetic.js'),import('/src/touge-track.js')])
  const sampler=mountainSampler(16),half=tougeCourse(1,16).halfWidth,lap=sampler.point(tougeLength,0,new T.Vector3())
  const scene=new T.Scene(),u={detail:{value:1},valleyRange:{value:335},musicBands:{value:new Float32Array(16)},musicActive:{value:0},musicPulse:{value:0},
    musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()},musicAccent:{value:new T.Vector3()}}
  const layer=makeBasslineKinetic(scene,u),eye=new T.Vector3(),mat=new T.Matrix4(),draw=()=>layer.update(sampler,half,mat,eye,lap)
  draw();await import('/src/course-design/bassline-instrument-library.js');await new Promise(r=>setTimeout(r,0));draw()
  const pieces=scene.children[0].children
  const rr=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});rr.setSize(300,300,false);rr.setClearColor(0)
  const gl=rr.getContext(),proof=[],cam=new T.OrthographicCamera(-16.5,16.5,16.5,-16.5,1,160)
  function frame(sc){rr.render(sc,cam);const a=new Uint8Array(300*300*4);gl.readPixels(0,0,300,300,gl.RGBA,gl.UNSIGNED_BYTE,a);return a}
  function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)n+=(a[i]>120)!==(b[i]>120);return n}
  for(const [k,m] of pieces.entries()){
    const sc=new T.Scene(),g=m.geometry.clone(),f=g.attributes.fittings,idx=g.index.array
    const ic=[];for(let i=0;i<idx.length;i+=3)if(f.getY(idx[i])!==0)ic.push(idx[i],idx[i+1],idx[i+2])
    g.setIndex(ic);g.attributes.seat.setXYZW(0,0,0,0,1);g.attributes.basis.setXY(0,1,0);g.instanceCount=1
    const shader=m.material.clone();shader.uniforms=m.material.uniforms;shader.fragmentShader='void main(){gl_FragColor=vec4(1.);}'
    const mesh=new T.Mesh(g,shader);mesh.frustumCulled=false;sc.add(mesh)
    const h=k===0?24.5:k===1?17:19;cam.position.set(k===2?18:6,h+5,55);cam.lookAt(0,h,0);cam.updateMatrixWorld()
    u.musicActive.value=0;u.musicEnergy.value.setScalar(0);u.musicPhase.value.setScalar(0);u.musicAccent.value.setScalar(0);u.musicBands.value.fill(0)
    const quiet=frame(sc)
    u.musicEnergy.value.setScalar(.81);u.musicPhase.value.set(.235,.315,.605);u.musicBands.value.fill(.89);u.musicAccent.value.setScalar(.9)
    const stale=frame(sc);u.musicActive.value=1;const force=frame(sc)
    u.musicAccent.value.setScalar(0);const sustain=frame(sc)
    u.musicPhase.value.setScalar(0);const alternate=frame(sc)
    proof.push({instrument:m.name,maskChanged:diff(quiet,force),stale:diff(quiet,stale),accentOnly:diff(sustain,force),phaseOnly:diff(alternate,sustain)})
    g.dispose();shader.dispose()
  }
  if(gl.getError()||gl.isContextLost())throw Error('WebGL failure')
  layer.release();rr.dispose();return proof
 })
 console.log(JSON.stringify(rows));assert.deepEqual(errors,[]);assert.equal(rows.length,3)
 for(const [i,r] of rows.entries()){assert.equal(r.stale,0);assert(r.maskChanged>20);assert(r.accentOnly>12);if(i<2)assert(r.phaseOnly>20)}
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
