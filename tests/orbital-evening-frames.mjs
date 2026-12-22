// Bundle the real renderer and gameplay modules for deterministic chase-camera
// comparisons. Virtual entry point only; nothing is injected into the game.
// Run on baseline and candidate sequentially using the same browser:
// node tests/orbital-evening-frames.mjs --root=/path/to/baseline --out=/tmp/old
// node tests/orbital-evening-frames.mjs --out=/tmp/new --reference=/tmp/old
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {build,preview} from 'vite'
import {chromium,devices} from 'playwright'
const opts=Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')))
const root=resolve(opts.root||fileURLToPath(new URL('../',import.meta.url)))
const out=resolve(opts.out||await mkdtemp(join(tmpdir(),'orbital-frames-')))
const reference=opts.reference&&resolve(opts.reference)
const omit=process.argv.includes('--omit-transit')
const dist=await mkdtemp(join(tmpdir(),'orbital-frame-bundle-'))
const virtual='virtual:orbital-evening-frames'
const fixture=async function({makeWorld,Drift,tougeCourse,selectPass,normalizeGraphics,setWeather},quality,weather){
  const gfx=normalizeGraphics({adaptiveQuality:false,target:'60',resolution:100,effects:quality==='ultra'?'full':'low'})
  const canvas=document.querySelector('canvas'),dash=document.querySelector('#dash')
  const w=await makeWorld(canvas,dash,null,{ios:true,android:false,tier:'standard'},gfx,quality)
  const r=w.renderer,gl=r.getContext(),draw=r.render.bind(r)
  let eye=null,planet=null
  r.render=(scene,camera)=>{
    const ret=draw(scene,camera)
    if(scene.isScene&&camera.isPerspectiveCamera){
      eye=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements]
      scene.traverseVisible(obj=>{if(obj.material?.uniforms?.earthReady)planet=obj.material.uniforms})
    }
    return ret
  }
  const race=new Drift(519,29),rows=[]
  const shots=[[13,522,false],[14,14,false],[14,766,false],[14,804,false],[14,1127,false],[14,1525,true],[14,1754,false],[14,2130,false]]
  for(const [index,s,rear] of shots){
    selectPass(index);race.course=tougeCourse(1,index);race.player.s=s;race.player.v=31;race.time=22
    setWeather(race,weather)
    const draw=()=>w.draw(race,false,'chase',0,0,false,false,false,rear)
    draw()
    if(index===14){
      const epoch=performance.now()
      while(!planet?.earthReady.value){if(performance.now()-epoch>20000)throw Error('Orbital atlas unavailable');await new Promise(r=>setTimeout(r,20))}
    }
    // Constant clock, pose and callback count. No simulation tick or RAF.
    for(let i=0;i<3;i++)draw()
    const {resolution,triangles,draws,geometries,textures,shaders,shadows,reflections,samples,adaptiveQuality,loadLevel}=w.report()
    const [width,height]=resolution
    const rgba=new Uint8Array(width*height*4)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const base64=bytes=>{
      let str=''
      for(let i=0;i<bytes.length;i+=16000)str+=String.fromCharCode(...bytes.subarray(i,i+16000))
      return btoa(str)
    }
    if(!eye?.every(Number.isFinite))throw Error('No driving camera')
    rows.push({index,s,rear,quality,weather,id:[quality,weather,index,s,rear?'rear':'chase'].join('-'),
      resolution,triangles,draws,geometries,textures,shaders,shadows,reflections,samples,adaptiveQuality,loadLevel,
      eye,rgba:base64(rgba),png:canvas.toDataURL('image/png').split(',')[1],glError:gl.getError()})
  }
  return rows
}
let browser,server
try{
  await mkdir(out,{recursive:true})
  const modules=[['makeWorld','world'],['Drift','drift'],['tougeCourse,selectPass','touge-track'],['normalizeGraphics','graphics'],['setWeather','conditions']]
  const plugin={name:'orbital-visual-probe',resolveId(id){if(id===virtual)return '\0'+id},
    transform(code,id){
      if(omit&&id.endsWith('/src/course-design/orbital-evening-transit.js')){
        assert(code.includes('export function paintOrbitalTransit('))
        return 'export function paintOrbitalTransit(){}'
      }
    },
    load(id){if(id==='\0'+virtual)return modules.map(([names,path])=>'import {'+names+'} from "/src/'+path+'.js";').join('\n')+
     '\nwindow.captureOrbital=('+fixture.toString()+').bind(null,{'+modules.map(([n])=>n).join(',')+'});'}}
  await build({root,logLevel:'error',plugins:[plugin],build:{outDir:dist,emptyOutDir:true,
    rolldownOptions:{input:{orbitalProbe:virtual},output:{entryFileNames:'orbitalProbe.js'}}}})
  const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas></canvas><div id="dash"></div><script type="module" src="./orbitalProbe.js"></script>'
  await writeFile(join(dist,'index.html'),html)
  server=await preview({root,base:'./',configFile:false,logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const referenceRows=reference&&JSON.parse(await readFile(join(reference,'frames.json'),'utf8')),results=[]
  for(const [quality,weather] of (omit?[['ultra','clear']]:[['ultra','clear'],['eco','rain']])){
    const ctx=await browser.newContext({...phone,viewport:{width:667,height:375},screen:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
      await ctx.routeWebSocket('**/*',s=>s.close())
      await ctx.addInitScript(()=>{let seed=42772;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
      const p=await ctx.newPage(),errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
      p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await p.goto(url);await p.waitForFunction(()=>typeof captureOrbital==='function')
      const data=await p.evaluate(([q,w])=>captureOrbital(q,w),[quality,weather])
      assert.deepEqual(errors,[])
      for(const {png,rgba,...row} of data){
        assert.equal(row.glError,0)
        assert.equal(row.adaptiveQuality,false);assert.equal(row.loadLevel,0)
        assert(row.draws>0&&row.triangles>1000&&row.textures>0&&row.resolution[0]>row.resolution[1])
        const raw=Buffer.from(rgba,'base64')
        assert.equal(raw.length,row.resolution[0]*row.resolution[1]*4)
        const spread=new Set(raw);assert(spread.size>=128)
        await Promise.all([writeFile(join(out,row.id+'.png'),Buffer.from(png,'base64')),writeFile(join(out,row.id+'.rgba'),raw)])
        row.sha256=createHash('sha256').update(raw).digest('hex')
        if(reference){
          const ref=referenceRows.find(x=>x.id===row.id)
          assert(ref);assert.deepEqual(row.eye.map(x=>x+0),ref.eye,'Camera matrices differ: '+row.id)
          for(const k of ['resolution','shadows','reflections','samples','adaptiveQuality','loadLevel'])assert.deepEqual(row[k],ref[k],k)
          const b=await readFile(join(reference,row.id+'.rgba'))
          let changed=0,substantial=0,upper=0
          for(let i=0;i<raw.length;i+=4){
            const d=Math.max(Math.abs(raw[i]-b[i]),Math.abs(raw[i+1]-b[i+1]),Math.abs(raw[i+2]-b[i+2]))
            if(d)changed++;if(d>4){substantial++;if((i>>2)>=row.resolution[0]*Math.floor(row.resolution[1]*.60))upper++}
          }
          row.delta={changed,substantial,upper40Substantial:upper,...Object.fromEntries(['draws','triangles','geometries','shaders','textures'].map(k=>[k,row[k]-ref[k]]))}
          if(row.index===13)assert.equal(changed,0,'Neighbor route control changed')
          else if(omit&&[766,1754].includes(row.s))assert(substantial>=32,'Landmark not visible from approach: '+row.id)
          else if(!omit)assert(upper>=ref.resolution[0]*ref.resolution[1]*.015,'Evening sky is missing from this view')
          assert(row.textures<=ref.textures&&row.shaders<=ref.shaders,'Unexpected extra shader or resident texture: '+row.id)
        }
        console.log(row.id,row.resolution.join('x'),row.draws,row.triangles,row.textures,row.delta||'baseline')
        results.push(row)
      }
    }finally{await ctx.close()}
  }
  await writeFile(join(out,'frames.json'),JSON.stringify(results,null,2))
  console.log('PASS',results.length,'bundled fixed frames;',out)
}finally{await browser?.close();await server?.close();await rm(dist,{recursive:true,force:true})}
