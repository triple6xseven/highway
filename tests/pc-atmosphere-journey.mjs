// Fixed gameplay frames, not a reconstruction of a track. Compare the
// integrated version with its parent via --before=/path/to/clean/checkout.
import assert from 'node:assert/strict'
import {mkdtemp,rm,realpath,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import sharp from 'sharp'

const option=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const before=option('before'),after=option('after')??fileURLToPath(new URL('../',import.meta.url)),photos=option('photos')
assert(before,'--before must point to a compatible parent checkout with dependencies')
if(photos)await mkdir(photos,{recursive:true})
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="world"></canvas><div id="dash"></div>'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
async function capture(dir){
  const cache=await mkdtemp(join(tmpdir(),'afterglow-air-'))
  const server=await createServer({root:dir,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[dir,await realpath(join(dir,'node_modules'))]}}})
  server.middlewares.use('/pose',(_req,res)=>{res.setHeader('content-type','text/html');res.end(html)})
  let context
  try{
    await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
    context=await browser.newContext({viewport:{width:720,height:405},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
    await context.routeWebSocket('**/*',s=>s.close())
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
    await page.goto(origin+'/pose')
    const rows=await page.evaluate(async()=>{
      let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const [{makeWorld},{City},{hairpin},{Drift},{selectPass},{startPass},{normalizeGraphics}]=await Promise.all([
        import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/atlas.js'),import('/src/drift.js'),import('/src/touge-track.js'),import('/src/touge-run.js'),import('/src/graphics.js')])
      const gfx=normalizeGraphics({pc:true,adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:100,experimental:{filmic:false,dynamicReflections:false,planarReflection:false,sunShadows:false,ssao:false}})
      const world=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
      const deadline=performance.now()+120000
      for(let state;(state=world.requestCityVisuals())!=='ready';){if(state==='failed'||performance.now()>deadline)throw Error('City preparation: '+state);await new Promise(r=>setTimeout(r,15))}
      const r=world.renderer,gl=r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
      function picture(){
        const rgba=new Uint8Array(W*H*4)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const surface=document.createElement('canvas');surface.width=W;surface.height=H
        const ctx=surface.getContext('2d'),img=ctx.createImageData(W,H)
        for(let y=0;y<H;y++)img.data.set(rgba.subarray(y*W*4,(y+1)*W*4),(H-y-1)*W*4)
        ctx.putImageData(img,0,0)
        return surface.toDataURL('image/png').split(',')[1]
      }
      const city=new City(23223),pass=new Drift(668,2),z=530,x=-480+hairpin(z)
      if(!city.travel('lyra',0,{x,z,azimuth:Math.atan2(hairpin(499)-hairpin(z),31)}))throw Error('Mount Lyra travel')
      selectPass(12);if(!startPass(pass,'practice',1,{index:12,preset:'sport'}))throw Error('Lantern Rest start')
      pass.player.s=511;pass.player.v=25
      const rows=[]
      try{
        for(const [name,g] of [['Mount-Lyra',city],['Lantern-Rest',pass]]){
          g.time=20
          for(let n=0;n<4;n++)world.draw(g,false,'chase',0,0,false)
          const first=picture();world.draw(g,false,'chase',0,0,false)
          const repeat=picture(),{draws,triangles,textures,resolution}=world.report()
          rows.push({name,first,repeat,draws,triangles,textures,resolution,error:gl.getError()})
        }
        return rows
      }finally{world.dispose()}
    })
    assert.deepEqual(errors,[]);return rows
  }finally{await context?.close();await server.close();await rm(cache,{recursive:true,force:true})}
}
const decode=async s=>sharp(Buffer.from(s,'base64')).ensureAlpha().raw().toBuffer()
function diff(a,b){
  assert.equal(a.length,b.length);let pixels=0,strong=0,peak=0,acc=0
  for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    pixels+=d>0;strong+=d>=6;peak=Math.max(peak,d);acc+=d}
  return {pixels,delta6:strong,peak,mean:+(acc/(a.length/4)).toFixed(3)}
}
try{
  const a=await capture(resolve(before)),b=await capture(resolve(after))
  for(let i=0;i<a.length;i++){
    const [old,updated,ra,rb]=await Promise.all([a[i].first,b[i].first,a[i].repeat,b[i].repeat].map(decode))
    const result={name:a[i].name,resolution:b[i].resolution,delta:diff(old,updated),repeatBefore:diff(old,ra),repeatAfter:diff(updated,rb)}
    for(const k of ['draws','triangles','textures','error']){result[k]=[a[i][k],b[i][k]];assert.equal(a[i][k],b[i][k])}
    if(photos)for(const [name,row] of [['before',a[i]],['after',b[i]]])await writeFile(join(photos,row.name+'-'+name+'.png'),Buffer.from(row.first,'base64'))
    console.log(JSON.stringify(result))
    assert.equal(result.error[0],0);assert(result.delta.delta6>250)
    assert.equal(result.repeatBefore.delta6,0);assert.equal(result.repeatAfter.delta6,0)
  }
}finally{await browser.close()}
