// Fixed parked game cameras: optional prior checkout is run through its own
// real world and tiles. Synthetic spectral values only, no radio/sound files.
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
 page.on('console',m=>{if(m.text().startsWith('atelier-proof '))console.log(m.text())})
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
 await page.goto(origin+'/looker')
 const rows=await page.evaluate(async()=>{
  const [{makeWorld},{Drift},{tougeCourse,selectPass},{normalizeGraphics},{setWeather}]=await Promise.all([import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js'),import('/src/conditions.js')])
  const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
  const world=await makeWorld(canvas,dash,null,{ios:false,android:false,tier:'standard'},graphics,'high'),gl=world.renderer.getContext()
  const g=new Drift(519,29);g.player.v=g.player.vx=g.player.yaw=0;g.time=22;setWeather(g,'clear');selectPass(16);g.course=tougeCourse(1,16);world.customize(29,0x3665af,false,0xccccff)
  const idle={bands:new Float32Array(16),bass:0,level:0,pulse:0,active:false}
  function draw(f){world.draw(g,false,'chase',0,0,false,false,false,false,false,null,null,null,null,null,null,null,f)}
  function snap(){const [w,h]=world.report().resolution,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b)
   const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),img=cx.createImageData(w,h)
   for(let y=0;y<h;y++)img.data.set(b.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);cx.putImageData(img,0,0);return c.toDataURL().split(',')[1]}
  const out=[],render=world.renderer.render.bind(world.renderer)
  let off=false,layers
  world.renderer.render=(scene,cam)=>{
    const parent=scene.getObjectByName('Bassline Kinetic Sculptures')
    if(!parent||!parent.children.length)return render(scene,cam)
    layers=parent.children
    const saved=layers.map(m=>m.visible)
    const lod=parent.material.uniforms.atelierReach,range=lod.value
    if(off){for(const m of layers)m.visible=false;lod.value=0}
    try{return render(scene,cam)}finally{lod.value=range;layers.forEach((m,i)=>m.visible=saved[i])}
  }
  function pixels(){const [w,h]=world.report().resolution,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);return b}
  function changed(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>4)n++;return n}
  // Load before sampling; Vite dev and production builds deliver this only on this route.
  await import('/src/course-design/bassline-instrument-library.js')
  for(const s of [12,87,165,443,787,1086]){g.player.s=s;g.player.x=0;for(let i=0;i<5;i++){await new Promise(r=>requestAnimationFrame(r));draw(idle)}
   if(layers?.length!==3)throw Error('Missing production instrument kits')
   // Hold camera, time, terrain, traffic and all lights identical. Only our
   // near geometry is removed for the before image; neither call advances game state.
   let shotA,shotB,baseline,now,statsA,statsB
   const inspect=world.renderer.render
   const compare=(sc,cam)=>{if(!sc.getObjectByName('Bassline Kinetic Sculptures'))return inspect(sc,cam)
     off=true;world.renderer.info.reset();inspect(sc,cam);baseline=pixels();statsA=[world.renderer.info.render.calls,world.renderer.info.render.triangles]
     off=false;world.renderer.info.reset();inspect(sc,cam);now=pixels();statsB=[world.renderer.info.render.calls,world.renderer.info.render.triangles]}
   off=true;world.renderer.render=inspect;draw(idle);shotA=snap();off=false;world.renderer.render=compare;draw(idle);shotB=snap();world.renderer.render=inspect
   console.log('atelier-proof '+s+': '+changed(baseline,now)+' changed pixels')
   out.push({s,before:shotA,after:shotB,changed:changed(baseline,now),draws:statsB[0]-statsA[0],tris:statsB[1]-statsA[1],instances:layers.map(m=>m.geometry.instanceCount)})
  }
  if(gl.getError()!==0||gl.isContextLost())throw Error('WebGL failure');world.dispose();return out
 })
 assert.deepEqual(errors,[]);for(const r of rows){if(dir)for(const mode of ['before','after'])await writeFile(join(dir,r.s+'-'+mode+'.png'),Buffer.from(r[mode],'base64'));delete r.before;delete r.after}
 console.log(JSON.stringify(rows));for(const r of rows){assert(r.draws>=1&&r.draws<=3);assert(r.tris<45000)};assert(rows.every(r=>r.changed>1600),'every representative parked view must visibly change from its old silhouette')
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
