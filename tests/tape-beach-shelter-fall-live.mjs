// Local WebGL with a real City impact. Fixed witness camera and clock so
// framebuffer comparisons isolate the same tile before/after destruction.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const shots=process.env.SHELTER_SHOTS
if(shots)await mkdir(shots,{recursive:true})
const server=await createServer({root,configFile:false,logLevel:'error',base:'/',
  optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js','three/addons/utils/BufferGeometryUtils.js']},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}},
  plugins:[{name:'shelter-view-probe',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/shelter-view')return next()
    res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset="utf-8"><canvas id="world"></canvas><canvas id="dash"></canvas>')
  })},transform(code,id){
    if(!id.endsWith('/src/city/blocks-view.js'))return
    const draw='if(shelter)updateShelterTile(shelter,g?.streets?.shelters?.[shelter.shade.id],g?.time??0,reduced,u.shelterParts.value)'
    assert(code.includes(draw),'Use the shipping shelter update and tile visibility')
    return code.replace(draw,`if(shelter){
      ${draw}
      const i=shelter.shade.id
      const receipts=globalThis.shelterTileReceipt??={}
      receipts[i]={mesh:mesh.id,range:{...mesh.geometry.drawRange},progress:shelter.progress,
        parts:u.shelterParts.value.slice(i*4,i*4+4).map(matrix=>matrix.elements.slice())}
    }`)
  }}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const ctx=await browser.newContext({viewport:{width:432,height:240},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await ctx.routeWebSocket('**/*',s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin+'/shelter-view')
  const result=await page.evaluate(async ({save,id})=>{
    const [{makeWorld},{City},{normalizeGraphics},{cityShelters,shelterFallSeconds},{elevation}]=await Promise.all([
      import('/src/world.js'),import('/src/city/drive.js'),import('/src/graphics.js'),
      import('/src/city/tape-beach-shelter-plan.js'),import('/src/city/atlas.js')])
    const shade=cityShelters[id],driver=new City(1,0,'sport')
    const foot=shade.posts[0].foundation,x=foot.x-26.31*shade.side,z=foot.z-.74
    if(!driver.travel('long',0,{x,z,azimuth:shade.side*Math.PI/2,altitude:elevation(x,z)}))throw Error('Invalid collision approach')
    for(let i=0;i<600&&!driver.streets.shelters[shade.id];i++)driver.step(1/120,{throttle:1,brake:0,steer:0})
    const impact=driver.streets.shelters[shade.id]
    if(!impact||driver.hits!==1)throw Error('Stock input did not break City shelter '+id)
    const canvas=document.querySelector('#world'),scene=new City(1)
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'low',resolution:100,reflections:'simple'})
    const world=await makeWorld(canvas,document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},gfx,'eco')
    world.setRange('far')
    let status;const deadline=Date.now()+120000
    while((status=world.requestCityVisuals())!=='ready'){
      if(status==='failed'||Date.now()>deadline)throw Error('City preparation: '+status)
      await new Promise(resolve=>setTimeout(resolve,20))
    }
    const tx=shade.x,tz=shade.z,dx=-shade.side*16,dz=-16,lift=7,aim=1.6
    const px=tx+dx,pz=tz+dz,azimuth=Math.atan2(-dx,dz),ground=elevation(tx,tz)
    if(!scene.travel('long',0,{x:px,z:pz,azimuth}))throw Error('Invalid witness camera')
    scene.player.altitude=ground+lift
    scene.player.airPitch=-Math.atan2(lift+.88-aim,Math.hypot(dx,dz)-1.65)/.8
    scene.time=20
    scene.weather={rain:0,wet:0,fog:0,dusk:.2,snow:0,flash:0,thunder:0,direction:.2}
    const gl=world.renderer.getContext(),frames=[],pngs=[],colors=[]
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    const measure=async(label,age)=>{
      // Only retime the authentic collision event; all other render inputs
      // (including the rain and sky time) stay identical across the witness.
      scene.streets.shelters[shade.id]=age===null?null:{...impact,at:scene.time-age}
      for(let i=0;i<3;i++)world.draw(scene,false,'bonnet',0,0,false)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const png=save?canvas.toDataURL('image/png'):null
      const {draws,triangles}=world.report(),glError=gl.getError()
      const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))].map(x=>x.toString(16).padStart(2,'0')).join('')
      frames.push({label,digest,draws,triangles,glError,tile:globalThis.shelterTileReceipt?.[shade.id]})
      colors.push(pixels.slice())
      if(save)pngs.push(png)
    }
    await measure('intact',null)
    await measure('impact',0)
    await measure('toppling',shelterFallSeconds*.56)
    await measure('settled',shelterFallSeconds)
    await measure('still-settled',18)
    await measure('rebuilt',null)
    const difference=(left,right)=>{
      let pixels=0,bytes=0
      for(let i=0;i<left.length;i+=4){
        const delta=Math.abs(left[i]-right[i])+Math.abs(left[i+1]-right[i+1])+Math.abs(left[i+2]-right[i+2])
        if(delta){pixels++;bytes+=delta}
      }
      return {pixels,bytes}
    }
    const deltas={fall:difference(colors[0],colors[2]),settled:difference(colors[2],colors[3]),
      retained:difference(colors[3],colors[4]),rebuilt:difference(colors[0],colors[5])}
    return {impact,frames,pngs,deltas}
  },{save:!!shots,id:Number(process.env.SHELTER_ID??1)})
  const [intact,start,fall,settled,retained,rebuilt]=result.frames
  if(shots)for(let i=0;i<result.frames.length;i++)
    await writeFile(join(shots,result.frames[i].label+'.png'),Buffer.from(result.pngs[i].split(',')[1],'base64'))
  console.log(JSON.stringify({impact:result.impact,frames:result.frames.map(({tile,...f})=>({...f,tile:tile&&{mesh:tile.mesh,range:tile.range,progress:tile.progress}})),differences:result.deltas}))
  // The framebuffer contains unrelated ambient animation. Validate
  // lifetime and exact return-to-intact against the visible shelter's
  // actual indexed draw receipt and shader matrices, not its neighbours.
  for(const sample of result.frames){
    assert(sample.draws>0&&sample.triangles>1000&&sample.glError===0)
    assert(sample.tile?.range.count>0,'the shelter tile is actually visible')
    assert.equal(sample.tile.mesh,intact.tile.mesh,'the original tile is reused for every phase')
    assert.deepEqual(sample.tile.range,intact.tile.range,'all phases submit the same indexed tile range')
  }
  assert.deepEqual(intact.tile,start.tile,'the hit has no initial visual pop')
  assert(fall.tile.progress>0&&fall.tile.progress<1)
  assert.notDeepEqual(fall.tile.parts,start.tile.parts,'the actual shader receives moving pieces')
  assert.equal(settled.tile.progress,1)
  assert.notDeepEqual(fall.tile.parts,settled.tile.parts,'the pieces continue to their resting pose')
  assert.deepEqual(settled.tile,retained.tile,'the visible tile retains its exact settled transforms')
  assert.deepEqual(intact.tile,rebuilt.tile,'clearing an event restores the original shelter')
  assert(result.deltas.fall.pixels>0&&result.deltas.settled.pixels>0,'motion is visible in the actual framebuffer')
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
