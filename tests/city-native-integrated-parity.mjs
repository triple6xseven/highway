// Fixed native City scene A/B across exact checkouts, actual production world
// including 2× MSAA, FXAA, bloom, terrain, architecture and rain. No external
// station or traffic API. Usage --before=/path/to/parent/worktree.
import assert from 'node:assert/strict'
import {mkdtemp,rm,realpath,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import sharp from 'sharp'
const root=fileURLToPath(new URL('../',import.meta.url))
const before=process.argv.find(s=>s.startsWith('--before='))?.slice(9)
assert(before,'Pass parent checkout with dependencies')
const photos=process.argv.find(s=>s.startsWith('--photos='))?.slice(9)
if(photos)await mkdir(photos,{recursive:true})
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;overflow:hidden}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="world"></canvas><div id="dash"></div>'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
async function capture(dir){
  const cache=await mkdtemp(join(tmpdir(),'city-native-integrated-'))
  const server=await createServer({root:dir,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[dir,await realpath(join(dir,'node_modules'))]}}})
  server.middlewares.use('/pose',(_req,res)=>{res.setHeader('content-type','text/html');res.end(html)})
  let context
  try{
    await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
    context=await browser.newContext({viewport:{width:1194,height:552},deviceScaleFactor:3,serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text());if(m.text().startsWith('fixture:'))console.log(m.text())})
    await page.goto(origin+'/pose')
    const rows=await page.evaluate(async()=>{
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const [{makeWorld},{City},{normalizeGraphics}]=await Promise.all([import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({adaptiveQuality:false,aa:'msaa',effects:'full',resolution:100,reflections:'full',shadows:'near',target:'60'})
      const world=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
      const deadline=performance.now()+120000
      for(let state;(state=world.requestCityVisuals())!=='ready';){if(state==='failed'||performance.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
      const g=new City(23223),r=world.renderer,gl=r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
      function picture(){
        const rgba=new Uint8Array(W*H*4)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const surface=document.createElement('canvas');surface.width=W;surface.height=H
        const ctx=surface.getContext('2d'),img=ctx.createImageData(W,H)
        for(let y=0;y<H;y++)img.data.set(rgba.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
        ctx.putImageData(img,0,0)
        return surface.toDataURL('image/png').split(',')[1]
      }
      const rows=[]
      try{
        for(const [name,spot,x,z,azimuth,rain,wet,fog] of [
          ['Glassline dry','glass',685.65,-963.82,0,0,0,0],['Copper rain','giant',837,256,Math.PI,.72,.91,.26],['Temple border','temple',-462,245,Math.PI,0,0,0]]){
          if(!g.travel(spot,0,{x,z,azimuth}))throw Error('Travel: '+name)
          g.time=20;g.player.v=26;g.weather={rain,wet,fog,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
          for(let i=0;i<2;i++)world.draw(g,false,'chase',0,0,false)
          const first=picture();world.draw(g,false,'chase',0,0,false)
          const later=picture(),{quality,adaptiveQuality,resolution,aa,samples,draws,triangles,textures,lightFx,drawDistance}=world.report()
          console.log('fixture: '+name+' '+resolution+' '+samples+' '+draws)
          rows.push({name,first,later,quality,adaptiveQuality,resolution,aa,samples,draws,triangles,textures,lightFx,drawDistance,error:gl.getError()})
        }
        return rows
      }finally{world.dispose()}
    })
    assert.deepEqual(errors,[])
    for(const row of rows){assert.deepEqual(row.resolution,[3014,1393]);assert.equal(row.samples,2);assert.equal(row.adaptiveQuality,false);assert.equal(row.lightFx,false);assert.equal(row.error,0)}
    return rows
  }finally{await context?.close();await server.close();await rm(cache,{recursive:true,force:true})}
}
const decode=async s=>sharp(Buffer.from(s,'base64')).ensureAlpha().raw().toBuffer()
function diff(a,b){assert.equal(a.length,b.length);let pixels=0,strong=0,max=0,sum=0
  for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    pixels+=d>0;strong+=d>3;max=Math.max(max,d);sum+=d}
  return {pixels,strong,max,mean:sum/(a.length/4)}
}
try{
  const a=await capture(resolve(before)),b=await capture(root)
  for(let i=0;i<a.length;i++){
    const [old,newer,repeatOld,repeatNew]=await Promise.all([decode(a[i].first),decode(b[i].first),decode(a[i].later),decode(b[i].later)])
    const result={name:a[i].name,delta:diff(old,newer),oldRepeat:diff(old,repeatOld),newRepeat:diff(newer,repeatNew),
      native:b[i].resolution,samples:b[i].samples,range:[a[i].drawDistance,b[i].drawDistance],draws:[a[i].draws,b[i].draws],
      triangles:[a[i].triangles,b[i].triangles],textures:[a[i].textures,b[i].textures]}
    console.log(JSON.stringify(result))
    assert.deepEqual(a[i].drawDistance,b[i].drawDistance)
    assert.equal(result.delta.strong,0,'no visible material changes at fixed Ultra pose')
    if(photos)for(const [k,v] of [['before',a[i]],['after',b[i]]])await writeFile(join(photos,i+'-'+k+'.png'),Buffer.from(v.first,'base64'))
  }
}finally{await browser.close()}
