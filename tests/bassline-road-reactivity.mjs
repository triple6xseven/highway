// Fixed-camera WebGL A/B. Numeric synthetic spectra only; no sound source,
// waveform, decoder, playback, external audio fetch or user data.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile,mkdtemp,realpath,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const before=process.argv.find(s=>s.startsWith('--before='))?.slice(9)
assert(before,'Supply --before=/path/to/original/src/surface.js')
const source=await readFile(before,'utf8'),fixture=resolve(root,'src/__bassline_before_surface__.js')
const output=resolve(process.argv.find(s=>s.startsWith('--photos='))?.slice(9)||await mkdtemp(join(tmpdir(),'bassline-road-')))
const cache=await mkdtemp(join(tmpdir(),'bassline-road-vite-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}},
  plugins:[{name:'before-surface',enforce:'pre',resolveId(id){if(id==='/src/__bassline_before_surface__.js')return fixture},
    load(id){if(id===fixture)return source}}]})
server.middlewares.use('/bassline-road-proof',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8>')
})
let browser
try{
  await mkdir(output,{recursive:true});await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await page.routeWebSocket('**/*',s=>s.close())
  await page.goto(origin+'/bassline-road-proof')
  const result=await page.evaluate(async()=>{
    const [T,before,after,{Visibility},{tougeCourse},binary]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/__bassline_before_surface__.js'),import('/src/surface.js'),
      import('/src/visibility.js'),import('/src/touge-track.js'),WebAssembly.compileStreaming(fetch('/road.wasm'))])
    const W=640,H=360,renderer=new T.WebGLRenderer(),gl=renderer.getContext(),target=new T.WebGLRenderTarget(W,H)
    const cam=new T.PerspectiveCamera(54,W/H,.23,520)
    cam.position.set(.13,2.65,7.4);cam.lookAt(.12,.95,-10)
    let uploads=0
    const sub=gl.bufferSubData.bind(gl)
    gl.bufferSubData=(target,offset,data,...range)=>{
      if(target===gl.ARRAY_BUFFER)uploads+=range.length===2?range[1]*data.BYTES_PER_ELEMENT:data.byteLength
      return sub(target,offset,data,...range)
    }
    const builds=[before,after].map(({surface})=>{
      const scene=new T.Scene(),road=surface(scene,new WebAssembly.Instance(binary).exports),{u}=road
      new Visibility(u).update(0,'high',0)
      u.storm={value:new T.Vector4(0,0,0,0)}
      u.resolution.value.set(W,H);u.aspect.value=W/H;u.clock.value=13.7;u.detail.value=u.fullMirror.value=1
      u.horizonColor.value.set(.09,.03,.20);return {road,scene}
    })
    const exactClassicSource=builds[0].scene.children[0].material.fragmentShader===builds[1].scene.children[0].material.fragmentShader
    renderer.setRenderTarget(target)
    const quiet={active:false,bands:new Float32Array(16),bass:0,pulse:0,level:0}
    const low={active:true,bands:Float32Array.from({length:16},(_,i)=>i<8?.96:.08),bass:.83,pulse:.72,level:.52}
    const high={...low,bands:Float32Array.from({length:16},(_,i)=>i>=8?.96:.08)}
    const powerful={active:true,bands:new Float32Array(16).fill(1),bass:1,pulse:1,level:1}
    const scalar={...quiet,active:true,bass:.85,pulse:.83,level:.58}
    const png=rgba=>{
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
      const context=canvas.getContext('2d'),img=context.createImageData(W,H)
      // The target is linear, just as the game's render pipeline. Display a
      // correctly encoded sRGB preview; compare the original GL bytes below.
      const transfer=x=>Math.round(255*(x/255<=.0031308?12.92*x/255:1.055*(x/255)**(1/2.4)-.055))
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const src=((H-y-1)*W+x)*4,dst=(y*W+x)*4
        for(let c=0;c<3;c++)img.data[dst+c]=transfer(rgba[src+c])
        img.data[dst+3]=255
      }
      context.putImageData(img,0,0);return canvas.toDataURL('image/png').split(',')[1]
    }
    const capture=(build,course,s,spectrum,mode='pass',clock=13.7)=>{
      const {road,scene}=builds[build],{u}=road,rear=false
      u.clock.value=clock
      if(build===1)after.applyMusicScene(u,spectrum,course?.index===16)
      else{
        u.musicBands.value.set(course?.index===16?spectrum.bands:quiet.bands)
        u.musicPulse.value=course?.index===16?spectrum.pulse:0
      }
      road.update(s,79,!!course||mode==='drift',mode==='arcade',rear,course)
      renderer.render(scene,cam)
      uploads=0;road.update(s,79,!!course||mode==='drift',mode==='arcade',rear,course);renderer.render(scene,cam)
      const bytes=new Uint8Array(W*H*4)
      renderer.readRenderTargetPixels(target,0,0,W,H,bytes)
      return {bytes,draws:renderer.info.render.calls,tris:renderer.info.render.triangles,uploads}
    }
    const compare=(a,b)=>{
      let painted=0,changed=0,large=0,max=0,sum=0
      for(let i=0;i<a.bytes.length;i+=4){
        if(a.bytes[i]||a.bytes[i+1]||a.bytes[i+2])painted++
        const d=Math.max(Math.abs(a.bytes[i]-b.bytes[i]),Math.abs(a.bytes[i+1]-b.bytes[i+1]),Math.abs(a.bytes[i+2]-b.bytes[i+2]))
        if(d>0)changed++
        if(d>90)large++
        sum+=d;max=Math.max(max,d)
      }
      return {painted,changed,large,max,mean:sum/(W*H)}
    }
    const others=[]
    for(let i=0;i<=15;i++){
      const course=tougeCourse(1,i),s=525
      const a=capture(0,course,s,quiet),b=capture(1,course,s,powerful),q=capture(1,course,s,quiet)
      // A coplanar seam on a divided course can choose a different equal-
      // depth triangle on software GL. Measure that pre-existing quiet
      // repeat variation separately, and check the exact uniform inputs.
      let quietNoise=0
      if(i===15)for(let pass=0;pass<6;pass++){
        const repeat=capture(1,course,s,quiet)
        quietNoise=Math.max(quietNoise,compare(q,repeat).changed)
      }
      const u=builds[1].road.u
      const zero=u.musicActive.value===0&&u.musicBass.value===0&&u.musicPulse.value===0&&u.musicLevel.value===0&&u.musicBands.value.every(x=>x===0)
      others.push({mode:'route'+i,delta:compare(a,b),signal:compare(q,b),quietNoise,zero,draws:[a.draws,b.draws]})
    }
    for(const mode of ['highway','arcade','drift']){
      const a=capture(0,null,525,quiet,mode),b=capture(1,null,525,powerful,mode),q=capture(1,null,525,quiet,mode)
      others.push({mode,delta:compare(a,b),signal:compare(q,b),quietNoise:0,zero:builds[1].road.u.musicActive.value===0,draws:[a.draws,b.draws]})
    }
    const road=tougeCourse(1,16),s=540,baseline=capture(0,road,s,quiet)
    const a=capture(1,road,s,quiet),b=capture(1,road,s,low),c=capture(1,road,s,high),d=capture(1,road,s,powerful),e=capture(1,road,s,scalar)
    const held=capture(1,road,s,low,'pass',713.4)
    const restored=capture(1,road,s,quiet,'pass',782.3)
    const frames=[baseline,a,b,c,d,e,held,restored]
    // Stationary, fixed-pose choreography. The camera, road pose, clock
    // and spectrum are held; advance only audio-conditioned render delta.
    // The three motifs must move independently, with no geometry upload.
    const choreography=[],movementPhotos={}
    const u=builds[1].road.u
    for(let group=0;group<3;group++){
      const frame={active:true,bands:Float32Array.from({length:16},(_,i)=>
        group===0?Number(i<4):group===1?Number(i>=4&&i<10):Number(i>=10)),
        bass:group===0?.85:0,pulse:0,level:.4}
      after.applyMusicScene(u,null,false)
      const start=capture(1,road,s,frame),initialPhase=u.musicPhase.value.toArray()
      for(let tick=0;tick<36;tick++)after.applyMusicScene(u,frame,true,1/60)
      const moved=capture(1,road,s,frame),phase=u.musicPhase.value.toArray()
      const still=capture(1,road,s,frame,'pass',713.4)
      choreography.push({group,initialPhase,phase,changed:compare(start,moved),hold:compare(moved,still),uploads:moved.uploads,draws:moved.draws})
      const name=['bass-wave','mid-traces','treble-caustics'][group]
      movementPhotos[name+'-start']=png(start.bytes);movementPhotos[name+'-moved']=png(moved.bytes)
    }
    const sustained={active:true,bands:new Float32Array(16).fill(.80),bass:.80,pulse:.13,level:.80}
    after.applyMusicScene(u,sustained,true)
    u.musicPhase.value.set(.99995,.99995,.99995)
    const wrapA=capture(1,road,s,sustained)
    u.musicPhase.value.set(.00005,.00005,.00005)
    const wrapB=capture(1,road,s,sustained)
    const quietAfter=capture(1,road,s,quiet)
    const rows={palette:compare(baseline,a),low:compare(a,b),bands:compare(b,c),peak:compare(a,d),scalar:compare(a,e),held:compare(b,held),restore:compare(a,restored),
      choreography,phaseWrap:compare(wrapA,wrapB),quietAfter:compare(a,quietAfter),
      exactClassicSource,oldRoad:others,stats:frames.map(({draws,tris,uploads})=>({draws,tris,uploads})),gl:gl.getError(),lost:gl.isContextLost()}
    const photos={...movementPhotos,...Object.fromEntries([['old-quiet',baseline],['quiet',a],['low',b],['high',c],['peak',d]].map(([key,frame])=>[key,png(frame.bytes)]))}
    target.dispose();renderer.dispose();return {rows,photos}
  })
  assert.deepEqual(errors,[]);const {rows,photos}=result
  console.log(JSON.stringify(rows,null,2))
  await writeFile(join(output,'report.json'),JSON.stringify(rows,null,2))
  for(const [name,data] of Object.entries(photos))await writeFile(join(output,name+'.png'),Buffer.from(data,'base64'))
  assert.equal(rows.gl,0);assert.equal(rows.lost,false)
  assert.equal(rows.exactClassicSource,true,'The non-Bassline shader is byte-for-byte unchanged')
  assert(rows.oldRoad.every(r=>r.zero&&r.draws.every(x=>x===1)))
  assert(rows.oldRoad.every(r=>r.mode==='route15'?r.signal.changed<=Math.max(6,r.quietNoise):r.signal.changed===0),'Only pre-existing coplanar Cathedral raster ties may vary')
  assert(rows.oldRoad.every(r=>r.mode==='route15'?r.delta.changed<=6:r.delta.changed===0),'Classic source/render parity except equal-depth Cathedral seams')
  assert(rows.palette.changed>2000&&rows.low.changed>2000&&rows.bands.changed>2000&&rows.scalar.changed>2000)
  assert(rows.peak.large<rows.peak.painted*.12,'Even max energy cannot flash the entire roadway')
  assert.equal(rows.held.changed,0,'A sustained spectrum cannot invent a periodically animated beat')
  assert.equal(rows.restore.changed,0,'No sound restores exact original quiet frame')
  assert(rows.stats.every(s=>s.draws===1&&s.tris===rows.stats[0].tris&&s.uploads===0))
  for(const row of rows.choreography){
    assert(row.initialPhase.every(x=>x===0)&&row.phase[row.group]>0)
    assert(row.phase.every((x,i)=>i===row.group||x===0))
    assert(row.changed.changed>100&&row.hold.changed===0&&row.uploads===0&&row.draws===1)
  }
  assert(rows.phaseWrap.large<5&&rows.phaseWrap.mean<.3,'No visible jump at the wrapped phase seam')
  assert.equal(rows.quietAfter.changed,0,'Mute resets the moving visual field exactly')
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
