// Stationary listening proof using synthetic spectrum VALUES only. No audio
// generation, playback, stream retrieval, or user profile.
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const baseline=process.argv.includes('--baseline')
const output=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
const cache=await mkdtemp(join(tmpdir(),'bassline-stationary-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/bassline-stationary-proof',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="canvas"></canvas><div id="dash"></div>')
})
let browser
try{
  if(output)await mkdir(output,{recursive:true})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})

  const ctx=await browser.newContext({viewport:{width:896,height:414},serviceWorkers:'block'}),errors=[]
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  try{
    const page=await ctx.newPage()
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
    await page.goto(origin+'/bassline-stationary-proof')
    const result=await page.evaluate(async()=>{
      const [{makeWorld},{Drift},{tougeCourse,selectPass},{normalizeGraphics},{setWeather}]=await Promise.all([
        import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js'),import('/src/conditions.js')])
      const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
      const world=await makeWorld(document.querySelector('#canvas'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},graphics,'high')
      const game=new Drift(519,29),gl=world.renderer.getContext()
      world.customize(29,0x3665af,false,0xccccff)
      selectPass(16);game.course=tougeCourse(1,16);setWeather(game,'clear')
      game.player.s=540;game.player.x=0;game.player.v=0;game.time=22
      const quiet={bands:new Float32Array(16),bass:0,level:0,pulse:0,active:false}
      const sample=group=>({active:true,bands:Float32Array.from({length:16},(_,i)=>
        group===0?Number(i<4):group===1?Number(i>=4&&i<10):group===2?Number(i>=10):.92),
        bass:group===0||group===3?.95:0,level:.4,pulse:0})
      const draw=(dt,spectrum,reduced=false)=>{
        world.draw(game,false,'chase',dt,0,reduced,false,false,false,false,null,null,null,null,null,null,null,spectrum)
        if(game.player.v!==0||game.player.s!==540||game.player.x!==0)throw Error('Stationary fixture left its pose')
      }
      const frame=()=>{
        const r=world.report(),[w,h]=r.resolution,a=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
        const c=canvas.getContext('2d'),img=c.createImageData(w,h)
        for(let y=0;y<h;y++)img.data.set(a.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
        c.putImageData(img,0,0)
        return {a,png:canvas.toDataURL('image/png').split(',')[1],w,h,draws:r.draws,triangles:r.triangles,textures:r.textures,error:gl.getError()}
      }
      const diff=(a,b)=>{
        let changed=0,large=0,sum=0
        for(let i=0;i<a.a.length;i+=4){
          const n=Math.max(Math.abs(a.a[i]-b.a[i]),Math.abs(a.a[i+1]-b.a[i+1]),Math.abs(a.a[i+2]-b.a[i+2]))
          changed+=n>2;large+=n>90;sum+=n
        }
        return {changed,large,mean:sum/(a.a.length/4),pixels:a.a.length/4}
      }
      // Settle all stationary camera transforms first. Every measured
      // frame below has speed=0, flow=0 and the same race clock.
      for(let i=0;i<16;i++){await new Promise(r=>requestAnimationFrame(r));draw(.16,quiet)}
      const calm=frame(),rows=[],photos={calm:calm.png}
      for(let group=0;group<4;group++){
        draw(0,quiet);const quietA=frame()
        // The stationary camera/effects can still settle with render dt.
        // Measure the equivalent interval of calm drawing as a control.
        for(let i=0;i<3;i++){await new Promise(r=>requestAnimationFrame(r));draw(.13,quiet)}
        const quietB=frame(),quietDrift=diff(quietA,quietB)
        const f=sample(group)
        draw(0,f);const start=frame()
        for(let i=0;i<3;i++){await new Promise(r=>requestAnimationFrame(r));draw(.13,f)}
        const moving=frame()
        draw(0,f);const held=frame()
        draw(0,quiet);const muted=frame()
        rows.push({group,motion:diff(start,moving),hold:diff(moving,held),mute:diff(quietB,muted),quietDrift,
          stats:[start,moving,held,muted].map(({w,h,draws,triangles,textures,error})=>({w,h,draws,triangles,textures,error}))})
        photos['group'+group+'-start']=start.png;photos['group'+group+'-moved']=moving.png
      }
      draw(0,quiet,true);const reducedA=frame()
      draw(.2,sample(3),true);const reducedB=frame()
      const reduced=diff(reducedA,reducedB)
      world.dispose();return {rows,photos,reduced}
    })
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({rows:result.rows,reduced:result.reduced},null,2))
    if(output){
      for(const [name,png] of Object.entries(result.photos))await writeFile(join(resolve(output),name+'.png'),Buffer.from(png,'base64'))
      await writeFile(join(resolve(output),'report.json'),JSON.stringify({rows:result.rows,reduced:result.reduced},null,2))
    }
    for(const row of result.rows){
      assert(row.motion.changed>100,'A live frequency must move something while the car is stopped')
      assert(row.motion.large<row.motion.pixels*.25,'No screen-wide flashing')
      assert(row.stats.every(s=>s.error===0))
      assert.equal(new Set(row.stats.slice(0,3).map(s=>s.draws)).size,1);assert(row.stats[0].draws>=row.stats[3].draws&&row.stats[0].draws<=row.stats[3].draws+1)
      // Idle draw may independently round antialiased coplanar edge pixels.
      assert(row.hold.mean<.10,'No advancing delta means no disguised clock beat')
      assert(row.mute.large===0&&row.mute.mean<=row.quietDrift.mean+.20,'Mute restores the calm scene within its independent camera drift')
    }
    assert(result.reduced.mean<.25,'Reduced motion stays calm')
  }finally{await ctx.close()}
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
