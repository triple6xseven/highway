// Fixed-pose visual A/B using synthetic spectrum VALUES only. No audio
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
const cache=await mkdtemp(join(tmpdir(),'bassline-world-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use('/bassline-proof',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="canvas"></canvas><div id="dash"></div>')
})
let browser
try{
  if(output)await mkdir(output,{recursive:true})
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  for(const [layout,viewport] of [['landscape',{width:896,height:414}],['portrait',{width:414,height:896}]]){
    const ctx=await browser.newContext({viewport,serviceWorkers:'block'}),errors=[]
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const page=await ctx.newPage()
      page.on('pageerror',e=>errors.push(String(e)))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(origin+'/bassline-proof')
      const result=await page.evaluate(async()=>{
        const [{makeWorld},{Drift},{tougeCourse,selectPass},{normalizeGraphics},{setWeather}]=await Promise.all([
          import('/src/world.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/graphics.js'),import('/src/conditions.js')])
        const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'full',shadows:'auto'})
        const world=await makeWorld(document.querySelector('#canvas'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},graphics,'high')
        const game=new Drift(519,29),gl=world.renderer.getContext()
        world.customize(29,0x3665af,false,0xccccff)
        setWeather(game,'clear'); game.player.v=29;game.time=22
        const quiet={bands:new Float32Array(16),bass:0,level:0,pulse:0,active:false}
        const bass={bands:Float32Array.from({length:16},(_,i)=>i<4?.98:.15),bass:.98,level:.43,pulse:.84,active:true}
        const treble={bands:Float32Array.from({length:16},(_,i)=>i>9?.98:.10),bass:.10,level:.42,pulse:.08,active:true}
        const mid={bands:Float32Array.from({length:16},(_,i)=>i>=4&&i<10?.94:.13),bass:.16,level:.43,pulse:.17,active:true}
        const capture=async (s,x,index,spectrum,reduced=false)=>{
          if(game.course?.index!==index){selectPass(index);game.course=tougeCourse(1,index)}
          game.player.s=s;game.player.x=x
          for(let i=0;i<8;i++){
            await new Promise(r=>requestAnimationFrame(r))
            world.draw(game,false,'chase',0,0,reduced,false,false,false,false,null,null,null,null,null,null,null,spectrum)
          }
          const report=world.report(),[w,h]=report.resolution,bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
          const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
          const c=canvas.getContext('2d'),img=c.createImageData(w,h)
          for(let y=0;y<h;y++)img.data.set(bytes.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
          c.putImageData(img,0,0)
          return {bytes,png:canvas.toDataURL('image/png').split(',')[1],stats:{w,h,draws:report.draws,triangles:report.triangles,textures:report.textures,geometries:report.geometries,gl:gl.getError()}}
        }
        const compare=(a,b)=>{
          let changed=0,large=0,mean=0,lumA=0,lumB=0,colorA=0,colorB=0
          const regions=Array.from({length:9},()=>({hits:0,pixels:0})),w=a.stats.w,h=a.stats.h
          for(let i=0;i<a.bytes.length;i+=4){
            const ar=a.bytes[i],ag=a.bytes[i+1],ab=a.bytes[i+2],br=b.bytes[i],bg=b.bytes[i+1],bb=b.bytes[i+2]
            const d=Math.max(Math.abs(ar-br),Math.abs(ag-bg),Math.abs(ab-bb));if(d)changed++;if(d>90)large++;mean+=d
            lumA+=.2126*ar+.7152*ag+.0722*ab;lumB+=.2126*br+.7152*bg+.0722*bb
            colorA+=Math.max(ar,ag,ab)-Math.min(ar,ag,ab);colorB+=Math.max(br,bg,bb)-Math.min(br,bg,bb)
            const x=(i/4)%w,y=h-1-Math.floor((i/4)/w),r=regions[3*Math.min(2,Math.floor(y*3/h))+Math.min(2,Math.floor(x*3/w))]
            r.pixels++;if(d>=3)r.hits++
          }
          const pixels=a.bytes.length/4
          return {changed,large,pixels,mean:mean/pixels,luma:[lumA/pixels,lumB/pixels],chroma:[colorA/pixels,colorB/pixels],regions:regions.map(r=>r.hits/r.pixels)}
        }
        const rows=[]
        for(const [s,x] of [[45,0],[540,-3],[1150,5],[1830,0]]){
          const a=await capture(s,x,16,quiet),b=await capture(s,x,16,bass),m=await capture(s,x,16,mid),t=await capture(s,x,16,treble),q=await capture(s,x,16,quiet)
          rows.push({s,x,delta:compare(a,b),bands:compare(b,t),mid:compare(a,m),midTreble:compare(m,t),return:compare(a,q),
            stats:[a.stats,b.stats,m.stats,t.stats,q.stats],photos:[a.png,b.png,m.png,t.png]})
        }
        const old=await capture(100,0,11,quiet),oldBass=await capture(100,0,11,bass)
        const reducedA=await capture(540,0,16,quiet,true),reducedB=await capture(540,0,16,bass,true)
        const out={rows,old:compare(old,oldBass),reduced:compare(reducedA,reducedB)}
        world.dispose()
        return out
      })
      assert.deepEqual(errors,[])
      assert.equal(result.old.changed,0,'old route must ignore music spectrum')
      assert.equal(result.reduced.changed,0,'reduced motion stays calm')
      if(output)for(const row of result.rows)for(const [i,png] of row.photos.entries())await writeFile(join(resolve(output),layout+'-'+row.s+'-'+['quiet','bass','mid','treble'][i]+'.png'),Buffer.from(png,'base64'))
      console.log(JSON.stringify({layout,rows:result.rows.map(({photos,...r})=>r),old:result.old,reduced:result.reduced}))
      assert(result.rows.some(r=>r.delta.changed>500),'Bassline must visibly react to input spectrum')
      assert(result.rows.some(r=>r.bands.changed>500),'different bands should make different pixels')
      if(!baseline){
        assert(result.rows.some(r=>r.delta.regions.slice(0,3).some(x=>x>.015)&&r.delta.regions.slice(6).some(x=>x>.015)),'sky and foreground road both respond')
        assert(result.rows.some(r=>r.delta.regions.filter(x=>x>.015).length>=6),'music reaches much more than roadside EQ panels')
        assert(result.rows.some(r=>r.midTreble.changed>10000),'mid and treble worlds respond differently')
      }
      for(const row of result.rows){
        assert(row.delta.large<row.delta.pixels*.25,'localized EQ not a screen-wide flash')
        assert.equal(row.return.changed,0,'quiet frame restores without persistent effects')
        assert(row.stats.every(s=>s.gl===0))
        assert.equal(row.stats[0].draws,row.stats[4].draws,'no draw after mute');assert.equal(new Set(row.stats.slice(1,4).map(s=>s.draws)).size,1);assert(row.stats[1].draws>=row.stats[0].draws&&row.stats[1].draws<=row.stats[0].draws+1)
        if(output)for(const [i,png] of row.photos.entries())await writeFile(join(resolve(output),layout+'-'+row.s+'-'+['quiet','bass','mid','treble'][i]+'.png'),Buffer.from(png,'base64'))
        console.log(JSON.stringify({layout,s:row.s,delta:row.delta,bands:row.bands,return:row.return,stats:row.stats}))
      }
      console.log(JSON.stringify({layout,old:result.old,reduced:result.reduced}))
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
