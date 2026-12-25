// Actual production sky material: compare the previous sun and new
// Frequency Star at fixed parked cameras. Synthetic numeric analyser values
// only. No stream/audio fetch, external site, or uploaded music.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'frequency-star-'))
const base=process.argv.find(s=>s.startsWith('--base='))?.slice(7)
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const virtual=new Map()
if(base)for(const file of ['touge-sky','touge-bassline-sky']){
  let code=execFileSync('git',['show',base+':src/'+file+'.js'],{cwd:root,encoding:'utf8'})
  if(file==='touge-sky')code=code.replace("'./touge-bassline-sky.js'","'./__star-old-touge-bassline-sky.js'")
  virtual.set(join(root,'src/__star-old-'+file+'.js'),code)
}
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'star-ab',enforce:'pre',resolveId(id){
    if(id.startsWith('/src/__star-old-'))return join(root,id)
    if(id.startsWith('./__star-old-'))return join(root,'src',id)
  },load(id){return virtual.get(id)}}]})
server.middlewares.use('/star-proof',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8>')})
let browser
try{
  if(photos)await mkdir(photos,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await page.goto(origin+'/star-proof')
  const result=await page.evaluate(async useBase=>{
    const [T,{passSky},{asphalt}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/touge-sky.js'),import('/src/asphalt.js')])
    const old=useBase?(await import('/src/__star-old-touge-sky.js')).passSky:null
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),gl=renderer.getContext(),noise=asphalt()
    const u={clock:{value:2},rough:{value:noise},musicBass:{value:0},musicPulse:{value:0},musicLevel:{value:0},
      musicBands:{value:new Float32Array(16)},musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()}}
    const camera=new T.PerspectiveCamera(54,1,.1,850),scene=new T.Scene(),sky=passSky(scene,u)
    const priorScene=new T.Scene(),prior=old?.(priorScene,u)
    const mesh=scene.children[0],geometry=mesh.geometry
    let w,h,heading
    function setCamera(width,height,head){
      w=width;h=height;heading=head
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();camera.position.set(0,6.1,10)
      camera.rotation.set(-.065,0,0,'YXZ');camera.updateMatrixWorld()
    }
    function zero(clock=2){
      u.clock.value=clock;u.musicBands.value.fill(0);u.musicBass.value=u.musicLevel.value=u.musicPulse.value=0
      u.musicEnergy.value.setScalar(0);u.musicPhase.value.setScalar(0)
    }
    function band(i,phase=0){
      zero()
      const ranges=[[0,4],[4,10],[10,16]],range=ranges[i]
      u.musicBands.value.fill(.92,...range);u.musicLevel.value=.48
      if(i===0)u.musicBass.value=.92
      u.musicEnergy.value.setComponent(i,.9);u.musicPhase.value.setComponent(i,phase)
    }
    function capture(root=scene,update=sky,route=16,shot=false){
      update(camera,heading,800,camera,route)
      renderer.render(root,camera)
      const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      return {a,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures,
        png:shot?renderer.domElement.toDataURL('image/png').split(',')[1]:null}
    }
    function diff(a,b){
      let changed=0,large=0,sum=0,max=0,lit=0,warm=0,chroma=0,white=0,opaque=0
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        const hi=Math.max(a[i],a[i+1],a[i+2]),lo=Math.min(a[i],a[i+1],a[i+2]);if(hi)lit++
        if(a[i]>142&&a[i]>a[i+2]*1.35&&a[i]>a[i+1]*.92)warm++
        if(hi>50&&hi-lo>33)chroma++
        if(lo>246)white++
        if(a[i+3]===255)opaque++
        if(d>2)changed++;if(d>75)large++;sum+=d;max=Math.max(max,d)
      }
      return {changed,large,mean:sum/(a.length/4),max,lit,warm,chroma,white,opaque}
    }
    const rows=[],shots=[]
    for(const [width,height,head] of [[896,414,0],[414,896,0],[896,414,.65],[896,414,Math.PI]]){
      setCamera(width,height,head);zero()
      const quiet=capture(scene,sky,16,true),name=`${width}-${head.toFixed(2)}`
      shots.push({name:name+'-quiet',png:quiet.png})
      zero(11);const calm=capture()
      const phases=[],response=[],frames=[]
      for(let i=0;i<3;i++){
        band(i,.12);const a=capture(scene,sky,16,true)
        shots.push({name:name+'-'+['bass','mid','high'][i],png:a.png})
        band(i,.63);const b=capture(scene,sky,16,true)
        shots.push({name:name+'-'+['bass','mid','high'][i]+'-moving',png:b.png})
        phases.push(diff(a.a,b.a));response.push(diff(quiet.a,a.a));frames.push(a,b)
        band(i,.9999);const before=capture();band(i,.0001);const after=capture()
        const seam=diff(before.a,after.a);if(seam.mean>.5)throw Error('Discontinuous audio cycle: '+JSON.stringify(seam))
      }
      zero();u.musicPulse.value=1;const pulse=capture()
      zero();const restored=capture()
      camera.position.set(900,-30,65);camera.updateMatrixWorld();const moved=capture()
      camera.position.set(0,6.1,10);camera.updateMatrixWorld()
      let previous=null
      if(prior){const p=capture(priorScene,prior,16,true);previous={...diff(p.a,p.a),draws:p.draws,tris:p.tris};shots.push({name:name+'-previous',png:p.png})}
      rows.push({size:[w,h],heading:head,quiet:diff(quiet.a,quiet.a),previous,calm:diff(quiet.a,calm.a),
        response,phases,distinct:diff(frames[0].a,frames[4].a),pulse:diff(quiet.a,pulse.a),restored:diff(quiet.a,restored.a),moved:diff(quiet.a,moved.a),
        draws:quiet.draws,tris:quiet.tris,textures:quiet.textures,
        allSame:frames.every(x=>x.draws===quiet.draws&&x.tris===quiet.tris&&x.textures===quiet.textures)})
    }
    const other=[]
    setCamera(896,414,0)
    for(const route of [8,11,13,15]){
      zero();const a=capture(scene,sky,route)
      band(0,.63);const b=capture(scene,sky,route)
      let original=null
      if(prior){zero();const oldShot=capture(priorScene,prior,route);original=diff(a.a,oldShot.a)}
      other.push({route,reactive:diff(a.a,b.a),original})
    }
    if(mesh.geometry!==geometry)throw Error('Sky sphere changed')
    const error=gl.getError();sky.release();prior?.release();noise.dispose();renderer.dispose()
    return {rows,other,error,shots}
  },!!base)
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  if(photos)for(const row of result.shots)await writeFile(join(photos,row.name+'.png'),Buffer.from(row.png,'base64'))
  for(const row of result.rows){
    console.log(JSON.stringify(row))
    const pixels=row.size[0]*row.size[1],front=row.heading===0
    assert.equal(row.quiet.lit,pixels);assert.equal(row.quiet.opaque,pixels)
    assert.equal(row.draws,1);assert(row.tris<=1088&&row.allSame)
    if(base){assert.equal(row.previous.draws,row.draws);assert.equal(row.previous.tris,row.tris);if(front)assert(row.quiet.warm>row.previous.warm*1.6)}
    assert.equal(row.restored.max,0);assert(row.moved.changed<pixels*.0001)
    assert(row.calm.changed>pixels*.015,'Even the quiet parked sky gently moves')
    assert(row.pulse.mean<4,'A pulse cannot flash the city')
    assert(row.response.every(r=>r.changed>pixels*.003&&r.large<pixels*.13),'Three independent bands move the scene without strobe')
    assert(row.phases.every(r=>r.changed>pixels*.0005),'Shared energy phase must actually animate the parked view')
    assert(row.distinct.changed>pixels*.01)
  }
  for(const row of result.other){assert.equal(row.reactive.max,0);if(base)assert.equal(row.original.max,0)}
  console.log('Other skies unchanged:',result.other.map(r=>r.route))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
