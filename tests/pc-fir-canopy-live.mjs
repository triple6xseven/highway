// Fixed native City poses, real PC materials; compare just this material against
// its pre-canopy version. No remote streams, synthetic substitutes or live inputs.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const baseline='95d76c98d7ea5319b967c81057b5743aad853ca0'
const original=execFileSync('git',['show',baseline+':src/city/leaf-light.js'],{encoding:'utf8'})
const id='/__baseline_leaf.js',out=process.env.PROOF_DIR
const server=await createServer({cacheDir:process.env.VITE_CACHE_DIR||'node_modules/.vite/pc-fir-proof',logLevel:'error',plugins:[{
  name:'previous-foliage',resolveId(key){if(key===id)return key},load(key){if(key===id)return original}
}],server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:720,height:405},serviceWorkers:'block',deviceScaleFactor:1})
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'fir-proof'
    ?r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="world"></canvas><canvas id="dash"></canvas>'}):r.continue())
  await ctx.routeWebSocket('**/*',s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'fir-proof')
  const rows=await page.evaluate(async({id,save})=>{
    let seed=4141;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const [T,{makeWorld},{City},{hairpin},{normalizeGraphics},old]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/world.js'),import('/src/city/drive.js'),import('/src/city/atlas.js'),import('/src/graphics.js'),import(id)])
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full',resolution:100,shadows:'auto',reflections:'simple',pc:true,
      experimental:{filmic:false,foliage:false}})
    const w=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'ultra')
    const r=w.renderer,gl=r.getContext(),draw=r.render.bind(r),game=new City(23223,31,'sport')
    const width=720,height=405,rt=new T.WebGLRenderTarget(width,height)
    rt.texture.colorSpace=T.SRGBColorSpace
    let fir,city,view
    r.render=(s,c)=>{if(s?.isScene&&!s.overrideMaterial&&c.isPerspectiveCamera){
      let found;s.traverse(o=>{if(o.isInstancedMesh&&o.geometry.getAttribute('tint')?.count===120&&o.material?.vertexShader?.includes('hue=color.rgb;'))found=o})
      if(found){fir=found;city=s;view=c}
    }return draw(s,c)}
    let state,deadline=Date.now()+100000
    while((state=w.requestCityVisuals())!=='ready'){if(state==='failed'||Date.now()>deadline)throw Error('City prep '+state);await new Promise(r=>setTimeout(r,10))}
    game.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
    game.time=21;game.trafficFlow.clock=20
    const frames=(n=1)=>{for(let i=0;i<n;i++)w.draw(game,false,'chase',1/60,0,false)}
    function pose(x,z,azimuth){if(!game.travel('solstice',0,{x,z,azimuth}))throw Error('Unable to park')}
    pose(-480+hairpin(560),560,-.48);frames(4)
    if(!fir)throw Error('No native City fir batch')
    const stock=fir.material,previous=old.cityLeafMaterial(stock,'pine')
    gfx.experimental.foliage=true;w.setQuality('ultra',true);frames(4)
    const current=fir.material
    if(!current.fragmentShader.includes('firSpray'))throw Error('PC fir material not active')
    const snap=mat=>{
      const prior=fir.material;fir.material=mat
      const oldTarget=r.getRenderTarget();r.setRenderTarget(rt);r.clear();r.info.reset();draw(city,view)
      const stats={draws:r.info.render.calls,tris:r.info.render.triangles,textures:r.info.memory.textures}
      const p=new Uint8Array(width*height*4);r.readRenderTargetPixels(rt,0,0,width,height,p)
      r.setRenderTarget(oldTarget);fir.material=prior
      let png
      if(save){const c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d'),im=x.createImageData(width,height)
        for(let i=0;i<height;i++)im.data.set(p.subarray((height-1-i)*width*4,(height-i)*width*4),i*width*4)
        x.putImageData(im,0,0);png=c.toDataURL('image/png').split(',')[1]}
      return {p,png,stats}
    }
    const result=[]
    try{
      for(const [name,x,z,a] of [['lyra',-480+hairpin(560),560,-.48],['lyra-bend',-480+hairpin(683),683,.28],['helios',0,40,0]]){
        pose(x,z,a);frames(3)
        const before=snap(previous),after=snap(current),repeat=snap(previous)
        let changed=0,visible=0,stable=0,peak=0
        for(let i=0;i<before.p.length;i+=4){let d=0
          for(let c=0;c<3;c++){d=Math.max(d,Math.abs(before.p[i+c]-after.p[i+c]));stable+=before.p[i+c]!==repeat.p[i+c]}
          if(d)changed++;if(d>=5)visible++;peak=Math.max(peak,d)}
        result.push({name,x,z,a,trees:fir.visible?fir.count:0,changed,visible,peak,stable,gl:gl.getError(),before:before.stats,after:after.stats,
          images:save?[before.png,after.png]:null})
      }
    }finally{previous.dispose();rt.dispose();r.render=draw;w.dispose()}
    return result
  },{id,save:!!out})
  for(const row of rows){
    if(out){await mkdir(out,{recursive:true});for(let i=0;i<2;i++)await writeFile(out+'/'+row.name+'-'+(i?'after':'before')+'.png',Buffer.from(row.images[i],'base64'))}
    delete row.images;console.log(row)
  }
  assert.deepEqual(errors,[])
  for(const row of rows){assert.equal(row.gl,0);assert.equal(row.stable,0);assert.deepEqual(row.after,row.before)}
  assert(rows[0].visible>300);assert(rows[1].visible>300);assert.equal(rows[2].changed,0)
}finally{await browser?.close();await server.close()}
