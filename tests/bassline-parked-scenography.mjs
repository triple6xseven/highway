// A parked car, real world rendering and the native original music graph.
// This proves kinetic motion is driven by actual sound even at speed zero.
// All external media/network are blocked; Chromium's speaker is muted.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const v4=process.argv.includes('--v4')||process.argv.includes('--v5')
const v5=process.argv.includes('--v5')
const cache=await mkdtemp(join(tmpdir(),'bassline-parked-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/parked-proof',(_req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="canvas"></canvas><div id="dash"></div>')})
let browser
try{
  if(out)await mkdir(out,{recursive:true})
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--autoplay-policy=no-user-gesture-required']})
  for(const [layout,viewport] of [['landscape',{width:896,height:414}],['portrait',{width:414,height:896}]]){
    const ctx=await browser.newContext({viewport,serviceWorkers:'block'}),errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(origin+'/parked-proof')
      const result=await page.evaluate(async({v4,v5,layout})=>{
        const [{makeWorld},{Drift},{tougeCourse,selectPass},{normalizeGraphics},{setWeather},{Radio},{radioSpectrum}]=await Promise.all([
          import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js'),import('/src/conditions.js'),import('/src/audio.js'),import('/src/radio-spectrum.js')])
        const g=new Drift(519,29),graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
        const world=await makeWorld(document.querySelector('#canvas'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},graphics,'high')
        const gl=world.renderer.getContext(),quiet={bands:new Float32Array(16),bass:0,level:0,pulse:0,active:false},steady={bands:Float32Array.from({length:16},(_,i)=>i<4?.82:i<10?.64:.42),bass:.85,level:.58,pulse:.32,active:true}
        setWeather(g,'clear');g.player.v=0;g.player.vx=0;g.player.yaw=0;g.time=22;selectPass(16);g.course=tougeCourse(1,16);world.customize(29,0x3665af,false,0xccccff)
        const render=(f,dt=0,reduced=false)=>world.draw(g,false,'chase',dt,0,reduced,false,false,false,false,null,null,null,null,null,null,null,f)
        const raf=()=>new Promise(r=>requestAnimationFrame(r))
        function capture(){
          const stats=world.report(),[w,h]=stats.resolution,bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),img=cx.createImageData(w,h)
          for(let y=0;y<h;y++)img.data.set(bytes.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
          cx.putImageData(img,0,0)
          return {bytes,png:c.toDataURL('image/png').split(',')[1],w,h,draws:stats.draws,triangles:stats.triangles,textures:stats.textures,geometries:stats.geometries}
        }
        function compare(a,b){
          const regions=Array.from({length:9},()=>({n:0,hits:0}));let changed=0,large=0,sum=0
          for(let i=0;i<a.bytes.length;i+=4){const d=Math.max(Math.abs(a.bytes[i]-b.bytes[i]),Math.abs(a.bytes[i+1]-b.bytes[i+1]),Math.abs(a.bytes[i+2]-b.bytes[i+2]));if(d>2)changed++;if(d>90)large++;sum+=d;const x=(i/4)%a.w,y=a.h-1-Math.floor(i/4/a.w),r=regions[3*Math.min(2,Math.floor(y*3/a.h))+Math.min(2,Math.floor(x*3/a.w))];r.n++;if(d>2)r.hits++}
          const pixels=a.bytes.length/4;return {changed,large,pixels,mean:sum/pixels,regions:regions.map(r=>r.hits/r.n)}
        }
        const rows=[]
        for(const station of v4?(layout==='landscape'?[86,540]:[1150,1748]):[86,540,1150,1748]){
          g.player.s=station;g.player.x=0;g.player.v=0
          for(let i=0;i<6;i++){await raf();render(quiet)}
          if(v5){await new Promise(r=>setTimeout(r,500));for(let i=0;i<3;i++){await raf();render(quiet)}}
          const a=capture();render(steady);const b=capture()
          for(let i=0;i<6;i++){await raf();render(steady,.08)}
          const c=capture()
          const accentProof=[],accentPhotos=[]
          if(v4){
            // Identical sustained measurements, phase and camera. Only a
            // single measured spectral accent differs at a time.
            for(const idx of [1,6,13]){
              const accents=new Float32Array(16);accents[idx]=.66
              render({...steady,accents})
              const accented=capture()
              accentProof.push(compare(c,accented));accentPhotos.push(accented.png)
            }
            render(steady);const restored=capture()
            if(compare(c,restored).mean>.1)throw Error('Accent leaked into sustained state')
          }
          render(quiet);const d=capture()
          rows.push({station,change:compare(a,b),kinetic:compare(b,c),rest:compare(a,d),draws:[a.draws,b.draws,c.draws,d.draws],triangles:c.triangles,textures:c.textures,accentProof,accentPhotos,photos:[a.png,b.png,c.png,d.png]})
        }
        g.player.s=540;render(quiet,0,true);const reduced=capture();render(steady,0,true);const reducedOn=capture()
        const radio=new Radio();radio.setTrack('iron-circuit');radio.set(true,false);radio.setMenuMusic(true);radio.unlock();await radio.ctx.resume()
        const meter=radioSpectrum(),start=performance.now(),signal=[];let previous=start,first,last
        while(performance.now()-start<5500||signal.length<6&&performance.now()-start<15000){
          const now=performance.now();radio.sequence(radio.ctx.currentTime,0,0,0,0,.32);const spectrum=meter.sample(radio.g.radio,radio.ctx,now)
          render(spectrum,Math.min(.05,(now-previous)/1000));previous=now
          signal.push({active:spectrum.active,pulse:spectrum.pulse,bass:spectrum.bass,level:spectrum.level})
          if(spectrum.active){if(!first)first=capture();else last=capture()}
          await new Promise(r=>setTimeout(r,16))
        }
        meter.release();radio.close();render(quiet)
        if(!first||!last)throw Error('No actual music signal in parked scene')
        const actual={frames:signal.length,active:signal.filter(x=>x.active).length,peak:Math.max(...signal.map(x=>x.pulse)),delta:compare(first,last),photos:[first.png,last.png]}
        const still={v:g.player.v,vx:g.player.vx,station:g.player.s}
        if(gl.getError()!==0||gl.isContextLost())throw Error('GL error before disposal')
        world.dispose()
        return {rows,actual,reduced:compare(reduced,reducedOn),still}
      },{v4,v5,layout})
      assert.deepEqual(errors,[]);assert.equal(result.still.v,0);assert.equal(result.still.vx,0);assert.equal(result.still.station,540)
      for(const row of result.rows){
        assert(row.change.changed>row.change.pixels*.30,'parked world responds beyond EQ');assert(row.kinetic.changed>row.kinetic.pixels*.03,'steady audio drives genuinely different animated frames');assert(row.kinetic.large<row.kinetic.pixels*.1,'bounded motion, no full-frame flashes');assert.equal(row.draws[0],row.draws[3],'mute drops soundfield draw');assert.equal(row.draws[1],row.draws[2],'fixed active draw count');assert(row.draws[1]>=row.draws[0]&&row.draws[1]<=row.draws[0]+1,'at most one audio-only draw')
        if(v4)for(const delta of row.accentProof){
          assert(delta.changed>1000,'measured accent animates a dense steady mix');assert(delta.large<delta.pixels*.06,'accent localised no large flash')
        }
        if(out)for(const [i,png] of row.accentPhotos.entries())await writeFile(join(resolve(out),layout+'-'+row.station+'-accent-'+['low','mid','high'][i]+'.png'),Buffer.from(png,'base64'))
        if(out)for(const [i,png] of row.photos.entries())await writeFile(join(resolve(out),layout+'-'+row.station+'-'+['quiet','signal','kinetic','muted'][i]+'.png'),Buffer.from(png,'base64'))
      }
      assert(result.actual.active>2&&result.actual.delta.changed>1000,'real original score animates parked world')
      assert(result.reduced.changed<result.reduced.pixels*.01,'reduced mode remains effectively static')
      if(out)for(const [i,png] of result.actual.photos.entries())await writeFile(join(resolve(out),layout+'-real-audio-'+i+'.png'),Buffer.from(png,'base64'))
      console.log(JSON.stringify({layout,rows:result.rows.map(({photos,accentPhotos,...r})=>r),actual:{...result.actual,photos:undefined},reduced:result.reduced,still:result.still}))
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
